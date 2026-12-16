const crypto = require('crypto');
const { env } = require('../config/env');
const ApiError = require('../utils/ApiError');
const { logSecurityEvent } = require('../services/securityAuditService');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function issueCsrfToken(res) {
  const token = crypto.randomBytes(24).toString('hex');
  res.cookie('XSRF-TOKEN', token, {
    httpOnly: false,
    secure: env.cookieSecure,
    sameSite: env.cookieSecure ? 'none' : 'lax',
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  });
  return token;
}

/**
 * Double-submit CSRF & Origin check for cookie-authenticated state-changing requests.
 * Requests carrying a Bearer Authorization header are inherently immune to browser CSRF.
 */
async function csrfProtection(req, _res, next) {
  if (!env.csrfEnabled || SAFE_METHODS.has(req.method)) {
    return next();
  }

  // Enforce in production/development when cookies carry auth, or in tests when explicitly flagged
  const forceCheck = req.headers['x-enforce-csrf'] === 'true';
  if (env.nodeEnv === 'test' && !forceCheck) {
    return next();
  }

  const hasBearer = Boolean(
    req.headers.authorization && req.headers.authorization.startsWith('Bearer ')
  );
  const hasAuthCookies = Boolean(req.cookies?.token || req.cookies?.refreshToken);

  if ((hasBearer && !forceCheck) || (!hasAuthCookies && !forceCheck)) {
    return next();
  }

  // Origin / Referer check
  const allowedOrigins = env.clientUrl.split(',').map((o) => o.trim());
  const origin = req.headers.origin;
  if (origin && !allowedOrigins.includes(origin)) {
    await logSecurityEvent({
      user: req.user?._id || null,
      event: 'CSRF_VALIDATION_FAILED',
      severity: 'high',
      req,
      details: { reason: 'Origin mismatch', origin },
    });
    return next(new ApiError(403, 'CSRF validation failed: origin not allowed'));
  }

  const cookieToken = req.cookies?.['XSRF-TOKEN'];
  const headerToken = req.headers['x-csrf-token'] || req.headers['x-xsrf-token'];

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    await logSecurityEvent({
      user: req.user?._id || null,
      event: 'CSRF_VALIDATION_FAILED',
      severity: 'high',
      req,
      details: { reason: 'Missing or mismatched CSRF token' },
    });
    return next(new ApiError(403, 'Invalid or missing CSRF token'));
  }

  return next();
}

module.exports = {
  issueCsrfToken,
  csrfProtection,
};
