import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase } from '../test/fixtures';
import { createCategory } from './categoryRepo';
import {
  CategoryNotFoundError,
  createExpense,
  deleteExpense,
  InvalidExpenseError,
  listExpenses,
  updateExpense,
} from './expenseRepo';

beforeEach(resetDatabase);
afterEach(resetDatabase);

describe('expenseRepo CRUD', () => {
  it('creates and lists an expense', async () => {
    const category = await createCategory({ name: 'Groceries', color: '#336699', monthlyBudget: null });
    const created = await createExpense({ amountCents: 1500, date: '2024-01-15', categoryId: category.id, note: 'milk' });
    const all = await listExpenses();
    expect(all).toHaveLength(1);
    expect(all[0].id).toBe(created.id);
    expect(all[0].amountCents).toBe(1500);
  });

  it('rejects invalid input before writing', async () => {
    await expect(
      createExpense({ amountCents: -5, date: '2024-01-15', categoryId: 'cat-1', note: '' }),
    ).rejects.toBeInstanceOf(InvalidExpenseError);
    expect(await listExpenses()).toHaveLength(0);
  });

  it('rejects an invalid date before writing', async () => {
    await expect(
      createExpense({ amountCents: 100, date: '2024-02-30', categoryId: 'cat-1', note: '' }),
    ).rejects.toBeInstanceOf(InvalidExpenseError);
  });

  it('updates an expense', async () => {
    const category = await createCategory({ name: 'Groceries', color: '#336699', monthlyBudget: null });
    const created = await createExpense({ amountCents: 1000, date: '2024-01-15', categoryId: category.id, note: '' });
    const updated = await updateExpense(created.id, { amountCents: 2000 });
    expect(updated.amountCents).toBe(2000);
  });

  it('deletes an expense', async () => {
    const category = await createCategory({ name: 'Groceries', color: '#336699', monthlyBudget: null });
    const created = await createExpense({ amountCents: 1000, date: '2024-01-15', categoryId: category.id, note: '' });
    await deleteExpense(created.id);
    expect(await listExpenses()).toHaveLength(0);
  });

  it('rejects creating an expense that references a category that does not exist', async () => {
    await expect(
      createExpense({ amountCents: 500, date: '2024-01-15', categoryId: 'does-not-exist', note: '' }),
    ).rejects.toBeInstanceOf(CategoryNotFoundError);
    expect(await listExpenses()).toHaveLength(0);
  });

  it('rejects updating an expense to reference a category that does not exist', async () => {
    const category = await createCategory({ name: 'Groceries', color: '#336699', monthlyBudget: null });
    const created = await createExpense({ amountCents: 1000, date: '2024-01-15', categoryId: category.id, note: '' });

    await expect(updateExpense(created.id, { categoryId: 'does-not-exist' })).rejects.toBeInstanceOf(
      CategoryNotFoundError,
    );
    // The original expense must remain unchanged.
    const all = await listExpenses();
    expect(all).toEqual([created]);
  });
});
