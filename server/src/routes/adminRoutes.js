const express = require('express');
const { body, param } = require('express-validator');
const adminController = require('../controllers/adminController');
const { protect } = require('../middleware/authMiddleware');
const { requireRoles, requirePermissions } = require('../middleware/rbacMiddleware');
const validate = require('../middleware/validateMiddleware');
const { USER_ROLES } = require('../constants');

const router = express.Router();

router.use(protect);

router.get(
  '/users',
  requireRoles('admin', 'manager'),
  requirePermissions('admin:users'),
  adminController.listUsers
);

router.patch(
  '/users/:id/status',
  requireRoles('admin'),
  requirePermissions('admin:users'),
  [
    param('id').isMongoId().withMessage('Invalid user ID'),
    body('isActive').optional().isBoolean(),
    body('isSuspended').optional().isBoolean(),
    body('suspendedReason').optional().isString().trim().isLength({ max: 200 }),
    body('unlockAccount').optional().isBoolean(),
  ],
  validate,
  adminController.updateUserStatus
);

router.patch(
  '/users/:id/role',
  requireRoles('admin'),
  requirePermissions('admin:roles'),
  [
    param('id').isMongoId().withMessage('Invalid user ID'),
    body('role')
      .isIn(USER_ROLES)
      .withMessage(`Role must be one of: ${USER_ROLES.join(', ')}`),
  ],
  validate,
  adminController.updateUserRole
);

router.get(
  '/security-logs',
  requireRoles('admin', 'manager'),
  requirePermissions('audit:read'),
  adminController.getSecurityLogs
);

module.exports = router;
