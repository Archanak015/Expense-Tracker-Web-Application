const morgan = require('morgan');
const { env } = require('../config/env');
const logger = require('../config/logger');

const requestLogger =
  env.nodeEnv === 'test'
    ? (_req, _res, next) => next()
    : morgan('combined', { stream: logger.stream });

module.exports = { requestLogger };
