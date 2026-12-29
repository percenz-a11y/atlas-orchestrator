import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase } from '../../test/fixtures';
import { createCategory } from '../../storage/categoryRepo';
import { createExpense, listExpenses } from '../../storage/expenseRepo';
import { listCategories } from '../../storage/categoryRepo';
import { getSettings, updateSettings } from '../../storage/settingsRepo';
import { buildBackupFile } from './exportJson';
import { validateBackupFile } from '../../domain/validation';
import { restoreAll } from '../../storage/restoreAll';

beforeEach(resetDatabase);
afterEach(resetDatabase);

describe('export -> import round trip', () => {
  it('reproduces an identical dataset after export, validate, and restore', async () => {
    const category = await createCategory({ name: 'Groceries', color: '#336699', monthlyBudget: 5000 });
    await createExpense({ amountCents: 1234, date: '2024-01-15', categoryId: category.id, note: 'milk' });
    await createExpense({ amountCents: 500, date: '2024-01-20', categoryId: category.id, note: '' });
    await updateSettings({ currencyCode: 'EUR', locale: 'de-DE' });

    const beforeCategories = await listCategories();
    const beforeExpenses = await listExpenses();
    const beforeSettings = await getSettings();

    const backup = await buildBackupFile();
    const validated = validateBackupFile(backup);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    await restoreAll(validated.value);

    const afterCategories = await listCategories();
    const afterExpenses = await listExpenses();
    const afterSettings = await getSettings();

    expect(afterCategories).toEqual(beforeCategories);
    expect(
      [...afterExpenses].sort((a, b) => a.id.localeCompare(b.id)),
    ).toEqual([...beforeExpenses].sort((a, b) => a.id.localeCompare(b.id)));
    expect(afterSettings.currencyCode).toBe(beforeSettings.currencyCode);
    expect(afterSettings.locale).toBe(beforeSettings.locale);
  });
});
