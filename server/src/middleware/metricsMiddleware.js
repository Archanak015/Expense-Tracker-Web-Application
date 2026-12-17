const client = require('prom-client');

const register = new client.Registry();
register.setDefaultLabels({ app: 'expense-tracker-api' });
client.collectDefaultMetrics({ register });

const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

const httpRequestDurationSeconds = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

const httpErrorsTotal = new client.Counter({
  name: 'http_errors_total',
  help: 'Total number of HTTP 4xx/5xx error responses',
  labelNames: ['method', 'route', 'status_class'],
  registers: [register],
});

const authEventsTotal = new client.Counter({
  name: 'auth_events_total',
  help: 'Authentication lifecycle events (login, register, refresh, logout, lockout)',
  labelNames: ['event', 'outcome'],
  registers: [register],
});

const dbQueriesTotal = new client.Counter({
  name: 'db_queries_total',
  help: 'Total MongoDB/Mongoose operations executed',
  labelNames: ['collection', 'operation', 'status'],
  registers: [register],
});

const dbQueryDurationSeconds = new client.Histogram({
  name: 'db_query_duration_seconds',
  help: 'Duration of database queries in seconds',
  labelNames: ['collection', 'operation'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.25, 0.5, 1, 2],
  registers: [register],
});

const dbSlowQueriesTotal = new client.Counter({
  name: 'db_slow_queries_total',
  help: 'Total database queries exceeding the slow query threshold',
  labelNames: ['collection', 'operation'],
  registers: [register],
});

const cacheOperationsTotal = new client.Counter({
  name: 'cache_operations_total',
  help: 'Application cache operations by result (hit, miss, set, invalidate)',
  labelNames: ['namespace', 'result'],
  registers: [register],
});

const activeUsersGauge = new client.Gauge({
  name: 'expense_tracker_active_users',
  help: 'Authenticated users active within the rolling 15-minute window',
  registers: [register],
});

const financialTransactionsTotal = new client.Counter({
  name: 'financial_transactions_total',
  help: 'Financial transactions recorded by type and category',
  labelNames: ['type', 'category'],
  registers: [register],
});

const clientWebVitalsMs = new client.Histogram({
  name: 'frontend_telemetry_duration_ms',
  help: 'Frontend Web Vitals, route navigation, component render, and API latency metrics in ms',
  labelNames: ['metric_name', 'page'],
  buckets: [5, 25, 50, 100, 250, 500, 1000, 2500, 5000],
  registers: [register],
});

const clientErrorsTotal = new client.Counter({
  name: 'frontend_errors_total',
  help: 'Frontend runtime errors captured by ErrorBoundary and global error listeners',
  labelNames: ['type', 'page'],
  registers: [register],
});

const activeUsersWindow = new Map();
const ACTIVE_WINDOW_MS = 15 * 60 * 1000;

function markUserActive(userId) {
  if (!userId) return;
  const now = Date.now();
  activeUsersWindow.set(String(userId), now);
  for (const [id, seenAt] of activeUsersWindow.entries()) {
    if (now - seenAt > ACTIVE_WINDOW_MS) {
      activeUsersWindow.delete(id);
    }
  }
  activeUsersGauge.set(activeUsersWindow.size);
}

function recordAuthMetric(event, outcome = 'success') {
  authEventsTotal.inc({ event, outcome });
}

function recordDbQuery(collection, operation, durationMs = 0, succeeded = true) {
  const safeCol = collection || 'unknown';
  const safeOp = operation || 'query';
  const safeDuration = Number.isFinite(durationMs) && durationMs >= 0 ? durationMs : 0;
  dbQueriesTotal.inc({
    collection: safeCol,
    operation: safeOp,
    status: succeeded ? 'ok' : 'error',
  });
  dbQueryDurationSeconds.observe({ collection: safeCol, operation: safeOp }, safeDuration / 1000);
  if (safeDuration >= 100) {
    dbSlowQueriesTotal.inc({ collection: safeCol, operation: safeOp });
  }
}

function recordCacheOperation(namespace, result) {
  cacheOperationsTotal.inc({ namespace: namespace || 'default', result });
}

function recordTransactionMetric(type, category = 'General') {
  financialTransactionsTotal.inc({ type, category });
}

function recordFrontendTelemetry({
  metricName,
  page = 'unknown',
  value = 0,
  isError = false,
  errorType = 'runtime',
}) {
  if (isError) {
    clientErrorsTotal.inc({ type: errorType, page });
    return;
  }
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0 && metricName) {
    clientWebVitalsMs.observe({ metric_name: metricName, page }, value);
  }
}

const metricsMiddleware = (req, res, next) => {
  if (req.path === '/metrics') return next();
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationNs = Number(process.hrtime.bigint() - start);
    const durationSec = durationNs / 1e9;
    const route = req.route ? `${req.baseUrl}${req.route.path}` : req.path;
    const statusStr = String(res.statusCode);
    const labels = {
      method: req.method,
      route,
      status_code: statusStr,
    };
    httpRequestsTotal.inc(labels);
    httpRequestDurationSeconds.observe(labels, durationSec);

    if (res.statusCode >= 400) {
      httpErrorsTotal.inc({
        method: req.method,
        route,
        status_class: res.statusCode >= 500 ? '5xx' : '4xx',
      });
    }
  });

  return next();
};

const metricsEndpoint = async (_req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
};

module.exports = {
  register,
  metricsMiddleware,
  metricsEndpoint,
  markUserActive,
  recordAuthMetric,
  recordDbQuery,
  recordCacheOperation,
  recordTransactionMetric,
  recordFrontendTelemetry,
};
