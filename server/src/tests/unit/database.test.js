const fs = require('fs');
const os = require('os');
const path = require('path');
const mongoose = require('mongoose');
const {
  connectDB,
  buildConnectionOptions,
  getDatabaseStats,
  runInTransaction,
} = require('../../config/db');
const User = require('../../models/User');
const Income = require('../../models/Income');
const Expense = require('../../models/Expense');
const Budget = require('../../models/Budget');
const Category = require('../../models/Category');
const Notification = require('../../models/Notification');
const {
  registerUserWithDefaults,
  createExpenseWithBudgetSync,
  deleteUserAccountCascade,
  findPaginatedRecords,
  findOwnedRecordById,
  updateOwnedRecord,
  deleteOwnedRecord,
  resolveCategoryReference,
} = require('../../services/databaseService');
const {
  getMonthlyAnalytics,
  getCategoryAnalytics,
  getIncomeVsExpenseAnalytics,
  getSavingsTrendAnalytics,
  getBudgetUsageAnalytics,
  getDashboardSummary,
} = require('../../services/analyticsService');
const { seedDatabase, ensureAllIndexes } = require('../../database/seeders/seedDatabase');
const { backupCollections, restoreCollections } = require('../../database/backup/backupService');

describe('Phase 3 MongoDB & Data Layer Tests', () => {
  describe('Connection Config, Failover & Transactions', () => {
    it('builds Atlas pool options and reports live connection stats', () => {
      const opts = buildConnectionOptions({ maxPoolSize: 25 });
      expect(opts.maxPoolSize).toBe(25);
      expect(opts.retryWrites).toBe(true);
      expect(opts.w).toBe('majority');

      const stats = getDatabaseStats();
      expect(stats.state).toBe('connected');
      expect(stats.readyState).toBe(1);
      expect(stats.pool.maxPoolSize).toBeGreaterThanOrEqual(1);
    });

    it('retries transient connection failures before succeeding', async () => {
      const connectSpy = jest
        .spyOn(mongoose, 'connect')
        .mockRejectedValueOnce(new Error('Primary election in progress'))
        .mockResolvedValueOnce(mongoose);

      const conn = await connectDB('mongodb://localhost:27017/retry-test', {
        maxRetries: 2,
        retryDelayMs: 50,
      });
      expect(conn).toBe(mongoose);
      expect(connectSpy).toHaveBeenCalledTimes(2);
      connectSpy.mockRestore();

      await expect(connectDB('')).rejects.toThrow('MONGO_URI is not configured');
    });

    it('commits ACID transactions when replica set is active and rolls back errors cleanly', async () => {
      const endSession = jest.fn().mockResolvedValue(undefined);
      const mockSession = {
        withTransaction: jest.fn(async (fn) => fn()),
        endSession,
      };
      const sessionSpy = jest.spyOn(mongoose, 'startSession').mockResolvedValue(mockSession);

      const ok = await runInTransaction(async (session) => {
        expect(session).toBe(mockSession);
        return 'committed';
      });
      expect(ok.result).toBe('committed');
      expect(ok.usedTransaction).toBe(true);
      expect(endSession).toHaveBeenCalled();

      mockSession.withTransaction.mockRejectedValueOnce(new Error('Write conflict rollback'));
      await expect(runInTransaction(async () => {})).rejects.toThrow('Write conflict rollback');

      sessionSpy.mockRestore();
    });
  });

  describe('Models, Validation, Relationships & Indexes', () => {
    it('validates fields and syncs virtuals/derived attributes across collections', async () => {
      await expect(
        Income.create({
          user: new mongoose.Types.ObjectId(),
          title: 'Invalid negative',
          amount: -10,
          category: 'Salary',
        })
      ).rejects.toThrow();

      await expect(
        Budget.create({
          user: new mongoose.Types.ObjectId(),
          month: '2026-12',
          limit: 500,
          startDate: new Date('2026-12-31T00:00:00.000Z'),
          endDate: new Date('2026-12-01T00:00:00.000Z'),
        })
      ).rejects.toThrow('Budget end date cannot be earlier than start date');

      await expect(
        Category.create({
          user: new mongoose.Types.ObjectId(),
          name: 'BadColor',
          type: 'expense',
          color: 'not-a-hex',
        })
      ).rejects.toThrow();

      const { user } = await registerUserWithDefaults({
        firstName: 'Maya',
        lastName: 'Lin',
        email: 'maya.lin@example.com',
        password: 'Password123!',
      });
      expect(user.name).toBe('Maya Lin');
      expect(user.fullName).toBe('Maya Lin');
      expect(user.role).toBe('user');
      expect(user.isActive).toBe(true);

      const foundByEmail = await User.findByEmail('MAYA.LIN@EXAMPLE.COM');
      expect(foundByEmail._id.toString()).toBe(user._id.toString());
      const activeLean = await User.findActiveById(user._id);
      expect(activeLean.email).toBe('maya.lin@example.com');

      const salaryCatId = await resolveCategoryReference(user._id, 'Salary', 'income');
      expect(salaryCatId).toBeTruthy();

      const inc = await Income.create({
        user: user._id,
        description: 'Tech Consulting Invoice',
        amount: 2400,
        category: 'Salary',
        categoryRef: salaryCatId,
        date: new Date('2026-12-05T00:00:00.000Z'),
      });
      expect(inc.title).toBe('Tech Consulting Invoice');

      const expCatId = await resolveCategoryReference(user._id, 'Food & Dining', 'expense');
      const { expense, alerts } = await createExpenseWithBudgetSync(user._id, {
        title: 'Team Dinner',
        amount: 250,
        category: 'Food & Dining',
        paymentMethod: 'Card',
        date: new Date('2026-12-06T00:00:00.000Z'),
      });
      expect(expense.categoryRef.toString()).toBe(expCatId.toString());
      expect(Array.isArray(alerts)).toBe(true);

      const populatedUser = await User.findById(user._id)
        .populate('incomes')
        .populate('expenses')
        .populate('budgets')
        .populate('notifications');
      expect(populatedUser.incomes).toHaveLength(1);
      expect(populatedUser.expenses).toHaveLength(1);

      const incTotals = await Income.getTotalByUser(user._id);
      expect(incTotals.total).toBe(2400);
      expect(incTotals.count).toBe(1);

      const expPaged = await findPaginatedRecords(
        Expense,
        user._id,
        { minAmount: '100', maxAmount: '500', fields: 'title,amount,category,categoryRef' },
        { populate: { path: 'categoryRef', select: 'name icon color' } }
      );
      expect(expPaged.data).toHaveLength(1);
      expect(expPaged.data[0].categoryRef.name).toBe('Food & Dining');

      const notif = await Notification.create({
        user: user._id,
        title: 'Statement Ready',
        message: 'December report is generated',
        type: 'info',
      });
      await notif.markRead();
      expect(notif.isRead).toBe(true);
      expect(notif.readAt).toBeInstanceOf(Date);

      await Notification.create({
        user: user._id,
        title: 'Unread Tip',
        message: 'Review monthly caps',
        type: 'info',
      });
      expect(await Notification.countUnread(user._id)).toBe(1);
      await Notification.markAllReadForUser(user._id);
      expect(await Notification.countUnread(user._id)).toBe(0);

      const userExpCats = await Category.findByUserAndType(user._id, 'expense');
      expect(userExpCats.length).toBeGreaterThan(0);
      expect(await resolveCategoryReference(user._id, 'Overall', 'expense')).toBeNull();

      // Database service edge & error cases (404 + select + lean + updates)
      const fetchedExp = await findOwnedRecordById(Expense, expense._id, user._id, 'Expense', {
        select: 'title amount user',
        lean: true,
      });
      expect(fetchedExp.title).toBe('Team Dinner');

      const updatedExp = await updateOwnedRecord(
        Expense,
        expense._id,
        user._id,
        { category: 'Travel', amount: 275 },
        ['category', 'amount'],
        'Expense',
        { categoryType: 'expense' }
      );
      expect(updatedExp.category).toBe('Travel');
      expect(updatedExp.amount).toBe(275);

      const missingId = new mongoose.Types.ObjectId();
      await expect(findOwnedRecordById(Expense, missingId, user._id, 'Expense')).rejects.toThrow(
        'Expense not found'
      );
      await expect(
        updateOwnedRecord(Expense, missingId, user._id, { amount: 1 }, ['amount'], 'Expense')
      ).rejects.toThrow('Expense not found');
      await expect(deleteOwnedRecord(Expense, missingId, user._id, 'Expense')).rejects.toThrow(
        'Expense not found'
      );
      await expect(deleteUserAccountCascade(missingId)).rejects.toThrow('User not found');

      await deleteOwnedRecord(Expense, expense._id, user._id, 'Expense');
      expect(await Expense.findById(expense._id)).toBeNull();
    });

    it('verifies compound, unique, and text indexes exist on all collections', async () => {
      await ensureAllIndexes();

      const [userIdx, incIdx, expIdx, budIdx, catIdx, notifIdx] = await Promise.all([
        User.collection.indexes(),
        Income.collection.indexes(),
        Expense.collection.indexes(),
        Budget.collection.indexes(),
        Category.collection.indexes(),
        Notification.collection.indexes(),
      ]);

      expect(userIdx.some((i) => i.unique && i.key.email === 1)).toBe(true);
      expect(incIdx.some((i) => i.key.user === 1 && i.key.date === -1)).toBe(true);
      expect(incIdx.some((i) => i.name === 'transaction_text_search')).toBe(true);
      expect(expIdx.some((i) => i.key.user === 1 && i.key.paymentMethod === 1)).toBe(true);
      expect(
        budIdx.some(
          (i) => i.unique && i.key.user === 1 && i.key.month === 1 && i.key.category === 1
        )
      ).toBe(true);
      expect(
        catIdx.some((i) => i.unique && i.key.user === 1 && i.key.type === 1 && i.key.name === 1)
      ).toBe(true);
      expect(
        notifIdx.some((i) => i.key.user === 1 && i.key.isRead === 1 && i.key.createdAt === -1)
      ).toBe(true);
    });
  });

  describe('Seeders, Aggregations, Cascade Delete & Backup/Restore', () => {
    it('runs idempotent database seed, executes aggregation pipelines, backs up & restores, and cascade-deletes', async () => {
      const seed1 = await seedDatabase({ dropExisting: true });
      expect(seed1.counts.users).toBe(2);
      expect(seed1.counts.income).toBe(3);
      expect(seed1.counts.expenses).toBe(5);
      expect(seed1.counts.budgets).toBe(2);
      expect(seed1.counts.notifications).toBe(2);

      // Re-seeding without dropExisting must remain idempotent
      const seed2 = await seedDatabase({ dropExisting: false });
      expect(seed2.counts).toEqual(seed1.counts);

      const user = await User.findByEmail('alex.rivera@example.com');
      const [monthly, categories, ive, savingsTrend, budgetUsage, summary] = await Promise.all([
        getMonthlyAnalytics(user._id, 6),
        getCategoryAnalytics(user._id),
        getIncomeVsExpenseAnalytics(user._id, 6),
        getSavingsTrendAnalytics(user._id, 6),
        getBudgetUsageAnalytics(user._id),
        getDashboardSummary(user._id),
      ]);

      expect(monthly).toHaveLength(6);
      expect(categories.expenseCategories.length).toBeGreaterThan(0);
      expect(ive.totals.totalIncome).toBeGreaterThan(0);
      expect(savingsTrend[savingsTrend.length - 1]).toHaveProperty('cumulativeSavings');
      expect(budgetUsage.budgets).toHaveLength(2);
      expect(summary.recentTransactions.length).toBeGreaterThan(0);

      // Backup & Restore round-trip
      const tmpBackupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'et-backup-'));
      try {
        const { manifest } = await backupCollections(tmpBackupDir);
        expect(manifest.collections.expenses).toBe(5);

        await Expense.deleteMany({});
        expect(await Expense.countDocuments()).toBe(0);

        const restored = await restoreCollections(tmpBackupDir, { dropExisting: true });
        expect(restored.expenses).toBe(5);
        expect(await Expense.countDocuments()).toBe(5);
      } finally {
        fs.rmSync(tmpBackupDir, { recursive: true, force: true });
      }

      // Cascade delete removes user and all child records
      await deleteUserAccountCascade(user._id);
      expect(await User.findById(user._id)).toBeNull();
      expect(await Income.countDocuments({ user: user._id })).toBe(0);
      expect(await Expense.countDocuments({ user: user._id })).toBe(0);
      expect(await Budget.countDocuments({ user: user._id })).toBe(0);
      expect(await Notification.countDocuments({ user: user._id })).toBe(0);
    });
  });
});
