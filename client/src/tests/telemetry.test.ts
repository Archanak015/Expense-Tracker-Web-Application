import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getOrCreateSessionId,
  getTelemetrySnapshot,
  initFrontendTelemetry,
  measureComponentRender,
  recordFrontendError,
  recordFrontendMetric,
} from '../utils/telemetry';

describe('Frontend Telemetry & Performance Monitoring', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('creates and reuses session id and records performance & error metrics', () => {
    const sid1 = getOrCreateSessionId();
    const sid2 = getOrCreateSessionId();
    expect(sid1).toBe(sid2);
    expect(sid1.startsWith('sess_')).toBe(true);

    recordFrontendMetric('api_latency_ms', 42.5, '/dashboard');
    measureComponentRender('DashboardPage', performance.now() - 10);
    recordFrontendError('runtime', 'Sample failure', '/expenses');

    const snap = getTelemetrySnapshot();
    expect(snap.api_latency_ms).toBe(42.5);
    expect(snap.render_DashboardPage).toBeGreaterThanOrEqual(0);

    (window as { __FINPULSE_TEST_BEACON__?: boolean }).__FINPULSE_TEST_BEACON__ = true;
    const beaconMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'sendBeacon', { value: beaconMock, configurable: true });
    recordFrontendMetric('beacon_test', 15, '/goals');
    expect(beaconMock).toHaveBeenCalled();

    Object.defineProperty(navigator, 'sendBeacon', { value: undefined, configurable: true });
    const fetchSpy = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetchSpy);
    recordFrontendMetric('fetch_test', 20, '/goals');
    expect(fetchSpy).toHaveBeenCalled();

    vi.spyOn(JSON, 'stringify').mockImplementationOnce(() => {
      throw new Error('json fail');
    });
    recordFrontendMetric('err_test', 10);

    vi.spyOn(Storage.prototype, 'getItem').mockImplementationOnce(() => {
      throw new Error('storage disabled');
    });
    expect(getOrCreateSessionId()).toBe('sess_default');
    delete (window as { __FINPULSE_TEST_BEACON__?: boolean }).__FINPULSE_TEST_BEACON__;
  });

  it('registers, dispatches, and cleans up global error & performance listeners', () => {
    vi.spyOn(performance, 'getEntriesByType').mockReturnValueOnce([
      { loadEventEnd: 128 } as PerformanceNavigationTiming,
    ]);
    const addSpy = vi.spyOn(window, 'addEventListener');
    const remSpy = vi.spyOn(window, 'removeEventListener');

    const cleanup = initFrontendTelemetry();
    expect(addSpy).toHaveBeenCalledWith('error', expect.any(Function));
    expect(addSpy).toHaveBeenCalledWith('unhandledrejection', expect.any(Function));

    window.dispatchEvent(new ErrorEvent('error', { message: 'Boom' }));
    window.dispatchEvent(new Event('unhandledrejection'));
    cleanup();
    expect(remSpy).toHaveBeenCalledWith('error', expect.any(Function));
  });
});
