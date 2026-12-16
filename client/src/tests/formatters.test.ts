import { describe, expect, it, vi } from 'vitest';
import {
  exportRowsToCsv,
  formatCurrency,
  formatDate,
  formatMonthLabel,
  getCurrentMonthKey,
} from '../utils/formatters';

describe('formatter utilities', () => {
  it('formats currency values properly', () => {
    expect(formatCurrency(1250.5, 'USD')).toBe('$1,250.50');
    expect(formatCurrency(500, 'JPY')).toBe('¥500');
  });

  it('formats ISO date strings and handles invalid values gracefully', () => {
    expect(formatDate('2026-06-15T00:00:00.000Z')).toContain('2026');
    expect(formatDate('')).toBe('');
    expect(formatDate('not-a-date')).toBe('');
  });

  it('formats YYYY-MM month labels and returns current month key', () => {
    expect(formatMonthLabel('2026-04')).toContain('2026');
    expect(formatMonthLabel('invalid')).toBe('invalid');
    expect(getCurrentMonthKey()).toMatch(/^\d{4}-\d{2}$/);
  });

  it('exports CSV rows using a temporary anchor download', () => {
    const createObjectURL = vi.fn(() => 'blob:mock-url');
    const revokeObjectURL = vi.fn();
    globalThis.URL.createObjectURL = createObjectURL;
    globalThis.URL.revokeObjectURL = revokeObjectURL;

    const clickSpy = vi.fn();
    const createElSpy = vi.spyOn(document, 'createElement').mockReturnValue({
      setAttribute: vi.fn(),
      click: clickSpy,
    } as unknown as HTMLAnchorElement);
    vi.spyOn(document.body, 'appendChild').mockImplementation((n) => n);
    vi.spyOn(document.body, 'removeChild').mockImplementation((n) => n);

    exportRowsToCsv('report.csv', ['Title', 'Amount'], [['Coffee, Hot', 5]]);

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
    createElSpy.mockRestore();
  });
});
