const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { env } = require('../config/env');

const revokedTokens = new Map();

function pruneExpiredTokens() {
  const now = Date.now();
  for (const [jti, expMs] of revokedTokens.entries()) {
    if (expMs <= now) {
      revokedTokens.delete(jti);
    }
  }
}

function generateAccessToken(userId) {
  const jti = crypto.randomUUID();
  return jwt.sign({ id: userId.toString(), jti, type: 'access' }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function generateRefreshToken(userId) {
  const jti = crypto.randomUUID();
  return jwt.sign({ id: userId.toString(), jti, type: 'refresh' }, env.jwtRefreshSecret, {
    expiresIn: env.jwtRefreshExpiresIn,
  });
}

function verifyAccessToken(token) {
  const decoded = jwt.verify(token, env.jwtSecret);
  if (decoded.jti && revokedTokens.has(decoded.jti)) {
    throw new Error('Token has been revoked');
  }
  return decoded;
}

function verifyRefreshToken(token) {
  return jwt.verify(token, env.jwtRefreshSecret);
}

function revokeAccessToken(token) {
  try {
    const decoded = jwt.decode(token);
    if (decoded && decoded.jti) {
      const expMs = decoded.exp ? decoded.exp * 1000 : Date.now() + 7 * 24 * 60 * 60 * 1000;
      revokedTokens.set(decoded.jti, expMs);
      pruneExpiredTokens();
    }
  } catch {
    // Ignore malformed tokens on logout
  }
}

function setAuthCookies(res, accessToken, refreshToken) {
  res.cookie('token', accessToken, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSecure ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
  if (refreshToken) {
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: env.cookieSecure,
      sameSite: env.cookieSecure ? 'none' : 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: '/',
    });
  }
}

function clearAuthCookies(res) {
  const opts = {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSecure ? 'none' : 'lax',
    path: '/',
  };
  res.clearCookie('token', opts);
  res.clearCookie('refreshToken', opts);
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  revokeAccessToken,
  setAuthCookies,
  clearAuthCookies,
};
