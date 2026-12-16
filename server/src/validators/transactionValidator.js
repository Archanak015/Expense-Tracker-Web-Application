const { body, param } = require('express-validator');
const { CATEGORY_TYPES, PAYMENT_METHODS } = require('../constants');

const idParamValidator = [param('id').isMongoId().withMessage('Invalid resource ID')];

const createIncomeValidator = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Title is required')
    .isLength({ max: 120 })
    .withMessage('Title cannot exceed 120 characters'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  body('category').trim().notEmpty().withMessage('Category is required'),
  body('source').optional().trim().isLength({ max: 100 }),
  body('date').optional().isISO8601().withMessage('Date must be a valid ISO date'),
  body('notes').optional().trim().isLength({ max: 500 }),
  body('isRecurring').optional().isBoolean(),
];

const updateIncomeValidator = [
  ...idParamValidator,
  body('title').optional().trim().notEmpty().isLength({ max: 120 }),
  body('amount').optional().isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  body('category').optional().trim().notEmpty(),
  body('source').optional().trim().isLength({ max: 100 }),
  body('date').optional().isISO8601().withMessage('Date must be a valid ISO date'),
  body('notes').optional().trim().isLength({ max: 500 }),
  body('isRecurring').optional().isBoolean(),
];

const createExpenseValidator = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Title is required')
    .isLength({ max: 120 })
    .withMessage('Title cannot exceed 120 characters'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  body('category').trim().notEmpty().withMessage('Category is required'),
  body('paymentMethod')
    .optional()
    .isIn(PAYMENT_METHODS)
    .withMessage('Invalid payment method'),
  body('date').optional().isISO8601().withMessage('Date must be a valid ISO date'),
  body('notes').optional().trim().isLength({ max: 500 }),
  body('isRecurring').optional().isBoolean(),
];

const updateExpenseValidator = [
  ...idParamValidator,
  body('title').optional().trim().notEmpty().isLength({ max: 120 }),
  body('amount').optional().isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  body('category').optional().trim().notEmpty(),
  body('paymentMethod')
    .optional()
    .isIn(PAYMENT_METHODS)
    .withMessage('Invalid payment method'),
  body('date').optional().isISO8601().withMessage('Date must be a valid ISO date'),
  body('notes').optional().trim().isLength({ max: 500 }),
  body('isRecurring').optional().isBoolean(),
];

const createCategoryValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Category name is required')
    .isLength({ max: 50 })
    .withMessage('Category name cannot exceed 50 characters'),
  body('type').isIn(CATEGORY_TYPES).withMessage('Category type must be income or expense'),
  body('icon').optional().trim().isLength({ max: 40 }),
  body('color').optional().trim().isLength({ max: 20 }),
];

const updateCategoryValidator = [
  ...idParamValidator,
  body('name').optional().trim().notEmpty().isLength({ max: 50 }),
  body('icon').optional().trim().isLength({ max: 40 }),
  body('color').optional().trim().isLength({ max: 20 }),
];

module.exports = {
  idParamValidator,
  createIncomeValidator,
  updateIncomeValidator,
  createExpenseValidator,
  updateExpenseValidator,
  createCategoryValidator,
  updateCategoryValidator,
};
