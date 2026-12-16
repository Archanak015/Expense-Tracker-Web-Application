const { body } = require('express-validator');
const { CURRENCIES } = require('../constants');
const { strongPasswordRule } = require('./authValidator');

const updateProfileValidator = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters'),
  body('phone').optional().trim().isLength({ max: 25 }).withMessage('Phone number is too long'),
  body('occupation').optional().trim().isLength({ max: 80 }).withMessage('Occupation is too long'),
  body('currency').optional().isIn(CURRENCIES).withMessage('Unsupported currency'),
  body('monthlySavingsGoal')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Monthly savings goal must be non-negative'),
  body('notificationsEnabled')
    .optional()
    .isBoolean()
    .withMessage('notificationsEnabled must be a boolean'),
];

const changePasswordValidator = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  strongPasswordRule('newPassword', 'New password'),
];

module.exports = {
  updateProfileValidator,
  changePasswordValidator,
};
