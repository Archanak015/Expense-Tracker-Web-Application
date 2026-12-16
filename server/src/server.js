const mongoose = require('mongoose');
const app = require('./app');
const connectDB = require('./config/db');
const { env, validateEnv } = require('./config/env');
const logger = require('./config/logger');

let server;

async function startServer() {
  try {
    validateEnv();
    await connectDB(env.mongoUri);
    server = app.listen(env.port, () => {
      logger.info(`Expense Tracker API listening on port ${env.port} (${env.nodeEnv})`);
    });
  } catch (err) {
    logger.error('Failed to start server', { error: err.message });
    process.exit(1);
  }
}

async function shutdown(signal) {
  logger.info(`Received ${signal}. Gracefully shutting down...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.close();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

if (require.main === module) {
  startServer();
}

module.exports = { startServer, shutdown };
