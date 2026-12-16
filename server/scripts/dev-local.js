const { MongoMemoryServer } = require('mongodb-memory-server');
const { env } = require('../src/config/env');
const { startServer } = require('../src/server');
const logger = require('../src/config/logger');

async function bootLocal() {
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  process.env.MONGO_URI = uri;
  env.mongoUri = uri;
  if (!env.jwtSecret) {
    process.env.JWT_SECRET = 'local-dev-jwt-secret-key-at-least-32-chars';
    env.jwtSecret = process.env.JWT_SECRET;
  }
  if (!env.jwtRefreshSecret) {
    process.env.JWT_REFRESH_SECRET = 'local-dev-refresh-secret-key-at-least-32';
    env.jwtRefreshSecret = process.env.JWT_REFRESH_SECRET;
  }
  logger.info(`Local MongoDB instance started at ${uri}`);
  await startServer();

  const cleanup = async () => {
    await mongod.stop();
    process.exit(0);
  };
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
}

bootLocal().catch((err) => {
  console.error('Failed to start local dev server:', err);
  process.exit(1);
});
