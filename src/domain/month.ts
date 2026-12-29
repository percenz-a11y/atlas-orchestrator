/** "YYYY-MM" */
export type MonthKey = string;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function currentMonthKey(now: Date = new Date()): MonthKey {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
}

/**
 * Whether an expense date falls within the given calendar month.
 * Dates are stored as plain "YYYY-MM-DD" strings with no time/timezone
 * component, so this is a trivial, timezone-proof prefix comparison.
 */
export function isInMonth(expenseDate: string, month: MonthKey): boolean {
  return expenseDate.startsWith(month);
}

export function shiftMonth(month: MonthKey, delta: number): MonthKey {
  const [yearStr, monthStr] = month.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1; // 0-based
  const total = year * 12 + monthIndex + delta;
  const newYear = Math.floor(total / 12);
  const newMonthIndex = ((total % 12) + 12) % 12;
  return `${newYear}-${pad2(newMonthIndex + 1)}`;
}

export function isValidMonthKey(s: string): boolean {
  if (!MONTH_RE.test(s)) return false;
  const month = Number(s.slice(5, 7));
  return month >= 1 && month <= 12;
}

/** Rejects malformed strings and impossible calendar dates (e.g. 2024-02-30). */
export function isValidDateString(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const [yearStr, monthStr, dayStr] = s.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (month < 1 || month > 12) return false;
  const daysInMonth = new Date(year, month, 0).getDate();
  if (day < 1 || day > daysInMonth) return false;
  return true;
}
