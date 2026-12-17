const mongoose = require('mongoose');
const logger = require('./logger');
const { env } = require('./env');
const { recordDbQuery } = require('../middleware/metricsMiddleware');

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersRegistered = false;
let queryPluginRegistered = false;

function registerQueryObservability() {
  if (queryPluginRegistered) return;
  queryPluginRegistered = true;

  const queryOps = [
    'find',
    'findOne',
    'countDocuments',
    'updateOne',
    'updateMany',
    'deleteOne',
    'deleteMany',
  ];
  mongoose.plugin((schema) => {
    schema.pre(queryOps, function markQueryStart() {
      this._otelStartNs = process.hrtime.bigint();
    });
    schema.post(queryOps, function recordQueryEnd() {
      if (!this._otelStartNs) return;
      const durationMs = Number(process.hrtime.bigint() - this._otelStartNs) / 1e6;
      const col = this.model?.collection?.name || 'unknown';
      const op = this.op || 'query';
      recordDbQuery(col, op, durationMs, true);
      if (durationMs >= 100 && typeof logger.logPerformance === 'function') {
        logger.logPerformance(`Slow MongoDB ${op} on ${col}`, {
          collection: col,
          operation: op,
          durationMs: Number(durationMs.toFixed(2)),
        });
      }
    });
  });
}

registerQueryObservability();

/**
 * Build Mongoose / MongoDB Atlas connection options from environment configuration.
 */
function buildConnectionOptions(overrides = {}) {
  const options = {
    maxPoolSize: env.mongoMaxPoolSize,
    minPoolSize: env.mongoMinPoolSize,
    serverSelectionTimeoutMS: env.mongoServerSelectionTimeoutMs,
    socketTimeoutMS: env.mongoSocketTimeoutMs,
    connectTimeoutMS: env.mongoConnectTimeoutMs,
    retryWrites: true,
    retryReads: true,
    w: 'majority',
    ...overrides,
  };

  if (env.mongoDbName && !options.dbName) {
    options.dbName = env.mongoDbName;
  }

  return options;
}

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    logger.info(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  });

  mongoose.connection.on('reconnected', () => {
    logger.warn('MongoDB connection re-established after failover');
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected');
  });

  mongoose.connection.on('error', (err) => {
    logger.error('MongoDB connection error', { error: err.message });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Connect to MongoDB Atlas / MongoDB with exponential backoff retry for failover resilience.
 */
async function connectDB(uri, overrides = {}) {
  if (!uri) {
    throw new Error('MONGO_URI is not configured');
  }

  mongoose.set('strictQuery', true);
  registerConnectionListeners();

  const maxRetries = Math.max(1, overrides.maxRetries || env.mongoMaxRetries);
  const retryDelayMs = Math.max(50, overrides.retryDelayMs ?? env.mongoRetryDelayMs);
  const options = buildConnectionOptions(overrides);
  delete options.maxRetries;
  delete options.retryDelayMs;

  let lastError;
  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      const conn = await mongoose.connect(uri, options);
      return conn;
    } catch (err) {
      lastError = err;
      logger.warn(`MongoDB connection attempt ${attempt}/${maxRetries} failed`, {
        error: err.message,
      });
      if (attempt < maxRetries) {
        await sleep(retryDelayMs * attempt);
      }
    }
  }

  throw lastError;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
}

function getDatabaseStats() {
  return {
    state: READY_STATE_LABELS[mongoose.connection.readyState] || 'unknown',
    readyState: mongoose.connection.readyState,
    host: mongoose.connection.host || null,
    dbName: mongoose.connection.name || env.mongoDbName || null,
    pool: {
      minPoolSize: env.mongoMinPoolSize,
      maxPoolSize: env.mongoMaxPoolSize,
      serverSelectionTimeoutMS: env.mongoServerSelectionTimeoutMs,
      socketTimeoutMS: env.mongoSocketTimeoutMs,
      connectTimeoutMS: env.mongoConnectTimeoutMs,
    },
  };
}

function isUnsupportedTransactionError(err) {
  const msg = (err && err.message) || '';
  return (
    err?.code === 20 ||
    err?.codeName === 'IllegalOperation' ||
    msg.includes('Transaction numbers are only allowed on a replica set member') ||
    msg.includes('does not support transactions')
  );
}

/**
 * Execute an operation inside a MongoDB ACID transaction when supported (Atlas / Replica Set).
 * Automatically aborts on error, and cleanly executes without a session on standalone dev nodes.
 */
async function runInTransaction(work) {
  let session = null;
  let result;

  try {
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return { result, usedTransaction: true };
  } catch (err) {
    if (isUnsupportedTransactionError(err)) {
      if (session) {
        await session.endSession().catch(() => {});
        session = null;
      }
      result = await work(null);
      return { result, usedTransaction: false };
    }
    throw err;
  } finally {
    if (session) {
      await session.endSession().catch(() => {});
    }
  }
}

module.exports = connectDB;
module.exports.connectDB = connectDB;
module.exports.disconnectDB = disconnectDB;
module.exports.buildConnectionOptions = buildConnectionOptions;
module.exports.getDatabaseStats = getDatabaseStats;
module.exports.runInTransaction = runInTransaction;
