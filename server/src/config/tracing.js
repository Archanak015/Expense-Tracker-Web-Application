const { trace, SpanStatusCode } = require('@opentelemetry/api');
const { NodeTracerProvider } = require('@opentelemetry/sdk-trace-node');
const {
  BatchSpanProcessor,
  InMemorySpanExporter,
  SimpleSpanProcessor,
} = require('@opentelemetry/sdk-trace-base');
const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-http');
const { Resource } = require('@opentelemetry/resources');
const {
  SEMRESATTRS_SERVICE_NAME,
  SEMRESATTRS_DEPLOYMENT_ENVIRONMENT,
} = require('@opentelemetry/semantic-conventions');

const SERVICE_NAME = 'expense-tracker-api';
let provider = null;
let memoryExporter = null;

function initTracing() {
  if (provider) return provider;

  const nodeEnv = process.env.NODE_ENV || 'development';
  provider = new NodeTracerProvider({
    resource: new Resource({
      [SEMRESATTRS_SERVICE_NAME]: SERVICE_NAME,
      [SEMRESATTRS_DEPLOYMENT_ENVIRONMENT]: nodeEnv,
    }),
  });

  if (nodeEnv === 'test') {
    memoryExporter = new InMemorySpanExporter();
    provider.addSpanProcessor(new SimpleSpanProcessor(memoryExporter));
  } else {
    const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://jaeger:4318/v1/traces';
    const exporter = new OTLPTraceExporter({ url: endpoint });
    provider.addSpanProcessor(new BatchSpanProcessor(exporter));
  }

  provider.register();
  return provider;
}

initTracing();

const tracer = trace.getTracer(SERVICE_NAME, '1.0.0');

function getActiveTraceId() {
  const span = trace.getActiveSpan();
  return span ? span.spanContext().traceId : null;
}

function getRecordedTestSpans() {
  return memoryExporter ? memoryExporter.getFinishedSpans() : [];
}

async function withSpan(name, attributes, fn) {
  return tracer.startActiveSpan(name, { attributes }, async (span) => {
    try {
      const result = await fn(span);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error) {
      span.recordException(error);
      span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
      throw error;
    } finally {
      span.end();
    }
  });
}

function tracingMiddleware(req, res, next) {
  if (req.path === '/metrics') return next();

  const spanName = `${req.method} ${req.path}`;
  return tracer.startActiveSpan(
    spanName,
    {
      attributes: {
        'http.method': req.method,
        'http.target': req.originalUrl || req.path,
        'net.peer.ip': req.ip || '',
      },
    },
    (span) => {
      const traceId = span.spanContext().traceId;
      req.traceId = traceId;
      res.setHeader('X-Trace-Id', traceId);

      res.on('finish', () => {
        span.setAttribute('http.status_code', res.statusCode);
        if (res.statusCode >= 500) {
          span.setStatus({ code: SpanStatusCode.ERROR, message: `HTTP ${res.statusCode}` });
        } else {
          span.setStatus({ code: SpanStatusCode.OK });
        }
        span.end();
      });

      return next();
    }
  );
}

async function shutdownTracing() {
  if (provider) {
    await provider.shutdown();
  }
}

module.exports = {
  initTracing,
  tracer,
  withSpan,
  getActiveTraceId,
  getRecordedTestSpans,
  tracingMiddleware,
  shutdownTracing,
};
