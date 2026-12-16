const User = require('../../models/User');
const Category = require('../../models/Category');
const Income = require('../../models/Income');
const Expense = require('../../models/Expense');
const Budget = require('../../models/Budget');
const Notification = require('../../models/Notification');
const { seedUserCategories } = require('../../utils/seedCategories');
const { computeBudgetUsage } = require('../../services/budgetAlertService');
const { toMonthKey } = require('../../helpers/dateHelper');

function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

async function ensureAllIndexes() {
  await Promise.all([
    User.syncIndexes(),
    Category.syncIndexes(),
    Income.syncIndexes(),
    Expense.syncIndexes(),
    Budget.syncIndexes(),
    Notification.syncIndexes(),
  ]);
}

/**
 * Seed realistic relational demo data (Users, Categories, Income, Expenses, Budgets, Notifications).
 * Safe to invoke repeatedly: idempotent unless `dropExisting: true` is passed.
 */
async function seedDatabase({ dropExisting = false } = {}) {
  if (dropExisting) {
    await Promise.all([
      Income.deleteMany({}),
      Expense.deleteMany({}),
      Budget.deleteMany({}),
      Category.deleteMany({}),
      Notification.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  let demoUser = await User.findOne({ email: 'alex.rivera@example.com' });
  if (!demoUser) {
    demoUser = await User.create({
      firstName: 'Alex',
      lastName: 'Rivera',
      name: 'Alex Rivera',
      email: 'alex.rivera@example.com',
      password: 'Password123!',
      role: 'user',
      currency: 'USD',
      occupation: 'Software Engineer',
      monthlySavingsGoal: 1500,
      isActive: true,
      isEmailVerified: true,
    });
  }

  let adminUser = await User.findOne({ email: 'admin@expensetracker.dev' });
  if (!adminUser) {
    adminUser = await User.create({
      firstName: 'System',
      lastName: 'Admin',
      name: 'System Admin',
      email: 'admin@expensetracker.dev',
      password: 'AdminPassword123!',
      role: 'admin',
      currency: 'USD',
      occupation: 'Platform Administrator',
      isActive: true,
      isEmailVerified: true,
    });
  }

  await Promise.all([seedUserCategories(demoUser._id), seedUserCategories(adminUser._id)]);

  const categories = await Category.find({ user: demoUser._id }).lean();
  const catMap = Object.fromEntries(categories.map((c) => [`${c.type}:${c.name}`, c._id]));

  const existingIncome = await Income.countDocuments({ user: demoUser._id });
  if (existingIncome === 0) {
    await Income.insertMany([
      {
        user: demoUser._id,
        title: 'Monthly Software Engineering Salary',
        description: 'Primary employer payroll deposit',
        amount: 6400,
        category: 'Salary',
        categoryRef: catMap['income:Salary'] || null,
        source: 'Acme Tech Corp',
        date: daysAgo(5),
        notes: 'Direct deposit',
        isRecurring: true,
      },
      {
        user: demoUser._id,
        title: 'Cloud Architecture Consulting',
        description: 'Part-time advisory retainer',
        amount: 1200,
        category: 'Freelance',
        categoryRef: catMap['income:Freelance'] || null,
        source: 'Startup Advisory',
        date: daysAgo(12),
        notes: 'Q4 retainer milestone',
      },
      {
        user: demoUser._id,
        title: 'Previous Month Salary',
        description: 'Prior cycle payroll deposit',
        amount: 6400,
        category: 'Salary',
        categoryRef: catMap['income:Salary'] || null,
        source: 'Acme Tech Corp',
        date: daysAgo(35),
        notes: 'Direct deposit',
        isRecurring: true,
      },
    ]);
  }

  const existingExpenses = await Expense.countDocuments({ user: demoUser._id });
  if (existingExpenses === 0) {
    await Expense.insertMany([
      {
        user: demoUser._id,
        title: 'Monthly Apartment Rent',
        description: 'Downtown residence lease',
        amount: 1950,
        category: 'Housing & Rent',
        categoryRef: catMap['expense:Housing & Rent'] || null,
        paymentMethod: 'Bank Transfer',
        date: daysAgo(3),
        notes: 'Auto-debit rent payment',
        isRecurring: true,
      },
      {
        user: demoUser._id,
        title: 'Organic Grocery Market',
        description: 'Weekly groceries and produce',
        amount: 340,
        category: 'Food & Dining',
        categoryRef: catMap['expense:Food & Dining'] || null,
        paymentMethod: 'Card',
        date: daysAgo(2),
        notes: 'Household pantry restock',
      },
      {
        user: demoUser._id,
        title: 'Fiber Internet & Utilities',
        description: 'Electric and gigabit fiber',
        amount: 165,
        category: 'Utilities & Bills',
        categoryRef: catMap['expense:Utilities & Bills'] || null,
        paymentMethod: 'Card',
        date: daysAgo(8),
        isRecurring: true,
      },
      {
        user: demoUser._id,
        title: 'City Metro & Commute Pass',
        description: 'Monthly transit pass and fuel',
        amount: 210,
        category: 'Transportation',
        categoryRef: catMap['expense:Transportation'] || null,
        paymentMethod: 'UPI',
        date: daysAgo(10),
      },
      {
        user: demoUser._id,
        title: 'Prior Month Rent',
        description: 'Previous billing cycle rent',
        amount: 1950,
        category: 'Housing & Rent',
        categoryRef: catMap['expense:Housing & Rent'] || null,
        paymentMethod: 'Bank Transfer',
        date: daysAgo(34),
        isRecurring: true,
      },
    ]);
  }

  const currentMonth = toMonthKey(new Date());
  const existingBudgets = await Budget.countDocuments({ user: demoUser._id, month: currentMonth });
  if (existingBudgets === 0) {
    const createdBudgets = await Budget.create([
      {
        user: demoUser._id,
        name: 'Total Monthly Spending Cap',
        month: currentMonth,
        category: 'Overall',
        limit: 4200,
        alertThreshold: 80,
      },
      {
        user: demoUser._id,
        name: 'Food & Dining Limit',
        month: currentMonth,
        category: 'Food & Dining',
        categoryRef: catMap['expense:Food & Dining'] || null,
        limit: 400,
        alertThreshold: 80,
      },
    ]);

    const usages = await computeBudgetUsage(demoUser._id, createdBudgets);
    await Promise.all(
      createdBudgets.map((doc, idx) => {
        doc.remainingBudget = usages[idx].remainingBudget;
        doc.usagePercentage = usages[idx].usagePercentage;
        return doc.save();
      })
    );
  }

  const existingNotifications = await Notification.countDocuments({ user: demoUser._id });
  if (existingNotifications === 0) {
    await Notification.insertMany([
      {
        user: demoUser._id,
        title: 'Welcome to Expense Tracker',
        message: 'Your financial dashboard and default categories are configured.',
        type: 'info',
        isRead: false,
      },
      {
        user: demoUser._id,
        title: `Budget Alert (85%): Food & Dining`,
        message: `You have reached 85% ($340.00 / $400.00) of your Food & Dining budget for ${currentMonth}.`,
        type: 'budget_warning',
        isRead: false,
        metadata: { month: currentMonth, category: 'Food & Dining', percentUsed: 85 },
      },
    ]);
  }

  const [usersCount, categoriesCount, incomeCount, expenseCount, budgetCount, notificationCount] =
    await Promise.all([
      User.countDocuments(),
      Category.countDocuments(),
      Income.countDocuments(),
      Expense.countDocuments(),
      Budget.countDocuments(),
      Notification.countDocuments(),
    ]);

  return {
    demoUserEmail: demoUser.email,
    counts: {
      users: usersCount,
      categories: categoriesCount,
      income: incomeCount,
      expenses: expenseCount,
      budgets: budgetCount,
      notifications: notificationCount,
    },
  };
}

module.exports = {
  seedDatabase,
  ensureAllIndexes,
};
