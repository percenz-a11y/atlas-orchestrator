import type { Category, Expense } from '../../types/models';
import type { SupportedCurrency } from '../../domain/currency';

const FORMULA_PREFIX_CHARS = new Set(['=', '+', '-', '@']);

/**
 * Formula-injection guard: a cell that would be interpreted by a spreadsheet
 * as a formula (because it starts with =, +, -, or @) gets a leading
 * apostrophe so it's always treated as literal text when opened in Excel or
 * Google Sheets. Applied to every text field (note, category name), not just
 * numeric ones, since an attacker-controlled note is the likely vector.
 *
 * Checked after trimming leading whitespace/control characters (space, tab,
 * CR, LF, etc.) — some import tools treat "  =1+1" the same as "=1+1" when
 * evaluating formulas, so the dangerous character can't be assumed to only
 * ever land at index 0 of the raw string.
 */
function guardFormulaInjection(value: string): string {
  const firstMeaningfulChar = value.trimStart()[0];
  if (firstMeaningfulChar !== undefined && FORMULA_PREFIX_CHARS.has(firstMeaningfulChar)) return `'${value}`;
  return value;
}

/** RFC 4180 quoting: quote if the field contains a comma, quote, or newline; double any embedded quotes. */
function csvEscapeField(raw: string): string {
  const guarded = guardFormulaInjection(raw);
  if (/[",\n\r]/.test(guarded)) {
    return `"${guarded.replace(/"/g, '""')}"`;
  }
  return guarded;
}

function toCsvRow(fields: string[]): string {
  return fields.map(csvEscapeField).join(',');
}

export function buildExpenseCsv(expenses: Expense[], categories: Category[], currencyCode: SupportedCurrency): string {
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));
  const header = toCsvRow(['date', 'category', `amount(${currencyCode})`, 'note']);
  const rows = expenses.map((expense) =>
    toCsvRow([
      expense.date,
      categoryNameById.get(expense.categoryId) ?? '',
      (expense.amountCents / 100).toFixed(2),
      expense.note,
    ]),
  );
  return [header, ...rows].join('\r\n');
}

const UTF8_BOM = String.fromCharCode(0xfeff);

/** Prefixes with a UTF-8 BOM so Excel detects the encoding correctly. */
export function withUtf8Bom(csv: string): string {
  return UTF8_BOM + csv;
}

export function downloadCsv(csv: string, filename: string): void {
  const blob = new Blob([withUtf8Bom(csv)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
