const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const app = require('../../app');
const logger = require('../../config/logger');
const { withSpan, getRecordedTestSpans, shutdownTracing } = require('../../config/tracing');
const {
  markUserActive,
  recordAuthMetric,
  recordDbQuery,
  recordCacheOperation,
  recordTransactionMetric,
  recordFrontendTelemetry,
} = require('../../middleware/metricsMiddleware');

describe('Observability: Health, Metrics, Tracing, Winston Logging & Frontend Telemetry', () => {
  it('serves /health, /ready, /live, /api/ready, /api/live with system, disk, redis, cpu & memory details', async () => {
    const healthRes = await request(app).get('/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data.status).toBe('healthy');
    expect(healthRes.body.data.memory.rssMb).toBeGreaterThan(0);
    expect(healthRes.body.data.cpu.cores).toBeGreaterThan(0);
    expect(healthRes.body.data.redis.status).toBe('not_configured');
    expect(healthRes.body.data.disk).toBeDefined();

    process.env.REDIS_URL = 'redis://127.0.0.1:6399';
    const redisDownRes = await request(app).get('/health');
    expect(redisDownRes.body.data.redis.status).toBe('disconnected');

    process.env.REDIS_URL = 'not-a-valid-url';
    const redisInvalidRes = await request(app).get('/health');
    expect(redisInvalidRes.body.data.redis.status).toBe('invalid_url');
    delete process.env.REDIS_URL;

    const readyRes = await request(app).get('/ready');
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.status).toBe('ready');

    const liveRes = await request(app).get('/live');
    expect(liveRes.status).toBe(200);
    expect(liveRes.body.status).toBe('alive');

    await request(app).get('/api/ready').expect(200);
    await request(app).get('/api/live').expect(200);
  });

  it('exposes custom Prometheus metrics and accepts frontend telemetry beacons', async () => {
    markUserActive(null);
    markUserActive('user-obs-1');
    recordAuthMetric('AUTH_LOGIN_SUCCESS', 'success');
    recordAuthMetric('AUTH_OTHER');
    recordDbQuery();
    recordDbQuery('expenses', 'find', 150, true);
    recordDbQuery('expenses', 'find', 12, false);
    recordCacheOperation();
    recordCacheOperation('analytics', 'hit');
    recordTransactionMetric('income');
    recordTransactionMetric('expense', 'Food');
    recordFrontendTelemetry({});
    recordFrontendTelemetry({ metricName: 'page_load_ms', value: -1 });
    recordFrontendTelemetry({ metricName: 'page_load_ms', page: '/dashboard', value: 420 });
    recordFrontendTelemetry({ isError: true });

    await request(app).post('/api/telemetry/frontend').send().expect(202);
    await request(app).post('/api/telemetry/frontend').send({ isError: true }).expect(202);

    const telOk = await request(app)
      .post('/api/telemetry/frontend')
      .send({ metricName: 'api_latency_ms', page: '/analytics', value: 2500 });
    expect(telOk.status).toBe(202);

    const telErr = await request(app).post('/api/telemetry/frontend').send({
      isError: true,
      errorType: 'react_error_boundary',
      page: '/goals',
      message: 'Render bug',
    });
    expect(telErr.status).toBe(202);

    const metricsRes = await request(app).get('/metrics');
    expect(metricsRes.status).toBe(200);
    expect(metricsRes.text).toContain('http_requests_total');
    expect(metricsRes.text).toContain('auth_events_total');
    expect(metricsRes.text).toContain('db_slow_queries_total');
    expect(metricsRes.text).toContain('cache_operations_total');
    expect(metricsRes.text).toContain('expense_tracker_active_users');
    expect(metricsRes.text).toContain('financial_transactions_total');
    expect(metricsRes.text).toContain('frontend_telemetry_duration_ms');
    expect(metricsRes.text).toContain('frontend_errors_total');
  });

  it('propagates OpenTelemetry X-Trace-Id header, records HTTP & custom spans cleanly', async () => {
    const res = await request(app).get('/live');
    expect(res.headers['x-trace-id']).toBeDefined();
    expect(res.headers['x-trace-id']).toMatch(/^[a-f0-9]{32}$/);

    const result = await withSpan('custom.op', { op: 'unit' }, async () => 'ok');
    expect(result).toBe('ok');

    await expect(
      withSpan('custom.err', {}, async () => {
        throw new Error('span failure');
      })
    ).rejects.toThrow('span failure');

    expect(getRecordedTestSpans().length).toBeGreaterThan(0);
  });

  it('writes structured JSON daily-rotating logs and exercises Winston logger helpers', async () => {
    const tmpLogs = fs.mkdtempSync(path.join(os.tmpdir(), 'finpulse-logs-'));
    const fileLogger = logger.createWinstonLogger({
      enableFiles: true,
      logDir: tmpLogs,
      forceConsole: true,
    });
    fileLogger.info('test file log', { category: 'audit', sample: true });
    fileLogger.error('test error log', { errCode: 500 });

    logger.logRequest('GET /api/health');
    logger.logAuth('Login event');
    logger.logAudit('Low audit');
    logger.logAudit('High risk audit', { severity: 'high' });
    logger.logAudit('Critical audit', { severity: 'critical' });
    logger.logDatabase('Query trace');
    logger.logPerformance('Slow query warning');
    logger.stream.write('127.0.0.1 - GET /live HTTP/1.1 200');

    await new Promise((r) => setTimeout(r, 150));
    expect(fs.readdirSync(tmpLogs).length).toBeGreaterThanOrEqual(2);
    fileLogger.close();
    await new Promise((r) => setTimeout(r, 100));
    fs.rmSync(tmpLogs, { recursive: true, force: true });
  });

  afterAll(async () => {
    await shutdownTracing();
  });
});
