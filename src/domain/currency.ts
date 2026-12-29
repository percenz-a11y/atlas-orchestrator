/**
 * Fixed allow-list of supported ISO 4217 currency codes. Kept deliberately
 * small and explicit rather than accepting arbitrary strings, so import
 * validation (domain/validation.ts) can reject unsupported codes outright.
 */
export const SUPPORTED_CURRENCIES = [
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'AUD',
  'CAD',
  'CHF',
  'CNY',
  'INR',
  'THB',
] as const;

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export function isSupportedCurrency(code: string): code is SupportedCurrency {
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(code);
}

/**
 * Formats a fixed-scale cents integer for display under the given currency's
 * symbol/formatting. Deliberate simplification: amounts are ALWAYS divided by
 * 100 here, never by a currency's true ISO 4217 minor-unit factor (e.g. JPY's
 * real-world 0 decimal places is NOT modeled). This is what makes it
 * structurally impossible for changing the configured currency to reinterpret
 * a stored value — the storage scale never depended on currency in the first
 * place. See domain/validation.ts and storage/ for the write path.
 *
 * minimumFractionDigits/maximumFractionDigits are pinned to 2 (overriding
 * Intl.NumberFormat's currency-specific default, e.g. 0 for JPY) so display
 * is consistent with that fixed 2-decimal storage scale for every supported
 * currency: a stored amount of 1 (one hundredth of a unit) always renders as
 * a nonzero value, never silently rounds away to e.g. "¥0".
 */
export function formatCents(amountCents: number, currencyCode: SupportedCurrency, locale: string): string {
  const major = amountCents / 100;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currencyCode,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(major);
}

/**
 * Parses a user-typed major-unit amount string (e.g. "12.34") into a fixed
 * 2-decimal cents integer (1234). Returns null for anything that isn't a
 * non-negative number with at most 2 decimal places.
 */
export function parseAmountToCents(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const [wholeStr, fracStr = ''] = trimmed.split('.');
  const whole = Number(wholeStr);
  const frac = Number(fracStr.padEnd(2, '0'));
  if (!Number.isFinite(whole) || !Number.isFinite(frac)) return null;
  return whole * 100 + frac;
}
