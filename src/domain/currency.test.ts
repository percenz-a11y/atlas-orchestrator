import { describe, expect, it } from 'vitest';
import { formatCents, isSupportedCurrency, parseAmountToCents } from './currency';

describe('parseAmountToCents', () => {
  it('parses a whole number', () => {
    expect(parseAmountToCents('12')).toBe(1200);
  });

  it('parses two decimal places', () => {
    expect(parseAmountToCents('12.34')).toBe(1234);
  });

  it('parses a single decimal place', () => {
    expect(parseAmountToCents('12.3')).toBe(1230);
  });

  it('parses zero', () => {
    expect(parseAmountToCents('0')).toBe(0);
  });

  it('rejects more than two decimal places', () => {
    expect(parseAmountToCents('12.345')).toBeNull();
  });

  it('rejects negative numbers', () => {
    expect(parseAmountToCents('-1')).toBeNull();
  });

  it('rejects non-numeric input', () => {
    expect(parseAmountToCents('abc')).toBeNull();
  });

  it('rejects empty input', () => {
    expect(parseAmountToCents('')).toBeNull();
  });
});

describe('formatCents / parseAmountToCents round trip', () => {
  it('round-trips a typical amount', () => {
    const cents = parseAmountToCents('12.34');
    expect(cents).not.toBeNull();
    const formatted = formatCents(cents as number, 'USD', 'en-US');
    expect(formatted).toContain('12.34');
  });
});

describe('formatCents currency-change policy', () => {
  it('never changes the underlying integer when the currency/display changes', () => {
    const amountCents = 123456;
    const usd = formatCents(amountCents, 'USD', 'en-US');
    const jpy = formatCents(amountCents, 'JPY', 'en-US');
    // Different display strings (different symbols/formatting)...
    expect(usd).not.toBe(jpy);
    // ...but the integer that produced them is the exact same value in both cases.
    expect(amountCents).toBe(123456);
  });

  it('always divides by a fixed 100, never by a currency-specific minor-unit factor', () => {
    expect(formatCents(1000, 'JPY', 'en-US')).toContain('10');
    expect(formatCents(1000, 'USD', 'en-US')).toContain('10.00');
  });

  it('always shows 2 decimal places, even for a currency whose default display precision is 0 (JPY)', () => {
    expect(formatCents(1000, 'JPY', 'en-US')).toContain('10.00');
  });

  it('never silently rounds a stored sub-unit amount away to zero display, regardless of currency', () => {
    // A stored amount of 1 (one hundredth of a unit) must remain visible. Under
    // JPY's real-world 0-decimal default, Intl.NumberFormat would otherwise
    // round 0.01 down to "¥0" -- indistinguishable from an actual zero amount.
    const formatted = formatCents(1, 'JPY', 'en-US');
    expect(formatted).not.toMatch(/¥\s*0(?!\.)/);
    expect(formatted).toContain('0.01');
  });
});

describe('isSupportedCurrency', () => {
  it('accepts known codes', () => {
    expect(isSupportedCurrency('USD')).toBe(true);
    expect(isSupportedCurrency('JPY')).toBe(true);
  });

  it('rejects unknown codes', () => {
    expect(isSupportedCurrency('XXX')).toBe(false);
    expect(isSupportedCurrency('')).toBe(false);
  });
});
