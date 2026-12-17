const SecurityLog = require('../models/SecurityLog');
const logger = require('../config/logger');
const { recordAuthMetric } = require('../middleware/metricsMiddleware');

/**
 * Record structured security telemetry both to application logs and the SecurityLog collection.
 * Never throws so security failures never mask or corrupt upstream HTTP responses.
 */
async function logSecurityEvent({
  user = null,
  actorEmail = '',
  event,
  severity = 'low',
  req = null,
  details = {},
}) {
  const ip = req ? req.ip || req.headers?.['x-forwarded-for'] || '' : '';
  const userAgent = req ? String(req.headers?.['user-agent'] || '').slice(0, 200) : '';
  const path = req ? req.originalUrl || req.path || '' : '';

  const isFailure = severity === 'high' || severity === 'critical' || event.includes('FAILED');
  recordAuthMetric(event, isFailure ? 'failure' : 'success');
  logger.logAudit(`[SECURITY] ${event}`, {
    userId: user ? user.toString() : null,
    actorEmail,
    severity,
    ip,
    path,
    ...details,
  });

  try {
    return await SecurityLog.create({
      user,
      actorEmail,
      event,
      severity,
      ip,
      userAgent,
      path,
      details,
    });
  } catch (err) {
    logger.warn('Failed to persist security audit log', { error: err.message, event });
    return null;
  }
}

module.exports = { logSecurityEvent };
