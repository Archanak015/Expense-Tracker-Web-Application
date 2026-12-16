const Category = require('../models/Category');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { seedUserCategories } = require('../utils/seedCategories');
const { authorizeOwnership } = require('../middleware/authMiddleware');
const { sendSuccess } = require('../helpers/responseHelper');

exports.getCategories = asyncHandler(async (req, res) => {
  await seedUserCategories(req.user._id);
  const filter = { user: req.user._id };
  if (req.query.type && ['income', 'expense'].includes(req.query.type)) {
    filter.type = req.query.type;
  }
  const categories = await Category.find(filter).sort({ isDefault: -1, name: 1 });
  return sendSuccess(res, {
    message: 'Categories retrieved successfully',
    data: categories,
  });
});

exports.createCategory = asyncHandler(async (req, res) => {
  const { name, type, icon, color } = req.body;
  const existing = await Category.findOne({
    user: req.user._id,
    type,
    name: { $regex: `^${name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
  });

  if (existing) {
    throw new ApiError(409, 'Category already exists');
  }

  const category = await Category.create({
    user: req.user._id,
    name,
    type,
    icon: icon || 'tag',
    color: color || '#3B82F6',
    isDefault: false,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Category created successfully',
    data: category,
  });
});

exports.updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }
  authorizeOwnership(category.user, req.user._id, 'category');

  const updatable = ['name', 'icon', 'color'];
  for (const field of updatable) {
    if (req.body[field] !== undefined) {
      category[field] = req.body[field];
    }
  }
  await category.save();

  return sendSuccess(res, {
    message: 'Category updated successfully',
    data: category,
  });
});

exports.deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }
  authorizeOwnership(category.user, req.user._id, 'category');
  if (category.isDefault) {
    throw new ApiError(400, 'Default categories cannot be deleted');
  }

  await category.deleteOne();
  return sendSuccess(res, {
    message: 'Category deleted successfully',
    data: {},
  });
});
