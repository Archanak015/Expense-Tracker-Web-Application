const crypto = require('crypto');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { registerUserWithDefaults } = require('../services/databaseService');
const { logSecurityEvent } = require('../services/securityAuditService');
const { issueCsrfToken } = require('../middleware/csrfMiddleware');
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

exports.getCsrfToken = asyncHandler(async (_req, res) => {
  const csrfToken = issueCsrfToken(res);
  return sendSuccess(res, {
    message: 'CSRF token issued',
    data: { csrfToken },
  });
});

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

  const verificationToken = user.createEmailVerificationToken();
  const sessionId = crypto.randomUUID();
  const token = generateAccessToken(user._id, { sid: sessionId, role: user.role });
  const refreshToken = generateRefreshToken(user._id, sessionId);
  user.addSession({
    sessionId,
    rawRefreshToken: refreshToken,
    userAgent: req.headers['user-agent'],
    ip: req.ip,
  });
  user.markLogin();
  await user.save({ validateBeforeSave: false });

  setAuthCookies(res, token, refreshToken);
  issueCsrfToken(res);

  await logSecurityEvent({
    user: user._id,
    actorEmail: user.email,
    event: 'AUTH_LOGIN_SUCCESS',
    severity: 'low',
    req,
    details: { action: 'register', sessionId },
  });

  const payload = {
    user: user.toJSON(),
    token,
    refreshToken,
  };
  if (env.nodeEnv !== 'production') {
    payload.emailVerificationToken = verificationToken;
  }

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Registration successful',
    data: payload,
  });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findByEmail(email, true);
  if (!user) {
    await logSecurityEvent({
      actorEmail: email,
      event: 'AUTH_FAILED_LOGIN',
      severity: 'medium',
      req,
      details: { reason: 'Unknown account' },
    });
    throw new ApiError(401, 'Invalid email or password');
  }

  if (user.isLocked()) {
    await logSecurityEvent({
      user: user._id,
      actorEmail: user.email,
      event: 'ACCOUNT_LOCKED',
      severity: 'high',
      req,
      details: { lockUntil: user.lockUntil },
    });
    throw new ApiError(423, 'Account is temporarily locked due to repeated failed login attempts.');
  }

  if (!user.isActive || user.isSuspended) {
    await logSecurityEvent({
      user: user._id,
      actorEmail: user.email,
      event: 'ACCOUNT_SUSPENDED',
      severity: 'high',
      req,
      details: { reason: user.suspendedReason || 'Deactivated or suspended' },
    });
    throw new ApiError(403, 'Account is suspended or deactivated. Contact support.');
  }

  if (env.requireEmailVerification && !user.isEmailVerified) {
    throw new ApiError(403, 'Please verify your email address before signing in.');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    const justLocked = user.recordFailedLogin();
    await user.save({ validateBeforeSave: false });
    await logSecurityEvent({
      user: user._id,
      actorEmail: user.email,
      event: justLocked ? 'ACCOUNT_LOCKED' : 'AUTH_FAILED_LOGIN',
      severity: justLocked ? 'high' : 'medium',
      req,
      details: { failedAttempts: user.failedLoginAttempts },
    });
    if (justLocked) {
      throw new ApiError(
        423,
        'Account has been temporarily locked due to too many failed login attempts.'
      );
    }
    throw new ApiError(401, 'Invalid email or password');
  }

  user.resetLoginAttempts();
  user.markLogin();

  const sessionId = crypto.randomUUID();
  const token = generateAccessToken(user._id, { sid: sessionId, role: user.role });
  const refreshToken = generateRefreshToken(user._id, sessionId);
  user.addSession({
    sessionId,
    rawRefreshToken: refreshToken,
    userAgent: req.headers['user-agent'],
    ip: req.ip,
  });
  await user.save({ validateBeforeSave: false });

  setAuthCookies(res, token, refreshToken);
  issueCsrfToken(res);

  await logSecurityEvent({
    user: user._id,
    actorEmail: user.email,
    event: 'AUTH_LOGIN_SUCCESS',
    severity: 'low',
    req,
    details: { sessionId, passwordExpired: user.isPasswordExpired() },
  });

  return sendSuccess(res, {
    message: 'Login successful',
    data: {
      user: user.toJSON(),
      token,
      refreshToken,
      passwordExpired: user.isPasswordExpired(),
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

  const user = await User.findById(decoded.id).select('+refreshTokenHash +sessions');
  if (!user || !user.isActive || user.isSuspended) {
    throw new ApiError(401, 'Refresh token is revoked or invalid');
  }

  const sessionId = decoded.sid || crypto.randomUUID();
  const newAccessToken = generateAccessToken(user._id, { sid: sessionId, role: user.role });
  const newRefreshToken = generateRefreshToken(user._id, sessionId);

  const outcome = user.rotateSession({
    sessionId: decoded.sid,
    oldRawToken: incomingToken,
    newRawToken: newRefreshToken,
    userAgent: req.headers['user-agent'],
    ip: req.ip,
  });

  if (outcome === 'reuse_detected') {
    user.revokeAllSessions();
    await user.save({ validateBeforeSave: false });
    clearAuthCookies(res);
    await logSecurityEvent({
      user: user._id,
      actorEmail: user.email,
      event: 'TOKEN_REUSE_DETECTED',
      severity: 'critical',
      req,
      details: { sessionId: decoded.sid || null },
    });
    throw new ApiError(401, 'Refresh token is revoked or invalid');
  }

  await user.save({ validateBeforeSave: false });
  setAuthCookies(res, newAccessToken, newRefreshToken);

  await logSecurityEvent({
    user: user._id,
    actorEmail: user.email,
    event: 'TOKEN_REFRESHED',
    severity: 'low',
    req,
    details: { sessionId },
  });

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
    const userDoc = await User.findById(req.user._id).select('+sessions +refreshTokenHash');
    if (userDoc) {
      if (req.authSessionId) {
        userDoc.removeSession(req.authSessionId);
      } else {
        userDoc.revokeAllSessions();
      }
      await userDoc.save({ validateBeforeSave: false });
      await logSecurityEvent({
        user: userDoc._id,
        actorEmail: userDoc.email,
        event: 'AUTH_LOGOUT',
        severity: 'low',
        req,
        details: { sessionId: req.authSessionId || null },
      });
    }
  }

  clearAuthCookies(res);

  return sendSuccess(res, {
    message: 'Logged out successfully',
    data: {},
  });
});

exports.logoutAll = asyncHandler(async (req, res) => {
  if (req.token) {
    revokeAccessToken(req.token);
  }

  const user = await User.findById(req.user._id).select('+sessions +refreshTokenHash');
  if (user) {
    user.revokeAllSessions();
    await user.save({ validateBeforeSave: false });
    await logSecurityEvent({
      user: user._id,
      actorEmail: user.email,
      event: 'AUTH_LOGOUT_ALL',
      severity: 'medium',
      req,
    });
  }

  clearAuthCookies(res);

  return sendSuccess(res, {
    message: 'All active device sessions have been revoked',
    data: {},
  });
});

exports.getSessions = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+sessions');
  const activeSessions = (user?.sessions || []).map((s) => ({
    sessionId: s.sessionId,
    userAgent: s.userAgent,
    ip: s.ip,
    createdAt: s.createdAt,
    lastUsedAt: s.lastUsedAt,
    expiresAt: s.expiresAt,
    current: Boolean(req.authSessionId && s.sessionId === req.authSessionId),
  }));

  return sendSuccess(res, {
    message: 'Active sessions retrieved',
    data: activeSessions,
  });
});

exports.revokeSession = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+sessions +refreshTokenHash');
  const removed = user ? user.removeSession(req.params.sessionId) : false;
  if (!removed) {
    throw new ApiError(404, 'Session not found');
  }
  await user.save({ validateBeforeSave: false });

  await logSecurityEvent({
    user: user._id,
    actorEmail: user.email,
    event: 'SESSION_REVOKED',
    severity: 'medium',
    req,
    details: { revokedSessionId: req.params.sessionId },
  });

  return sendSuccess(res, {
    message: 'Device session revoked',
    data: {},
  });
});

exports.verifyEmail = asyncHandler(async (req, res) => {
  const rawToken = req.params.token || req.body.token;
  if (!rawToken) {
    throw new ApiError(400, 'Verification token is required');
  }

  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  const user = await User.findOne({
    emailVerificationToken: hashedToken,
    emailVerificationExpire: { $gt: new Date() },
  });

  if (!user) {
    throw new ApiError(400, 'Email verification token is invalid or has expired');
  }

  user.isEmailVerified = true;
  user.isActive = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpire = undefined;
  await user.save({ validateBeforeSave: false });

  await logSecurityEvent({
    user: user._id,
    actorEmail: user.email,
    event: 'EMAIL_VERIFIED',
    severity: 'low',
    req,
  });

  return sendSuccess(res, {
    message: 'Email verified successfully',
    data: { user: user.toJSON() },
  });
});

exports.resendVerification = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  if (user.isEmailVerified) {
    return sendSuccess(res, { message: 'Email is already verified', data: {} });
  }

  const verificationToken = user.createEmailVerificationToken();
  await user.save({ validateBeforeSave: false });

  const data = {};
  if (env.nodeEnv !== 'production') {
    data.emailVerificationToken = verificationToken;
  }

  return sendSuccess(res, {
    message: 'Verification token generated',
    data,
  });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findByEmail(email);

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
  }).select('+password +passwordHistory +sessions');

  if (!user) {
    throw new ApiError(400, 'Reset token is invalid or has expired');
  }

  if (await user.isPasswordReused(password)) {
    throw new ApiError(400, 'Cannot reuse your current password or recent password history');
  }

  user.password = password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;
  user.resetLoginAttempts();
  user.revokeAllSessions();

  const sessionId = crypto.randomUUID();
  const token = generateAccessToken(user._id, { sid: sessionId, role: user.role });
  const refreshToken = generateRefreshToken(user._id, sessionId);
  user.addSession({
    sessionId,
    rawRefreshToken: refreshToken,
    userAgent: req.headers['user-agent'],
    ip: req.ip,
  });
  await user.save();

  setAuthCookies(res, token, refreshToken);

  await logSecurityEvent({
    user: user._id,
    actorEmail: user.email,
    event: 'PASSWORD_RESET',
    severity: 'medium',
    req,
  });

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
