const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { authorizeOwnership } = require('../middleware/authMiddleware');
const { sendSuccess } = require('../helpers/responseHelper');
const { evaluateFinancialAlerts } = require('../services/financialAlertService');

exports.checkAlerts = asyncHandler(async (req, res) => {
  const created = await evaluateFinancialAlerts(req.user._id);
  const unreadCount = await Notification.countDocuments({ user: req.user._id, isRead: false });

  return sendSuccess(res, {
    message:
      created.length > 0
        ? `Generated ${created.length} new financial alert(s)`
        : 'All recurring payments and balances checked',
    data: created,
    extra: { unreadCount },
  });
});

exports.getNotifications = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.unread === 'true') {
    filter.isRead = false;
  }

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(50),
    Notification.countDocuments({ user: req.user._id, isRead: false }),
  ]);

  return sendSuccess(res, {
    message: 'Notifications retrieved successfully',
    data: notifications,
    extra: { unreadCount },
  });
});

exports.markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findById(req.params.id);
  if (!notification) {
    throw new ApiError(404, 'Notification not found');
  }
  authorizeOwnership(notification.user, req.user._id, 'notification');

  await notification.markRead();

  return sendSuccess(res, {
    message: 'Notification marked as read',
    data: notification,
  });
});

exports.markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
  return sendSuccess(res, {
    message: 'All notifications marked as read',
    data: {},
  });
});

exports.deleteNotification = asyncHandler(async (req, res) => {
  const notification = await Notification.findById(req.params.id);
  if (!notification) {
    throw new ApiError(404, 'Notification not found');
  }
  authorizeOwnership(notification.user, req.user._id, 'notification');

  await notification.deleteOne();
  return sendSuccess(res, {
    message: 'Notification deleted',
    data: {},
  });
});
