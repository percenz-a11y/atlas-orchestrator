import { describe, expect, it } from 'vitest';
import { currentMonthKey, isInMonth, isValidDateString, isValidMonthKey, shiftMonth } from './month';

describe('isInMonth', () => {
  it('includes the last day of the month', () => {
    expect(isInMonth('2024-01-31', '2024-01')).toBe(true);
  });

  it('excludes the first day of the next month', () => {
    expect(isInMonth('2024-02-01', '2024-01')).toBe(false);
  });

  it('excludes the last day of the previous month', () => {
    expect(isInMonth('2023-12-31', '2024-01')).toBe(false);
  });
});

describe('shiftMonth', () => {
  it('rolls over to the next year', () => {
    expect(shiftMonth('2024-12', 1)).toBe('2025-01');
  });

  it('rolls back to the previous year', () => {
    expect(shiftMonth('2024-01', -1)).toBe('2023-12');
  });

  it('shifts within the same year', () => {
    expect(shiftMonth('2024-06', 3)).toBe('2024-09');
  });

  it('is a no-op for delta 0', () => {
    expect(shiftMonth('2024-06', 0)).toBe('2024-06');
  });
});

describe('currentMonthKey', () => {
  it('formats a given date as YYYY-MM', () => {
    expect(currentMonthKey(new Date(2024, 0, 15))).toBe('2024-01');
  });

  it('pads single-digit months', () => {
    expect(currentMonthKey(new Date(2024, 8, 1))).toBe('2024-09');
  });
});

describe('isValidMonthKey', () => {
  it('accepts a well-formed month key', () => {
    expect(isValidMonthKey('2024-01')).toBe(true);
  });

  it('rejects month 00 and month 13', () => {
    expect(isValidMonthKey('2024-00')).toBe(false);
    expect(isValidMonthKey('2024-13')).toBe(false);
  });

  it('rejects malformed strings', () => {
    expect(isValidMonthKey('2024-1')).toBe(false);
    expect(isValidMonthKey('not-a-month')).toBe(false);
  });
});

describe('isValidDateString', () => {
  it('accepts a normal valid date', () => {
    expect(isValidDateString('2024-03-15')).toBe(true);
  });

  it('rejects an impossible calendar date', () => {
    expect(isValidDateString('2024-02-30')).toBe(false);
  });

  it('accepts Feb 29 on a leap year and rejects it on a non-leap year', () => {
    expect(isValidDateString('2024-02-29')).toBe(true);
    expect(isValidDateString('2023-02-29')).toBe(false);
  });

  it('rejects malformed strings', () => {
    expect(isValidDateString('2024/03/15')).toBe(false);
    expect(isValidDateString('not-a-date')).toBe(false);
    expect(isValidDateString('')).toBe(false);
  });

  it('accepts future dates (deliberate policy, not an oversight)', () => {
    const future = new Date();
    future.setFullYear(future.getFullYear() + 5);
    const iso = future.toISOString().slice(0, 10);
    expect(isValidDateString(iso)).toBe(true);
  });
});
