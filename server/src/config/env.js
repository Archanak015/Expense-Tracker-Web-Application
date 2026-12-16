const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || '',
  mongoDbName: process.env.MONGO_DB_NAME || '',
  mongoMinPoolSize: Number(process.env.MONGO_MIN_POOL_SIZE) || 2,
  mongoMaxPoolSize: Number(process.env.MONGO_MAX_POOL_SIZE) || 10,
  mongoServerSelectionTimeoutMs: Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS) || 5000,
  mongoSocketTimeoutMs: Number(process.env.MONGO_SOCKET_TIMEOUT_MS) || 45000,
  mongoConnectTimeoutMs: Number(process.env.MONGO_CONNECT_TIMEOUT_MS) || 10000,
  mongoMaxRetries: Number(process.env.MONGO_MAX_RETRIES) || 3,
  mongoRetryDelayMs: Number(process.env.MONGO_RETRY_DELAY_MS) || 1500,
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'test' ? 'test-jwt-secret-key-32-chars-minimum' : ''),
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET ||
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'test' ? 'test-refresh-secret-key-32-chars-min' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  cookieSecure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  csrfEnabled: process.env.CSRF_ENABLED !== 'false',
  encryptionKey:
    process.env.ENCRYPTION_KEY ||
    (process.env.NODE_ENV === 'test' ? 'test-32-byte-encryption-key-hex1' : ''),
  lockoutMaxAttempts: Number(process.env.LOCKOUT_MAX_ATTEMPTS) || 5,
  lockoutDurationMs: Number(process.env.LOCKOUT_DURATION_MS) || 15 * 60 * 1000,
  passwordExpiresDays: Number(process.env.PASSWORD_EXPIRES_DAYS) || 90,
  requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION === 'true',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  fromEmail: process.env.FROM_EMAIL || 'noreply@expensetracker.dev',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX) || 200,
};

function validateEnv() {
  if (env.nodeEnv === 'test') return;
  const missing = [];
  if (!env.mongoUri) missing.push('MONGO_URI');
  if (!env.jwtSecret) missing.push('JWT_SECRET');
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

module.exports = { env, validateEnv };
