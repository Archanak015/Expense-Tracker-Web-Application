const { body } = require('express-validator');
const { GOAL_STATUSES } = require('../constants');
const { idParamValidator } = require('./transactionValidator');

const createGoalValidator = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Goal title is required')
    .isLength({ max: 100 })
    .withMessage('Goal title cannot exceed 100 characters'),
  body('targetAmount').isFloat({ min: 1 }).withMessage('Target amount must be at least 1'),
  body('currentAmount')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Current amount cannot be negative'),
  body('targetDate').isISO8601().withMessage('Target date must be a valid ISO date'),
  body('category').optional().trim().isLength({ max: 60 }),
  body('status').optional().isIn(GOAL_STATUSES),
  body('notes').optional().trim().isLength({ max: 300 }),
];

const updateGoalValidator = [
  ...idParamValidator,
  body('title').optional().trim().notEmpty().isLength({ max: 100 }),
  body('targetAmount').optional().isFloat({ min: 1 }),
  body('currentAmount').optional().isFloat({ min: 0 }),
  body('targetDate').optional().isISO8601(),
  body('category').optional().trim().isLength({ max: 60 }),
  body('status').optional().isIn(GOAL_STATUSES),
  body('notes').optional().trim().isLength({ max: 300 }),
];

const contributeGoalValidator = [
  ...idParamValidator,
  body('amount').isFloat({ gt: 0 }).withMessage('Contribution amount must be greater than 0'),
];

module.exports = {
  createGoalValidator,
  updateGoalValidator,
  contributeGoalValidator,
};
