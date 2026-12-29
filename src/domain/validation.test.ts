import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from '../types/models';
import {
  MAX_AMOUNT_CENTS,
  MAX_NOTE_LENGTH,
  validateBackupFile,
  validateCategoryInput,
  validateExpenseInput,
} from './validation';

describe('validateExpenseInput', () => {
  const valid = { amountCents: 1000, date: '2024-01-15', categoryId: 'cat-1', note: 'coffee' };

  it('accepts a well-formed expense', () => {
    const result = validateExpenseInput(valid);
    expect(result.ok).toBe(true);
  });

  it('rejects a negative amount', () => {
    const result = validateExpenseInput({ ...valid, amountCents: -1 });
    expect(result.ok).toBe(false);
  });

  it('rejects a non-integer amount', () => {
    const result = validateExpenseInput({ ...valid, amountCents: 10.5 });
    expect(result.ok).toBe(false);
  });

  it('rejects an amount beyond Number.MAX_SAFE_INTEGER', () => {
    const result = validateExpenseInput({ ...valid, amountCents: Number.MAX_SAFE_INTEGER + 2 });
    expect(result.ok).toBe(false);
  });

  it('rejects an amount beyond MAX_AMOUNT_CENTS even though it is still a safe integer', () => {
    const result = validateExpenseInput({ ...valid, amountCents: MAX_AMOUNT_CENTS + 1 });
    expect(result.ok).toBe(false);
  });

  it('accepts an amount exactly at MAX_AMOUNT_CENTS', () => {
    const result = validateExpenseInput({ ...valid, amountCents: MAX_AMOUNT_CENTS });
    expect(result.ok).toBe(true);
  });

  it('rejects an invalid date', () => {
    const result = validateExpenseInput({ ...valid, date: '2024-02-30' });
    expect(result.ok).toBe(false);
  });

  it('rejects a missing category', () => {
    const result = validateExpenseInput({ ...valid, categoryId: '' });
    expect(result.ok).toBe(false);
  });

  it('rejects a note over the max length', () => {
    const result = validateExpenseInput({ ...valid, note: 'x'.repeat(MAX_NOTE_LENGTH + 1) });
    expect(result.ok).toBe(false);
  });

  it('defaults a missing note to empty string', () => {
    const { note, ...rest } = valid;
    const result = validateExpenseInput(rest);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.note).toBe('');
  });
});

describe('validateCategoryInput', () => {
  const valid = { name: 'Groceries', color: '#336699', monthlyBudget: 10000 };

  it('accepts a well-formed category', () => {
    expect(validateCategoryInput(valid).ok).toBe(true);
  });

  it('accepts a null monthlyBudget', () => {
    expect(validateCategoryInput({ ...valid, monthlyBudget: null }).ok).toBe(true);
  });

  it('rejects an empty name', () => {
    expect(validateCategoryInput({ ...valid, name: '  ' }).ok).toBe(false);
  });

  it('rejects a malformed color', () => {
    expect(validateCategoryInput({ ...valid, color: 'blue' }).ok).toBe(false);
  });

  it('rejects a negative monthlyBudget', () => {
    expect(validateCategoryInput({ ...valid, monthlyBudget: -1 }).ok).toBe(false);
  });
});

describe('validateBackupFile', () => {
  function validBackup() {
    return {
      schemaVersion: SCHEMA_VERSION,
      exportedAt: '2024-01-01T00:00:00.000Z',
      settings: { currencyCode: 'USD', locale: 'en-US', schemaVersion: SCHEMA_VERSION, updatedAt: '2024-01-01T00:00:00.000Z' },
      categories: [
        { id: 'cat-1', name: 'Groceries', color: '#336699', monthlyBudget: 10000, createdAt: '2024-01-01T00:00:00.000Z', updatedAt: '2024-01-01T00:00:00.000Z' },
      ],
      expenses: [
        { id: 'exp-1', amountCents: 500, date: '2024-01-15', categoryId: 'cat-1', note: '', createdAt: '2024-01-15T00:00:00.000Z', updatedAt: '2024-01-15T00:00:00.000Z' },
      ],
    };
  }

  it('accepts a well-formed backup', () => {
    const result = validateBackupFile(validBackup());
    expect(result.ok).toBe(true);
  });

  it('rejects a mismatched schema version', () => {
    const backup = validBackup();
    backup.schemaVersion = 999;
    const result = validateBackupFile(backup);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((e) => e.path === 'schemaVersion')).toBe(true);
  });

  it('rejects an unsupported currency', () => {
    const backup = validBackup();
    backup.settings.currencyCode = 'ZZZ';
    const result = validateBackupFile(backup);
    expect(result.ok).toBe(false);
  });

  it('rejects a malformed locale that would crash Intl.NumberFormat at render time', () => {
    const backup = validBackup();
    backup.settings.locale = '_';
    const result = validateBackupFile(backup);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((e) => e.path === 'settings.locale')).toBe(true);
  });

  it('rejects an expense amount beyond Number.MAX_SAFE_INTEGER', () => {
    const backup = validBackup();
    backup.expenses[0].amountCents = Number.MAX_SAFE_INTEGER + 2;
    const result = validateBackupFile(backup);
    expect(result.ok).toBe(false);
  });

  it('rejects the exact adversarial backup that previously caused silent aggregate-sum precision loss (amountCents at Number.MAX_SAFE_INTEGER)', () => {
    // Two individually-"safe" amounts (Number.MAX_SAFE_INTEGER and 2) sum to a
    // value that can no longer be represented exactly as a double -- this must
    // now be rejected at import time (MAX_AMOUNT_CENTS), not merely produce a
    // wrong total later in domain/budget.ts.
    const backup = validBackup();
    backup.expenses[0].amountCents = Number.MAX_SAFE_INTEGER;
    const result = validateBackupFile(backup);
    expect(result.ok).toBe(false);
  });

  it('rejects a settings.updatedAt that is not a valid timestamp', () => {
    const backup = validBackup();
    backup.settings.updatedAt = 'garbage';
    const result = validateBackupFile(backup);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((e) => e.path === 'settings.updatedAt')).toBe(true);
  });

  it('rejects an oversized timestamp string', () => {
    const backup = validBackup();
    backup.expenses[0].createdAt = '2024-01-01T00:00:00.000Z'.padEnd(51, '0');
    const result = validateBackupFile(backup);
    expect(result.ok).toBe(false);
  });

  it('rejects a category id longer than the max length', () => {
    const backup = validBackup();
    backup.categories[0].id = 'x'.repeat(101);
    backup.expenses[0].categoryId = backup.categories[0].id;
    const result = validateBackupFile(backup);
    expect(result.ok).toBe(false);
  });

  it('rejects an expense id longer than the max length', () => {
    const backup = validBackup();
    backup.expenses[0].id = 'x'.repeat(101);
    const result = validateBackupFile(backup);
    expect(result.ok).toBe(false);
  });

  it('rejects an unparseable createdAt timestamp instead of silently substituting the current time', () => {
    const backup = validBackup();
    backup.expenses[0].createdAt = 'not-a-timestamp';
    const result = validateBackupFile(backup);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((e) => e.path.endsWith('createdAt'))).toBe(true);
  });

  it('rejects an unparseable updatedAt timestamp on a category', () => {
    const backup = validBackup();
    backup.categories[0].updatedAt = 'not-a-timestamp';
    const result = validateBackupFile(backup);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((e) => e.path.endsWith('updatedAt'))).toBe(true);
  });

  it('rejects duplicate category ids', () => {
    const backup = validBackup();
    backup.categories.push({ ...backup.categories[0] });
    const result = validateBackupFile(backup);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((e) => e.message.includes('Duplicate category id'))).toBe(true);
  });

  it('rejects duplicate expense ids', () => {
    const backup = validBackup();
    backup.expenses.push({ ...backup.expenses[0] });
    const result = validateBackupFile(backup);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((e) => e.message.includes('Duplicate expense id'))).toBe(true);
  });

  it('rejects an expense referencing a category id absent from the same file', () => {
    const backup = validBackup();
    backup.expenses[0].categoryId = 'does-not-exist';
    const result = validateBackupFile(backup);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((e) => e.message.includes('does not exist'))).toBe(true);
  });

  it('collects every error rather than stopping at the first', () => {
    const backup = validBackup();
    backup.schemaVersion = 999;
    backup.settings.currencyCode = 'ZZZ';
    backup.expenses[0].categoryId = 'does-not-exist';
    const result = validateBackupFile(backup);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('rejects a non-object payload', () => {
    const result = validateBackupFile('not an object');
    expect(result.ok).toBe(false);
  });
});
