const { env } = require('./env');

const formatMessage = (level, message, meta = {}) => {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...meta,
  };
  if (env.nodeEnv === 'production') {
    return JSON.stringify(entry);
  }
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `[${entry.timestamp}] ${level.toUpperCase()}: ${message}${metaStr}`;
};

const logger = {
  info: (message, meta) => {
    if (env.nodeEnv !== 'test') {
      console.log(formatMessage('info', message, meta));
    }
  },
  warn: (message, meta) => {
    if (env.nodeEnv !== 'test') {
      console.warn(formatMessage('warn', message, meta));
    }
  },
  error: (message, meta) => {
    if (env.nodeEnv !== 'test') {
      console.error(formatMessage('error', message, meta));
    }
  },
  stream: {
    write: (message) => {
      if (env.nodeEnv !== 'test') {
        console.log(formatMessage('http', message.trim()));
      }
    },
  },
};

module.exports = logger;
