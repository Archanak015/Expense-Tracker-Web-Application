const crypto = require('crypto');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { registerUserWithDefaults } = require('../services/databaseService');
const { sendSuccess } = require('../helpers/responseHelper');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  revokeAccessToken,
  setAuthCookies,
  clearAuthCookies,
} = require('../services/tokenService');
const { env } = require('../config/env');

exports.register = asyncHandler(async (req, res) => {
  const { name, firstName, lastName, email, password, currency } = req.body;

  const existing = await User.findByEmail(email);
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const { user } = await registerUserWithDefaults({
    name,
    ...(firstName ? { firstName } : {}),
    ...(lastName ? { lastName } : {}),
    email,
    password,
    ...(currency ? { currency } : {}),
  });

  const token = generateAccessToken(user._id);
  const refreshToken = generateRefreshToken(user._id);
  user.setRefreshToken(refreshToken);
  await user.save({ validateBeforeSave: false });

  setAuthCookies(res, token, refreshToken);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Registration successful',
    data: {
      user: user.toJSON(),
      token,
      refreshToken,
    },
  });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findByEmail(email, true);
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }

  user.markLogin();
  const token = generateAccessToken(user._id);
  const refreshToken = generateRefreshToken(user._id);
  user.setRefreshToken(refreshToken);
  await user.save({ validateBeforeSave: false });

  setAuthCookies(res, token, refreshToken);

  return sendSuccess(res, {
    message: 'Login successful',
    data: {
      user: user.toJSON(),
      token,
      refreshToken,
    },
  });
});

exports.refreshToken = asyncHandler(async (req, res) => {
  const incomingToken = req.body.refreshToken || req.cookies?.refreshToken;
  if (!incomingToken) {
    throw new ApiError(401, 'Refresh token is required');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(incomingToken);
  } catch {
    throw new ApiError(401, 'Refresh token is invalid or expired');
  }

  const user = await User.findById(decoded.id).select('+refreshTokenHash');
  if (!user || !user.matchesRefreshToken(incomingToken)) {
    throw new ApiError(401, 'Refresh token is revoked or invalid');
  }

  const newAccessToken = generateAccessToken(user._id);
  const newRefreshToken = generateRefreshToken(user._id);
  user.setRefreshToken(newRefreshToken);
  await user.save({ validateBeforeSave: false });

  setAuthCookies(res, newAccessToken, newRefreshToken);

  return sendSuccess(res, {
    message: 'Token refreshed successfully',
    data: {
      token: newAccessToken,
      refreshToken: newRefreshToken,
    },
  });
});

exports.logout = asyncHandler(async (req, res) => {
  let token = req.token;
  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (!token && req.cookies?.token) {
    token = req.cookies.token;
  }

  if (token) {
    revokeAccessToken(token);
  }

  if (req.user) {
    await User.findByIdAndUpdate(req.user._id, { $unset: { refreshTokenHash: 1 } });
  }

  clearAuthCookies(res);

  return sendSuccess(res, {
    message: 'Logged out successfully',
    data: {},
  });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });

  if (!user) {
    return sendSuccess(res, {
      message: 'If an account with that email exists, a password reset link has been generated.',
      data: {},
    });
  }

  const rawResetToken = user.createPasswordResetToken();
  await user.save({ validateBeforeSave: false });

  const data = {};
  if (env.nodeEnv !== 'production') {
    data.resetToken = rawResetToken;
    data.resetUrl = `${env.clientUrl}/reset-password?token=${rawResetToken}`;
  }

  return sendSuccess(res, {
    message: 'If an account with that email exists, a password reset link has been generated.',
    data,
  });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const rawToken = req.params.token || req.body.token;
  const { password } = req.body;

  if (!rawToken) {
    throw new ApiError(400, 'Reset token is required');
  }

  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpire: { $gt: new Date() },
  }).select('+password');

  if (!user) {
    throw new ApiError(400, 'Reset token is invalid or has expired');
  }

  user.password = password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;

  const token = generateAccessToken(user._id);
  const refreshToken = generateRefreshToken(user._id);
  user.setRefreshToken(refreshToken);
  await user.save();

  setAuthCookies(res, token, refreshToken);

  return sendSuccess(res, {
    message: 'Password reset successful',
    data: {
      user: user.toJSON(),
      token,
      refreshToken,
    },
  });
});

exports.getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    message: 'Authenticated user retrieved',
    data: { user: req.user },
  });
});
