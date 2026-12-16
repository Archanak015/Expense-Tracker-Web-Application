const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'JPY'];

const USER_ROLES = ['user', 'admin'];

const PAYMENT_METHODS = ['Card', 'Cash', 'Bank Transfer', 'UPI', 'Wallet', 'Other'];

const CATEGORY_TYPES = ['income', 'expense'];

const NOTIFICATION_TYPES = ['budget_warning', 'budget_exceeded', 'info', 'security'];

const BUDGET_STATUS = {
  OK: 'ok',
  WARNING: 'warning',
  EXCEEDED: 'exceeded',
};

const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
};

const DEFAULT_CATEGORIES = [
  { name: 'Food & Dining', type: 'expense', icon: 'utensils', color: '#EF4444' },
  { name: 'Transportation', type: 'expense', icon: 'car', color: '#F59E0B' },
  { name: 'Housing & Rent', type: 'expense', icon: 'home', color: '#3B82F6' },
  { name: 'Utilities & Bills', type: 'expense', icon: 'zap', color: '#8B5CF6' },
  { name: 'Shopping', type: 'expense', icon: 'shopping-bag', color: '#EC4899' },
  { name: 'Healthcare', type: 'expense', icon: 'heart', color: '#10B981' },
  { name: 'Entertainment', type: 'expense', icon: 'film', color: '#6366F1' },
  { name: 'Travel', type: 'expense', icon: 'plane', color: '#06B6D4' },
  { name: 'Education', type: 'expense', icon: 'book', color: '#14B8A6' },
  { name: 'Others', type: 'expense', icon: 'tag', color: '#64748B' },
  { name: 'Salary', type: 'income', icon: 'briefcase', color: '#10B981' },
  { name: 'Freelance', type: 'income', icon: 'laptop', color: '#3B82F6' },
  { name: 'Investments', type: 'income', icon: 'trending-up', color: '#8B5CF6' },
  { name: 'Business', type: 'income', icon: 'building', color: '#F59E0B' },
  { name: 'Bonus', type: 'income', icon: 'gift', color: '#EC4899' },
  { name: 'Other Income', type: 'income', icon: 'plus-circle', color: '#64748B' },
];

module.exports = {
  CURRENCIES,
  USER_ROLES,
  PAYMENT_METHODS,
  CATEGORY_TYPES,
  NOTIFICATION_TYPES,
  BUDGET_STATUS,
  HTTP_STATUS,
  DEFAULT_CATEGORIES,
};
