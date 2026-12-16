const logger = require('../config/logger');

function redactSensitiveText(input) {
  if (!input || typeof input !== 'string') return 'An unexpected error occurred';
  return input
    .replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, '[REDACTED_URI]')
    .replace(/[A-Za-z]:\\[^\s]+/g, '[INTERNAL_PATH]')
    .replace(/\/(home|usr|var|etc|app)\/[^\s]+/g, '[INTERNAL_PATH]');
}

const errorHandler = (err, req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let errors = Array.isArray(err.errors) ? err.errors : [];

  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier format for ${err.path}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'resource';
    message = `Duplicate value for ${field}`;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (err.name === 'MulterError') {
    statusCode = 400;
    message = err.message;
  }

  if (statusCode >= 500) {
    logger.error(message, {
      path: req.originalUrl,
      method: req.method,
      stack: err.stack,
    });
    // Never leak internal DB messages, file paths, or stack traces to callers
    message = 'Internal server error';
    errors = [];
  } else {
    message = redactSensitiveText(message);
  }

  res.status(statusCode).json({
    success: false,
    message,
    errors,
  });
};

module.exports = { errorHandler, redactSensitiveText };
