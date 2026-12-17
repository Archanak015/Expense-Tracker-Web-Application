const { runInTransaction } = require('../config/db');
const User = require('../models/User');
const Income = require('../models/Income');
const Expense = require('../models/Expense');
const Budget = require('../models/Budget');
const Category = require('../models/Category');
const Notification = require('../models/Notification');
const Goal = require('../models/Goal');
const ApiError = require('../utils/ApiError');
const { paginateModel } = require('../utils/queryBuilder');
const { authorizeOwnership } = require('../middleware/authMiddleware');
const { seedUserCategories } = require('../utils/seedCategories');
const { evaluateBudgetAlerts } = require('./budgetAlertService');
const { invalidateUserCache } = require('../utils/cacheService');

/**
 * Resolve optional Category ObjectId reference for a user-owned transaction or budget.
 */
async function resolveCategoryReference(userId, categoryName, type, session = null) {
  if (!userId || !categoryName || categoryName === 'Overall') return null;

  const filter = { user: userId, name: categoryName };
  if (type) filter.type = type;

  const query = Category.findOne(filter).select('_id').lean();
  if (session) query.session(session);
  const found = await query;
  return found ? found._id : null;
}

/**
 * Generic paginated query with filtering, sorting, searching, projection, and population.
 */
async function findPaginatedRecords(Model, userId, queryParams, options = {}) {
  return paginateModel(Model, userId, queryParams, options);
}

async function findOwnedRecordById(Model, id, userId, resourceLabel = 'record', options = {}) {
  let query = Model.findById(id);
  if (options.select) query = query.select(options.select);
  if (options.populate) query = query.populate(options.populate);
  if (options.lean) query = query.lean();

  const record = await query;
  if (!record) {
    throw new ApiError(404, `${resourceLabel} not found`);
  }
  authorizeOwnership(record.user, userId, resourceLabel.toLowerCase());
  return record;
}

async function createOwnedRecord(Model, userId, payload, options = {}) {
  const session = options.session || null;
  const doc = { ...payload, user: userId };

  if (options.categoryType && !doc.categoryRef && doc.category) {
    doc.categoryRef = await resolveCategoryReference(
      userId,
      doc.category,
      options.categoryType,
      session
    );
  }

  const [created] = await Model.create([doc], session ? { session } : undefined);
  invalidateUserCache(userId);
  return created;
}

async function updateOwnedRecord(
  Model,
  id,
  userId,
  updates,
  updatableFields,
  resourceLabel = 'record',
  options = {}
) {
  const session = options.session || null;
  const query = Model.findById(id);
  if (session) query.session(session);
  const record = await query;

  if (!record) {
    throw new ApiError(404, `${resourceLabel} not found`);
  }
  authorizeOwnership(record.user, userId, resourceLabel.toLowerCase());

  for (const field of updatableFields) {
    if (updates[field] !== undefined) {
      record[field] = updates[field];
    }
  }

  if (options.categoryType && updates.category !== undefined && updates.categoryRef === undefined) {
    record.categoryRef = await resolveCategoryReference(
      userId,
      record.category,
      options.categoryType,
      session
    );
  }

  await record.save(session ? { session } : undefined);
  invalidateUserCache(userId);
  return record;
}

async function deleteOwnedRecord(Model, id, userId, resourceLabel = 'record', options = {}) {
  const session = options.session || null;
  const query = Model.findById(id);
  if (session) query.session(session);
  const record = await query;

  if (!record) {
    throw new ApiError(404, `${resourceLabel} not found`);
  }
  authorizeOwnership(record.user, userId, resourceLabel.toLowerCase());

  await record.deleteOne(session ? { session } : undefined);
  invalidateUserCache(userId);
  return record;
}

/**
 * Atomically register a new user and seed default categories inside a MongoDB transaction.
 */
async function registerUserWithDefaults(userPayload) {
  const { result, usedTransaction } = await runInTransaction(async (session) => {
    const createOpts = session ? { session } : undefined;
    const [user] = await User.create([userPayload], createOpts);
    await seedUserCategories(user._id, session);
    return user;
  });

  return { user: result, usedTransaction };
}

/**
 * Create an expense and evaluate budget threshold alerts & usage snapshots atomically when supported.
 */
async function createExpenseWithBudgetSync(userId, payload) {
  const { result, usedTransaction } = await runInTransaction(async (session) => {
    const expense = await createOwnedRecord(Expense, userId, payload, {
      session,
      categoryType: 'expense',
    });
    const alerts = await evaluateBudgetAlerts(userId, expense.date, expense.category, session);
    return { expense, alerts };
  });

  return { ...result, usedTransaction };
}

/**
 * Atomically cascade-delete a user and all related financial records in a transaction.
 */
async function deleteUserAccountCascade(userId) {
  return runInTransaction(async (session) => {
    const queryOpts = session ? { session } : undefined;
    const user = await User.findById(userId, null, queryOpts);
    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    await Promise.all([
      Income.deleteMany({ user: userId }, queryOpts),
      Expense.deleteMany({ user: userId }, queryOpts),
      Budget.deleteMany({ user: userId }, queryOpts),
      Category.deleteMany({ user: userId }, queryOpts),
      Notification.deleteMany({ user: userId }, queryOpts),
      Goal.deleteMany({ user: userId }, queryOpts),
    ]);

    await user.deleteOne(queryOpts);
    invalidateUserCache(userId);
    return user;
  });
}

module.exports = {
  resolveCategoryReference,
  findPaginatedRecords,
  findOwnedRecordById,
  createOwnedRecord,
  updateOwnedRecord,
  deleteOwnedRecord,
  registerUserWithDefaults,
  createExpenseWithBudgetSync,
  deleteUserAccountCascade,
};
