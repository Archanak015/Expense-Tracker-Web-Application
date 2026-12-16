const Category = require('../models/Category');
const { DEFAULT_CATEGORIES } = require('../constants');

async function seedUserCategories(userId) {
  const count = await Category.countDocuments({ user: userId });
  if (count > 0) return;
  const docs = DEFAULT_CATEGORIES.map((cat) => ({
    ...cat,
    user: userId,
    isDefault: true,
  }));
  await Category.insertMany(docs);
}

module.exports = { DEFAULT_CATEGORIES, seedUserCategories };
