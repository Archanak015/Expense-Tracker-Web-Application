const { body, param } = require('express-validator');
const { CATEGORY_TYPES, PAYMENT_METHODS, RECURRING_FREQUENCIES } = require('../constants');

const idParamValidator = [param('id').isMongoId().withMessage('Invalid resource ID')];

const sharedOptionalFields = [
  body('tags')
    .optional()
    .custom((value) => Array.isArray(value) || typeof value === 'string')
    .withMessage('Tags must be an array or comma-separated string'),
  body('recurringFrequency')
    .optional()
    .isIn(RECURRING_FREQUENCIES)
    .withMessage('Invalid recurring frequency'),
  body('nextRecurringDate')
    .optional({ nullable: true, checkFalsy: true })
    .isISO8601()
    .withMessage('Next recurring date must be a valid ISO date'),
];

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
  ...sharedOptionalFields,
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
  ...sharedOptionalFields,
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
  ...sharedOptionalFields,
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
  ...sharedOptionalFields,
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
