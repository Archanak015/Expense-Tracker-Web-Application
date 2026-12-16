const User = require('../models/User');
const Income = require('../models/Income');
const Expense = require('../models/Expense');
const Budget = require('../models/Budget');
const Category = require('../models/Category');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../helpers/responseHelper');
const { clearAuthCookies, revokeAccessToken } = require('../services/tokenService');

exports.getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return sendSuccess(res, {
    message: 'Profile retrieved successfully',
    data: { user: user.toJSON() },
  });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const allowedFields = [
    'name',
    'phone',
    'occupation',
    'currency',
    'monthlySavingsGoal',
    'notificationsEnabled',
  ];

  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  const user = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true,
  });

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  return sendSuccess(res, {
    message: 'Profile updated successfully',
    data: { user: user.toJSON() },
  });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  user.password = newPassword;
  await user.save();

  return sendSuccess(res, {
    message: 'Password changed successfully',
    data: {},
  });
});

exports.uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'Please upload an image file');
  }

  const avatarUrl = `/uploads/avatars/${req.file.filename}`;
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { avatar: avatarUrl },
    { new: true }
  );

  return sendSuccess(res, {
    message: 'Avatar uploaded successfully',
    data: {
      avatar: avatarUrl,
      user: user.toJSON(),
    },
  });
});

exports.deleteAccount = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  await Promise.all([
    Income.deleteMany({ user: userId }),
    Expense.deleteMany({ user: userId }),
    Budget.deleteMany({ user: userId }),
    Category.deleteMany({ user: userId }),
    Notification.deleteMany({ user: userId }),
  ]);

  await user.deleteOne();
  if (req.token) {
    revokeAccessToken(req.token);
  }
  clearAuthCookies(res);

  return sendSuccess(res, {
    message: 'User account and associated data deleted successfully',
    data: {},
  });
});
