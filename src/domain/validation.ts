import type { BackupFile, Category, Expense } from '../types/models';
import { SCHEMA_VERSION } from '../types/models';
import { isSupportedCurrency } from './currency';
import { isValidDateString } from './month';

export interface ValidationError {
  path: string;
  message: string;
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: ValidationError[] };

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5MB
export const MAX_NOTE_LENGTH = 200;
export const MAX_CATEGORY_NAME_LENGTH = 60;
export const MAX_ID_LENGTH = 100;
export const MAX_TIMESTAMP_LENGTH = 50;

/**
 * Ceiling for any single monetary value (an expense amount or a category
 * budget), in cents: $1,000,000,000.00. Individually-safe-integer amounts can
 * still silently lose precision once summed (domain/budget.ts adds many of
 * these together) -- two values near Number.MAX_SAFE_INTEGER (~9.007e15) are
 * enough to overflow on their own. This bound, combined with
 * MAX_IMPORT_FILE_BYTES capping how many records a single import can ever
 * contain (on the order of tens of thousands at most), keeps every
 * structurally-reachable aggregate sum far inside Number.MAX_SAFE_INTEGER
 * while still being far larger than any real personal (or small business)
 * expense or budget.
 */
export const MAX_AMOUNT_CENTS = 100_000_000_000; // $1,000,000,000.00

/** Whether Date.parse can make sense of this string at all (used for imported createdAt/updatedAt). */
function isValidTimestamp(s: string): boolean {
  return s.length <= MAX_TIMESTAMP_LENGTH && !Number.isNaN(Date.parse(s));
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** For monetary fields (expense amounts, category budgets): bounded well below Number.MAX_SAFE_INTEGER so aggregation can't silently overflow. */
function isValidAmountCents(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= MAX_AMOUNT_CENTS;
}

/** Whether Intl.NumberFormat can actually use this locale without throwing a RangeError. */
function isValidLocale(locale: string): boolean {
  try {
    new Intl.NumberFormat(locale);
    return true;
  } catch {
    return false;
  }
}

// Control character code points to strip from free text, keeping tab (9),
// newline (10) and carriage return (13). Built from numeric code points
// rather than a regex escape literal to avoid any ambiguity about raw bytes
// ending up in this source file.
const STRIPPED_CONTROL_CODES: ReadonlySet<number> = new Set([
  ...Array.from({ length: 9 }, (_, i) => i), // 0..8
  11,
  12,
  ...Array.from({ length: 18 }, (_, i) => i + 14), // 14..31
  127,
]);

/** Strips control characters (keeping tab/newline/CR) from free-text input. */
function stripControlChars(s: string): string {
  let result = '';
  for (const ch of s) {
    const code = ch.codePointAt(0);
    if (code !== undefined && !STRIPPED_CONTROL_CODES.has(code)) result += ch;
  }
  return result;
}

export type ExpenseInput = Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>;
export type CategoryInput = Pick<Category, 'name' | 'color' | 'monthlyBudget'>;

export function validateExpenseInput(input: unknown): ValidationResult<ExpenseInput> {
  const errors: ValidationError[] = [];

  if (!isPlainObject(input)) {
    return { ok: false, errors: [{ path: '', message: 'Expense must be an object.' }] };
  }

  const amountCents = input.amountCents;
  if (!isValidAmountCents(amountCents)) {
    errors.push({
      path: 'amountCents',
      message: `Amount must be a non-negative integer number of cents, at most ${MAX_AMOUNT_CENTS}.`,
    });
  }

  const date = input.date;
  if (typeof date !== 'string' || !isValidDateString(date)) {
    errors.push({ path: 'date', message: 'Date must be a valid YYYY-MM-DD calendar date.' });
  }

  const categoryId = input.categoryId;
  if (typeof categoryId !== 'string' || categoryId.length === 0) {
    errors.push({ path: 'categoryId', message: 'A category is required.' });
  }

  let note = input.note;
  if (note === undefined || note === null) {
    note = '';
  }
  if (typeof note !== 'string') {
    errors.push({ path: 'note', message: 'Note must be a string.' });
  } else if (note.length > MAX_NOTE_LENGTH) {
    errors.push({ path: 'note', message: `Note must be at most ${MAX_NOTE_LENGTH} characters.` });
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      amountCents: amountCents as number,
      date: date as string,
      categoryId: categoryId as string,
      note: stripControlChars(note as string),
    },
  };
}

export function validateCategoryInput(input: unknown): ValidationResult<CategoryInput> {
  const errors: ValidationError[] = [];

  if (!isPlainObject(input)) {
    return { ok: false, errors: [{ path: '', message: 'Category must be an object.' }] };
  }

  const rawName = input.name;
  const name = typeof rawName === 'string' ? rawName.trim() : '';
  if (typeof rawName !== 'string' || name.length === 0) {
    errors.push({ path: 'name', message: 'Name is required.' });
  } else if (name.length > MAX_CATEGORY_NAME_LENGTH) {
    errors.push({ path: 'name', message: `Name must be at most ${MAX_CATEGORY_NAME_LENGTH} characters.` });
  }

  const color = input.color;
  if (typeof color !== 'string' || !HEX_COLOR_RE.test(color)) {
    errors.push({ path: 'color', message: 'Color must be a 6-digit hex code, e.g. #3366cc.' });
  }

  const monthlyBudget = input.monthlyBudget;
  if (monthlyBudget !== null && !isValidAmountCents(monthlyBudget)) {
    errors.push({
      path: 'monthlyBudget',
      message: `Monthly budget must be null or a non-negative integer number of cents, at most ${MAX_AMOUNT_CENTS}.`,
    });
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      name,
      color: color as string,
      monthlyBudget: monthlyBudget as number | null,
    },
  };
}

/**
 * Full-payload validation for a restore. Collects ALL errors (does not fail
 * fast) so the user sees a complete picture, and never touches storage/ —
 * callers (features/backup/importJson.ts) only proceed to storage/restoreAll.ts
 * once this returns ok:true, so a failed restore structurally cannot have
 * written anything.
 */
export function validateBackupFile(raw: unknown): ValidationResult<BackupFile> {
  const errors: ValidationError[] = [];

  if (!isPlainObject(raw)) {
    return { ok: false, errors: [{ path: '', message: 'Backup file must be a JSON object.' }] };
  }

  if (raw.schemaVersion !== SCHEMA_VERSION) {
    errors.push({
      path: 'schemaVersion',
      message: `Unsupported backup schema version "${String(raw.schemaVersion)}". Expected ${SCHEMA_VERSION}.`,
    });
  }

  if (typeof raw.exportedAt !== 'string' || raw.exportedAt.length === 0) {
    errors.push({ path: 'exportedAt', message: 'exportedAt must be a non-empty string.' });
  }

  const settingsRaw = raw.settings;
  if (!isPlainObject(settingsRaw)) {
    errors.push({ path: 'settings', message: 'settings must be an object.' });
  } else {
    if (typeof settingsRaw.currencyCode !== 'string' || !isSupportedCurrency(settingsRaw.currencyCode)) {
      errors.push({ path: 'settings.currencyCode', message: 'settings.currencyCode is not a supported currency.' });
    }
    if (typeof settingsRaw.locale !== 'string' || settingsRaw.locale.length === 0 || !isValidLocale(settingsRaw.locale)) {
      errors.push({ path: 'settings.locale', message: 'settings.locale must be a valid BCP 47 locale string.' });
    }
    if (typeof settingsRaw.updatedAt !== 'string' || !isValidTimestamp(settingsRaw.updatedAt)) {
      errors.push({ path: 'settings.updatedAt', message: 'settings.updatedAt must be a valid timestamp string.' });
    }
  }

  const categoriesRaw = raw.categories;
  const validCategories: Category[] = [];
  const categoryIds = new Set<string>();
  if (!Array.isArray(categoriesRaw)) {
    errors.push({ path: 'categories', message: 'categories must be an array.' });
  } else {
    categoriesRaw.forEach((entry, index) => {
      if (!isPlainObject(entry) || typeof entry.id !== 'string' || entry.id.length === 0) {
        errors.push({ path: `categories[${index}].id`, message: 'Category id must be a non-empty string.' });
        return;
      }
      if (entry.id.length > MAX_ID_LENGTH) {
        errors.push({ path: `categories[${index}].id`, message: `Category id must be at most ${MAX_ID_LENGTH} characters.` });
        return;
      }
      if (categoryIds.has(entry.id)) {
        errors.push({ path: `categories[${index}].id`, message: `Duplicate category id "${entry.id}".` });
        return;
      }
      const result = validateCategoryInput(entry);
      if (!result.ok) {
        result.errors.forEach((e) =>
          errors.push({ path: `categories[${index}].${e.path}`, message: e.message }),
        );
        return;
      }
      if (entry.createdAt !== undefined && (typeof entry.createdAt !== 'string' || !isValidTimestamp(entry.createdAt))) {
        errors.push({ path: `categories[${index}].createdAt`, message: 'createdAt must be a valid timestamp string.' });
        return;
      }
      if (entry.updatedAt !== undefined && (typeof entry.updatedAt !== 'string' || !isValidTimestamp(entry.updatedAt))) {
        errors.push({ path: `categories[${index}].updatedAt`, message: 'updatedAt must be a valid timestamp string.' });
        return;
      }
      categoryIds.add(entry.id);
      const createdAt = typeof entry.createdAt === 'string' ? entry.createdAt : new Date().toISOString();
      const updatedAt = typeof entry.updatedAt === 'string' ? entry.updatedAt : new Date().toISOString();
      validCategories.push({ id: entry.id, ...result.value, createdAt, updatedAt });
    });
  }

  const expensesRaw = raw.expenses;
  const validExpenses: Expense[] = [];
  const expenseIds = new Set<string>();
  if (!Array.isArray(expensesRaw)) {
    errors.push({ path: 'expenses', message: 'expenses must be an array.' });
  } else {
    expensesRaw.forEach((entry, index) => {
      if (!isPlainObject(entry) || typeof entry.id !== 'string' || entry.id.length === 0) {
        errors.push({ path: `expenses[${index}].id`, message: 'Expense id must be a non-empty string.' });
        return;
      }
      if (entry.id.length > MAX_ID_LENGTH) {
        errors.push({ path: `expenses[${index}].id`, message: `Expense id must be at most ${MAX_ID_LENGTH} characters.` });
        return;
      }
      if (expenseIds.has(entry.id)) {
        errors.push({ path: `expenses[${index}].id`, message: `Duplicate expense id "${entry.id}".` });
        return;
      }
      const result = validateExpenseInput(entry);
      if (!result.ok) {
        result.errors.forEach((e) =>
          errors.push({ path: `expenses[${index}].${e.path}`, message: e.message }),
        );
        return;
      }
      if (!categoryIds.has(result.value.categoryId)) {
        errors.push({
          path: `expenses[${index}].categoryId`,
          message: `References category id "${result.value.categoryId}" which does not exist in this backup file.`,
        });
        return;
      }
      if (entry.createdAt !== undefined && (typeof entry.createdAt !== 'string' || !isValidTimestamp(entry.createdAt))) {
        errors.push({ path: `expenses[${index}].createdAt`, message: 'createdAt must be a valid timestamp string.' });
        return;
      }
      if (entry.updatedAt !== undefined && (typeof entry.updatedAt !== 'string' || !isValidTimestamp(entry.updatedAt))) {
        errors.push({ path: `expenses[${index}].updatedAt`, message: 'updatedAt must be a valid timestamp string.' });
        return;
      }
      expenseIds.add(entry.id);
      const createdAt = typeof entry.createdAt === 'string' ? entry.createdAt : new Date().toISOString();
      const updatedAt = typeof entry.updatedAt === 'string' ? entry.updatedAt : new Date().toISOString();
      validExpenses.push({ id: entry.id, ...result.value, createdAt, updatedAt });
    });
  }

  if (errors.length > 0) return { ok: false, errors };

  const settings = settingsRaw as Record<string, unknown>;
  return {
    ok: true,
    value: {
      schemaVersion: SCHEMA_VERSION,
      exportedAt: raw.exportedAt as string,
      settings: {
        currencyCode: settings.currencyCode as string,
        locale: settings.locale as string,
        schemaVersion: SCHEMA_VERSION,
        updatedAt: typeof settings.updatedAt === 'string' ? (settings.updatedAt as string) : new Date().toISOString(),
      },
      categories: validCategories,
      expenses: validExpenses,
    },
  };
}
