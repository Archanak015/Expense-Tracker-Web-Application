const User = require('../models/User');
const SecurityLog = require('../models/SecurityLog');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../helpers/responseHelper');
const { logSecurityEvent } = require('../services/securityAuditService');
const { USER_ROLES } = require('../constants');

exports.listUsers = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.role && USER_ROLES.includes(req.query.role)) {
    filter.role = req.query.role;
  }
  if (req.query.isActive !== undefined) {
    filter.isActive = req.query.isActive === 'true';
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select(
        'name firstName lastName email role isActive isSuspended isEmailVerified lockUntil lastLoginAt createdAt'
      )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Users retrieved successfully',
    data: users,
    extra: {
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

exports.updateUserStatus = asyncHandler(async (req, res) => {
  const { isActive, isSuspended, suspendedReason, unlockAccount } = req.body;

  const user = await User.findById(req.params.id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (typeof isActive === 'boolean') user.isActive = isActive;
  if (typeof isSuspended === 'boolean') user.isSuspended = isSuspended;
  if (suspendedReason !== undefined) user.suspendedReason = String(suspendedReason).slice(0, 200);
  if (unlockAccount) {
    user.resetLoginAttempts();
  }

  await user.save({ validateBeforeSave: false });

  await logSecurityEvent({
    user: req.user._id,
    actorEmail: req.user.email,
    event: 'ADMIN_ACTION',
    severity: 'high',
    req,
    details: {
      action: 'updateUserStatus',
      targetUserId: user._id.toString(),
      isActive: user.isActive,
      isSuspended: user.isSuspended,
      unlockAccount: Boolean(unlockAccount),
    },
  });

  return sendSuccess(res, {
    message: 'User account status updated',
    data: { user: user.toJSON() },
  });
});

exports.updateUserRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  if (!USER_ROLES.includes(role)) {
    throw new ApiError(400, `Role must be one of: ${USER_ROLES.join(', ')}`);
  }

  const user = await User.findById(req.params.id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const previousRole = user.role;
  user.role = role;
  await user.save({ validateBeforeSave: false });

  await logSecurityEvent({
    user: req.user._id,
    actorEmail: req.user.email,
    event: 'ADMIN_ACTION',
    severity: 'high',
    req,
    details: {
      action: 'updateUserRole',
      targetUserId: user._id.toString(),
      previousRole,
      newRole: role,
    },
  });

  return sendSuccess(res, {
    message: 'User role updated successfully',
    data: { user: user.toJSON() },
  });
});

exports.getSecurityLogs = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.event) filter.event = req.query.event;
  if (req.query.severity) filter.severity = req.query.severity;
  if (req.query.userId) filter.user = req.query.userId;

  const [logs, total] = await Promise.all([
    SecurityLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    SecurityLog.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Security audit logs retrieved successfully',
    data: logs,
    extra: {
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});
