const Goal = require('../models/Goal');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { authorizeOwnership } = require('../middleware/authMiddleware');
const { sendSuccess } = require('../helpers/responseHelper');
const { notifyGoalMilestone } = require('../services/financialAlertService');
const { invalidateUserCache } = require('../utils/cacheService');

const UPDATABLE_GOAL_FIELDS = [
  'title',
  'targetAmount',
  'currentAmount',
  'targetDate',
  'category',
  'status',
  'notes',
];

exports.getGoals = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.status && req.query.status !== 'all') {
    filter.status = req.query.status;
  }

  const goals = await Goal.find(filter).sort({ status: 1, targetDate: 1 });
  const summary = goals.reduce(
    (acc, g) => ({
      totalTarget: Number((acc.totalTarget + g.targetAmount).toFixed(2)),
      totalSaved: Number((acc.totalSaved + g.currentAmount).toFixed(2)),
      completedCount: acc.completedCount + (g.status === 'completed' ? 1 : 0),
    }),
    { totalTarget: 0, totalSaved: 0, completedCount: 0 }
  );

  return sendSuccess(res, {
    message: 'Savings goals retrieved successfully',
    data: goals,
    extra: { summary },
  });
});

exports.getGoalById = asyncHandler(async (req, res) => {
  const goal = await Goal.findById(req.params.id);
  if (!goal) {
    throw new ApiError(404, 'Savings goal not found');
  }
  authorizeOwnership(goal.user, req.user._id, 'goal');

  return sendSuccess(res, {
    message: 'Savings goal retrieved successfully',
    data: goal,
  });
});

exports.createGoal = asyncHandler(async (req, res) => {
  const { title, targetAmount, currentAmount = 0, targetDate, category, status, notes } =
    req.body;

  const goal = await Goal.create({
    user: req.user._id,
    title,
    targetAmount,
    currentAmount,
    targetDate,
    category: category || 'Emergency Fund',
    status: status || 'active',
    notes: notes || '',
  });

  const alerts = await notifyGoalMilestone(req.user._id, goal);
  invalidateUserCache(req.user._id);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Savings goal created successfully',
    data: goal,
    extra: { alerts },
  });
});

exports.updateGoal = asyncHandler(async (req, res) => {
  const goal = await Goal.findById(req.params.id);
  if (!goal) {
    throw new ApiError(404, 'Savings goal not found');
  }
  authorizeOwnership(goal.user, req.user._id, 'goal');

  UPDATABLE_GOAL_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) {
      goal[field] = req.body[field];
    }
  });

  await goal.save();
  const alerts = await notifyGoalMilestone(req.user._id, goal);
  invalidateUserCache(req.user._id);

  return sendSuccess(res, {
    message: 'Savings goal updated successfully',
    data: goal,
    extra: { alerts },
  });
});

exports.contributeGoal = asyncHandler(async (req, res) => {
  const goal = await Goal.findById(req.params.id);
  if (!goal) {
    throw new ApiError(404, 'Savings goal not found');
  }
  authorizeOwnership(goal.user, req.user._id, 'goal');

  await goal.contribute(req.body.amount);
  const alerts = await notifyGoalMilestone(req.user._id, goal);
  invalidateUserCache(req.user._id);

  return sendSuccess(res, {
    message: 'Contribution added to savings goal',
    data: goal,
    extra: { alerts },
  });
});

exports.deleteGoal = asyncHandler(async (req, res) => {
  const goal = await Goal.findById(req.params.id);
  if (!goal) {
    throw new ApiError(404, 'Savings goal not found');
  }
  authorizeOwnership(goal.user, req.user._id, 'goal');

  await goal.deleteOne();
  invalidateUserCache(req.user._id);

  return sendSuccess(res, {
    message: 'Savings goal deleted successfully',
    data: {},
  });
});
