const { body, param } = require('express-validator');

const createBudgetValidator = [
  body('name').optional().trim().isLength({ max: 100 }),
  body('month')
    .trim()
    .notEmpty()
    .withMessage('Month is required')
    .matches(/^\d{4}-(0[1-9]|1[0-2])$/)
    .withMessage('Month must be in YYYY-MM format'),
  body('category').optional().trim().notEmpty(),
  body('limit').isFloat({ min: 1 }).withMessage('Budget limit must be at least 1'),
  body('alertThreshold')
    .optional()
    .isFloat({ min: 10, max: 100 })
    .withMessage('Alert threshold must be between 10 and 100'),
];

const updateBudgetValidator = [
  param('id').isMongoId().withMessage('Invalid budget ID'),
  body('name').optional().trim().isLength({ max: 100 }),
  body('month')
    .optional()
    .trim()
    .matches(/^\d{4}-(0[1-9]|1[0-2])$/)
    .withMessage('Month must be in YYYY-MM format'),
  body('category').optional().trim().notEmpty(),
  body('limit').optional().isFloat({ min: 1 }).withMessage('Budget limit must be at least 1'),
  body('alertThreshold')
    .optional()
    .isFloat({ min: 10, max: 100 })
    .withMessage('Alert threshold must be between 10 and 100'),
];

module.exports = {
  createBudgetValidator,
  updateBudgetValidator,
};
