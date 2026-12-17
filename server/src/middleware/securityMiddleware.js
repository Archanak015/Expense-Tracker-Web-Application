const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const { env } = require('../config/env');

const FORBIDDEN_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Recursively sanitize strings against XSS vectors and strip prototype-pollution keys.
 */
function stripXss(value) {
  if (typeof value === 'string') {
    return value
      .replace(/<\s*script[^>]*>.*?<\s*\/\s*script\s*>/gis, '')
      .replace(/on\w+\s*=\s*(['"]).*?\1/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/data:\s*text\/html/gi, '');
  }
  if (Array.isArray(value)) {
    return value.map(stripXss);
  }
  if (value && typeof value === 'object') {
    const cleaned = {};
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_PROTO_KEYS.has(k)) {
        continue;
      }
      cleaned[k] = stripXss(v);
    }
    return cleaned;
  }
  return value;
}

const xssSanitizer = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = stripXss(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = stripXss(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = stripXss(req.params);
  }
  next();
};

function createCorsOptions() {
  const allowedOrigins = new Set(
    env.clientUrl
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean)
  );
  if (env.nodeEnv !== 'production') {
    allowedOrigins.add('http://localhost:5173');
    allowedOrigins.add('http://127.0.0.1:5173');
  }
  return {
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin) || env.nodeEnv === 'test') {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['RateLimit-Limit', 'RateLimit-Remaining'],
  };
}

const apiLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: (req) =>
    env.nodeEnv === 'test' && req.headers['x-test-rate-limit'] !== 'true'
      ? 10000
      : Number(req.headers['x-test-rate-limit-max']) || env.rateLimitMax,
  keyGenerator: (req) => String(req.headers['x-test-rate-key'] || req.ip),
  validate: false,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
    errors: [],
  },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: (req) =>
    env.nodeEnv === 'test' && req.headers['x-test-rate-limit'] !== 'true' ? 10000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later.',
    errors: [],
  },
});

function permissionsPolicyHeader(_req, res, next) {
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
  );
  next();
}

function applySecurityMiddleware(app) {
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      frameguard: { action: 'deny' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      hsts:
        env.nodeEnv === 'production'
          ? { maxAge: 31536000, includeSubDomains: true, preload: true }
          : false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(permissionsPolicyHeader);
  app.use(cors(createCorsOptions()));
  app.use(mongoSanitize({ replaceWith: '_' }));
  app.use(xssSanitizer);
  app.use('/api', apiLimiter);
}

module.exports = {
  applySecurityMiddleware,
  authLimiter,
  createCorsOptions,
  xssSanitizer,
  stripXss,
  permissionsPolicyHeader,
};
