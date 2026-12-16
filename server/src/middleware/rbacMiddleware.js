const ApiError = require('../utils/ApiError');
const { ROLE_PERMISSIONS } = require('../constants');
const { logSecurityEvent } = require('../services/securityAuditService');

/**
 * Restrict route access to specific RBAC roles.
 */
function requireRoles(...allowedRoles) {
  return async (req, _res, next) => {
    const role = req.user?.role;
    if (!role || !allowedRoles.includes(role)) {
      await logSecurityEvent({
        user: req.user?._id || null,
        actorEmail: req.user?.email || '',
        event: 'PERMISSION_DENIED',
        severity: 'medium',
        req,
        details: { requiredRoles: allowedRoles, actualRole: role || 'none' },
      });
      return next(new ApiError(403, 'Insufficient role privileges to perform this action'));
    }
    return next();
  };
}

/**
 * Restrict route access based on fine-grained permissions defined in ROLE_PERMISSIONS.
 */
function requirePermissions(...requiredPermissions) {
  return async (req, _res, next) => {
    const role = req.user?.role || 'user';
    const granted = ROLE_PERMISSIONS[role] || [];
    const missing = requiredPermissions.filter((perm) => !granted.includes(perm));

    if (missing.length > 0) {
      await logSecurityEvent({
        user: req.user?._id || null,
        actorEmail: req.user?.email || '',
        event: 'PERMISSION_DENIED',
        severity: 'medium',
        req,
        details: { requiredPermissions, missingPermissions: missing, role },
      });
      return next(new ApiError(403, `Missing required permission(s): ${missing.join(', ')}`));
    }
    return next();
  };
}

module.exports = {
  requireRoles,
  requirePermissions,
};
