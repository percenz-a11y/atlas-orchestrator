export type CurrencyCode = string;

export interface Category {
  id: string;
  name: string;
  color: string;
  /** Integer cents. null/0 both mean "not tracked" — never flagged over-budget. */
  monthlyBudget: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  id: string;
  /**
   * Always a non-negative integer on a FIXED, currency-independent scale of
   * exactly 2 implied decimal places ("cents"), regardless of which currency
   * is configured. This scale never varies by currency, so changing the
   * configured currency can never reinterpret a stored value — see
   * domain/currency.ts.
   */
  amountCents: number;
  /** "YYYY-MM-DD" only — no time, no timezone. */
  date: string;
  /** Must reference an existing Category.id. */
  categoryId: string;
  /** '' if absent; max 200 chars. */
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  id: 'singleton';
  currencyCode: CurrencyCode;
  locale: string;
  schemaVersion: number;
  updatedAt: string;
}

export const SCHEMA_VERSION = 1;

export interface BackupFile {
  schemaVersion: number;
  exportedAt: string;
  settings: Omit<Settings, 'id'>;
  categories: Category[];
  expenses: Expense[];
}
