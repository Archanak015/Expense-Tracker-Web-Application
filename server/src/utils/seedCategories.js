const Category = require('../models/Category');
const { DEFAULT_CATEGORIES } = require('../constants');

async function seedUserCategories(userId, session = null) {
  const countQuery = Category.countDocuments({ user: userId });
  if (session) countQuery.session(session);
  const count = await countQuery;
  if (count > 0) return [];

  const docs = DEFAULT_CATEGORIES.map((cat) => ({
    ...cat,
    user: userId,
    isDefault: true,
  }));
  return Category.insertMany(docs, session ? { session } : undefined);
}

module.exports = { DEFAULT_CATEGORIES, seedUserCategories };
