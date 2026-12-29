import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from '../types/models';
import { validateBackupFile } from '../domain/validation';
import { resetDatabase } from '../test/fixtures';
import { createCategory } from './categoryRepo';
import { createExpense, listExpenses } from './expenseRepo';
import { listCategories } from './categoryRepo';
import { getSettings, updateSettings } from './settingsRepo';
import { restoreAll } from './restoreAll';

beforeEach(resetDatabase);
afterEach(resetDatabase);

function validBackupPayload() {
  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: '2024-06-01T00:00:00.000Z',
    settings: { currencyCode: 'EUR', locale: 'de-DE', schemaVersion: SCHEMA_VERSION, updatedAt: '2024-06-01T00:00:00.000Z' },
    categories: [
      { id: 'restored-cat', name: 'Restored Category', color: '#112233', monthlyBudget: 2500, createdAt: '2024-06-01T00:00:00.000Z', updatedAt: '2024-06-01T00:00:00.000Z' },
    ],
    expenses: [
      { id: 'restored-exp', amountCents: 999, date: '2024-06-02', categoryId: 'restored-cat', note: 'restored', createdAt: '2024-06-02T00:00:00.000Z', updatedAt: '2024-06-02T00:00:00.000Z' },
    ],
  };
}

describe('restoreAll', () => {
  it('atomically replaces all three stores', async () => {
    // Seed pre-existing data that should be entirely gone after restore.
    await createCategory({ name: 'Old Category', color: '#aabbcc', monthlyBudget: null });
    await updateSettings({ currencyCode: 'USD' });

    const validated = validateBackupFile(validBackupPayload());
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    await restoreAll(validated.value);

    const categories = await listCategories();
    const expenses = await listExpenses();
    const settings = await getSettings();

    expect(categories).toEqual([expect.objectContaining({ id: 'restored-cat', name: 'Restored Category' })]);
    expect(expenses).toEqual([expect.objectContaining({ id: 'restored-exp', amountCents: 999 })]);
    expect(settings.currencyCode).toBe('EUR');
  });

  it('leaves existing data untouched when validation rejects the payload (restore never invoked)', async () => {
    const seededCategory = await createCategory({ name: 'Keep Me', color: '#445566', monthlyBudget: 1000 });
    await createExpense({ amountCents: 500, date: '2024-01-10', categoryId: seededCategory.id, note: 'seed' });

    const invalidPayload = validBackupPayload();
    invalidPayload.schemaVersion = 999; // deliberately invalid

    const validated = validateBackupFile(invalidPayload);
    expect(validated.ok).toBe(false);

    // The real call site (features/backup/importJson.ts) only calls restoreAll
    // when validation succeeds; since it didn't here, nothing should have changed.
    const categories = await listCategories();
    const expenses = await listExpenses();
    expect(categories).toHaveLength(1);
    expect(categories[0].name).toBe('Keep Me');
    expect(expenses).toHaveLength(1);
    expect(expenses[0].note).toBe('seed');
  });

  it('leaves existing data untouched when a write fails partway through the transaction', async () => {
    const seededCategory = await createCategory({ name: 'Keep Me', color: '#445566', monthlyBudget: 1000 });
    await createExpense({ amountCents: 500, date: '2024-01-10', categoryId: seededCategory.id, note: 'seed' });

    const validated = validateBackupFile(validBackupPayload());
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    // A function can't be structured-cloned, so IndexedDB genuinely rejects
    // this write (a real engine-level failure, not a mocked one) -- exercising
    // the real abort/rollback path, including the earlier `.clear()` calls
    // already issued in the same transaction (restoreAll.ts).
    const poisoned = {
      ...validated.value,
      categories: [{ ...validated.value.categories[0], color: (() => {}) as unknown as string }],
    };

    await expect(restoreAll(poisoned)).rejects.toThrow();

    const categories = await listCategories();
    const expenses = await listExpenses();
    expect(categories).toHaveLength(1);
    expect(categories[0].name).toBe('Keep Me');
    expect(expenses).toHaveLength(1);
    expect(expenses[0].note).toBe('seed');
  });
});
