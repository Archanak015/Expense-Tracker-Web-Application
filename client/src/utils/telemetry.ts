const TELEMETRY_ENDPOINT = `${import.meta.env.VITE_API_URL || '/api'}/telemetry/frontend`;

interface TelemetryPayload {
  metricName?: string;
  page?: string;
  value?: number;
  isError?: boolean;
  errorType?: string;
  message?: string;
}

const sessionMetrics: Record<string, number> = {};

function sendTelemetry(payload: TelemetryPayload) {
  if (typeof window === 'undefined') return;
  if (
    import.meta.env.MODE === 'test' &&
    !(window as { __FINPULSE_TEST_BEACON__?: boolean }).__FINPULSE_TEST_BEACON__
  ) {
    return;
  }
  try {
    const body = JSON.stringify(payload);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon(TELEMETRY_ENDPOINT, blob);
    } else if (typeof fetch === 'function') {
      void fetch(TELEMETRY_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Non-blocking telemetry
  }
}

export function getOrCreateSessionId(): string {
  try {
    const existing = sessionStorage.getItem('finpulse_session_id');
    if (existing) return existing;
    const generated = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem('finpulse_session_id', generated);
    return generated;
  } catch {
    return 'sess_default';
  }
}

export function recordFrontendMetric(metricName: string, value: number, page?: string) {
  const activePage = page || (typeof window !== 'undefined' ? window.location.pathname : '/');
  sessionMetrics[metricName] = Number(value.toFixed(2));
  sendTelemetry({ metricName, value: Number(value.toFixed(2)), page: activePage });
}

export function recordFrontendError(errorType: string, message: string, page?: string) {
  const activePage = page || (typeof window !== 'undefined' ? window.location.pathname : '/');
  sendTelemetry({ isError: true, errorType, message, page: activePage });
}

export function measureComponentRender(componentName: string, startTimeMs: number) {
  const elapsed = Math.max(0, performance.now() - startTimeMs);
  recordFrontendMetric(`render_${componentName}`, elapsed);
}

export function initFrontendTelemetry(): () => void {
  if (typeof window === 'undefined') return () => {};

  getOrCreateSessionId();

  const navEntries =
    typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function'
      ? (performance.getEntriesByType('navigation') as PerformanceNavigationTiming[])
      : [];
  if (navEntries.length > 0) {
    const nav = navEntries[0];
    if (nav.loadEventEnd > 0) {
      recordFrontendMetric('page_load_ms', nav.loadEventEnd);
    }
  }

  const onError = (event: ErrorEvent) => {
    recordFrontendError('window_error', event.message || 'Unhandled error');
  };
  const onRejection = (event: PromiseRejectionEvent) => {
    recordFrontendError('unhandled_rejection', String(event.reason || 'Promise rejected'));
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}

export function getTelemetrySnapshot() {
  return { ...sessionMetrics };
}
