const express = require('express');
const { recordFrontendTelemetry } = require('../middleware/metricsMiddleware');
const logger = require('../config/logger');

const router = express.Router();

router.post('/frontend', (req, res) => {
  const { metricName, page, value, isError, errorType, message } = req.body || {};

  recordFrontendTelemetry({
    metricName: typeof metricName === 'string' ? metricName.slice(0, 64) : undefined,
    page: typeof page === 'string' ? page.slice(0, 80) : 'unknown',
    value: typeof value === 'number' ? value : 0,
    isError: Boolean(isError),
    errorType: typeof errorType === 'string' ? errorType.slice(0, 40) : 'runtime',
  });

  if (isError) {
    logger.error('Frontend telemetry error', {
      page,
      errorType,
      detail: typeof message === 'string' ? message.slice(0, 300) : 'Unknown client error',
      traceId: req.traceId,
    });
  } else if (
    typeof value === 'number' &&
    value > 2000 &&
    typeof logger.logPerformance === 'function'
  ) {
    logger.logPerformance(`Slow frontend metric: ${metricName}`, {
      page,
      durationMs: value,
      traceId: req.traceId,
    });
  }

  return res.status(202).json({ success: true });
});

module.exports = router;
