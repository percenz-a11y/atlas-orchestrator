import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase } from '../test/fixtures';
import {
  CategoryInUseError,
  createCategory,
  deleteCategory,
  InvalidCategoryError,
  listCategories,
  updateCategory,
} from './categoryRepo';
import { createExpense } from './expenseRepo';

beforeEach(resetDatabase);
afterEach(resetDatabase);

describe('categoryRepo CRUD', () => {
  it('creates and lists a category', async () => {
    const created = await createCategory({ name: 'Groceries', color: '#336699', monthlyBudget: 10000 });
    const all = await listCategories();
    expect(all).toHaveLength(1);
    expect(all[0].id).toBe(created.id);
    expect(all[0].name).toBe('Groceries');
  });

  it('rejects invalid input before writing', async () => {
    await expect(createCategory({ name: '', color: '#336699', monthlyBudget: null })).rejects.toBeInstanceOf(
      InvalidCategoryError,
    );
    expect(await listCategories()).toHaveLength(0);
  });

  it('updates a category', async () => {
    const created = await createCategory({ name: 'Groceries', color: '#336699', monthlyBudget: 10000 });
    const updated = await updateCategory(created.id, { monthlyBudget: 5000 });
    expect(updated.monthlyBudget).toBe(5000);
    expect(updated.name).toBe('Groceries');
  });

  it('deletes an unused category', async () => {
    const created = await createCategory({ name: 'Groceries', color: '#336699', monthlyBudget: null });
    await deleteCategory(created.id);
    expect(await listCategories()).toHaveLength(0);
  });

  it('blocks deleting a category still referenced by an expense', async () => {
    const created = await createCategory({ name: 'Groceries', color: '#336699', monthlyBudget: null });
    await createExpense({ amountCents: 500, date: '2024-01-15', categoryId: created.id, note: '' });
    await expect(deleteCategory(created.id)).rejects.toBeInstanceOf(CategoryInUseError);
    expect(await listCategories()).toHaveLength(1);
  });
});
