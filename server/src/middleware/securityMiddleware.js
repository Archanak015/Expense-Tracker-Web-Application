const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const { env } = require('../config/env');

function stripXss(value) {
  if (typeof value === 'string') {
    return value
      .replace(/<\s*script[^>]*>.*?<\s*\/\s*script\s*>/gis, '')
      .replace(/on\w+\s*=\s*(['"]).*?\1/gi, '')
      .replace(/javascript:/gi, '');
  }
  if (Array.isArray(value)) {
    return value.map(stripXss);
  }
  if (value && typeof value === 'object') {
    const cleaned = {};
    for (const [k, v] of Object.entries(value)) {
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
  const allowedOrigins = env.clientUrl.split(',').map((o) => o.trim());
  return {
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin) || env.nodeEnv === 'test') {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  };
}

const apiLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.nodeEnv === 'test' ? 10000 : env.rateLimitMax,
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
  max: env.nodeEnv === 'test' ? 10000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later.',
    errors: [],
  },
});

function applySecurityMiddleware(app) {
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(cors(createCorsOptions()));
  app.use(mongoSanitize());
  app.use(xssSanitizer);
  app.use('/api', apiLimiter);
}

module.exports = {
  applySecurityMiddleware,
  authLimiter,
  xssSanitizer,
  stripXss,
};
