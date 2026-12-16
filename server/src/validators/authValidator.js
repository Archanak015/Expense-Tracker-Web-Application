const { body } = require('express-validator');
const { CURRENCIES } = require('../constants');

const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,128}$/;

function strongPasswordRule(field = 'password', label = 'Password') {
  return body(field)
    .notEmpty()
    .withMessage(`${label} is required`)
    .isLength({ min: 8, max: 128 })
    .withMessage(`${label} must be between 8 and 128 characters`)
    .matches(STRONG_PASSWORD_REGEX)
    .withMessage(
      `${label} must include uppercase, lowercase, number, and special character`
    );
}

const registerValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  strongPasswordRule('password', 'Password'),
  body('currency').optional().isIn(CURRENCIES).withMessage('Unsupported currency'),
];

const loginValidator = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
];

const forgotPasswordValidator = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
];

const resetPasswordValidator = [
  body('token').optional().isString().trim().notEmpty().withMessage('Reset token is invalid'),
  strongPasswordRule('password', 'Password'),
];

module.exports = {
  STRONG_PASSWORD_REGEX,
  strongPasswordRule,
  registerValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
};
