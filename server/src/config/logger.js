const fs = require('fs');
const path = require('path');
const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');
const { env } = require('./env');
const { getActiveTraceId } = require('./tracing');

const LOG_DIR = process.env.LOG_DIR || path.resolve(__dirname, '../../logs');

function formatMessage(level, message, meta = {}) {
  const traceId = getActiveTraceId();
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    service: 'expense-tracker-api',
    ...(traceId ? { traceId } : {}),
    message,
    ...meta,
  };
  if (env.nodeEnv === 'production') {
    return JSON.stringify(entry);
  }
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `[${entry.timestamp}] ${level.toUpperCase()}: ${message}${metaStr}`;
}

function buildJsonFormat() {
  return winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format((info) => {
      const traceId = getActiveTraceId();
      if (traceId && !info.traceId) {
        info.traceId = traceId;
      }
      info.service = 'expense-tracker-api';
      return info;
    })(),
    winston.format.json()
  );
}

function createWinstonLogger(options = {}) {
  const logDir = options.logDir || LOG_DIR;
  const enableFiles =
    options.enableFiles !== undefined ? options.enableFiles : env.nodeEnv !== 'test';

  const transports = [];

  if (!enableFiles) {
    transports.push(
      new winston.transports.Console({
        silent: env.nodeEnv === 'test' && !options.forceConsole,
        format: buildJsonFormat(),
      })
    );
  }

  if (enableFiles) {
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }

    transports.push(
      new DailyRotateFile({
        dirname: logDir,
        filename: 'application-%DATE%.log',
        datePattern: 'YYYY-MM-DD',
        maxSize: '20m',
        maxFiles: '14d',
        format: buildJsonFormat(),
      }),
      new DailyRotateFile({
        dirname: logDir,
        filename: 'error-%DATE%.log',
        datePattern: 'YYYY-MM-DD',
        level: 'error',
        maxSize: '20m',
        maxFiles: '30d',
        format: buildJsonFormat(),
      }),
      new DailyRotateFile({
        dirname: logDir,
        filename: 'audit-%DATE%.log',
        datePattern: 'YYYY-MM-DD',
        maxSize: '20m',
        maxFiles: '30d',
        format: winston.format.combine(
          winston.format((info) =>
            info.category === 'audit' || info.category === 'auth' ? info : false
          )(),
          buildJsonFormat()
        ),
      })
    );
  }

  return winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    transports,
  });
}

const winstonInstance = createWinstonLogger();

function emitConsoleAndWinston(level, consoleMethod, message, meta = {}) {
  winstonInstance.log(level, message, meta);
  if (env.nodeEnv !== 'test') {
    console[consoleMethod](formatMessage(level, message, meta));
  }
}

const logger = {
  formatMessage,
  createWinstonLogger,
  winston: winstonInstance,
  info: (message, meta = {}) => emitConsoleAndWinston('info', 'log', message, meta),
  warn: (message, meta = {}) => emitConsoleAndWinston('warn', 'warn', message, meta),
  error: (message, meta = {}) => emitConsoleAndWinston('error', 'error', message, meta),
  logRequest: (message, meta = {}) =>
    emitConsoleAndWinston('info', 'log', message, { category: 'request', ...meta }),
  logAuth: (message, meta = {}) =>
    emitConsoleAndWinston('info', 'log', message, { category: 'auth', ...meta }),
  logAudit: (message, meta = {}) => {
    const isWarn = meta.severity === 'high' || meta.severity === 'critical';
    emitConsoleAndWinston(isWarn ? 'warn' : 'info', isWarn ? 'warn' : 'log', message, {
      category: 'audit',
      ...meta,
    });
  },
  logDatabase: (message, meta = {}) =>
    emitConsoleAndWinston('info', 'log', message, { category: 'database', ...meta }),
  logPerformance: (message, meta = {}) =>
    emitConsoleAndWinston('warn', 'warn', message, { category: 'performance', ...meta }),
  stream: {
    write: (message) => {
      emitConsoleAndWinston('info', 'log', String(message).trim(), { category: 'request' });
    },
  },
};

module.exports = logger;
