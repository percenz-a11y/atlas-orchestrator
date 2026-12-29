import type { Category, Expense } from '../types/models';
import { _resetDbForTests, DB_NAME } from '../storage/db';

export function makeCategoryFixture(overrides: Partial<Category> = {}): Category {
  return {
    id: 'cat-1',
    name: 'Groceries',
    color: '#336699',
    monthlyBudget: 10000,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    ...overrides,
  };
}

export function makeExpenseFixture(overrides: Partial<Expense> = {}): Expense {
  return {
    id: 'exp-1',
    amountCents: 1000,
    date: '2024-01-15',
    categoryId: 'cat-1',
    note: '',
    createdAt: '2024-01-15T00:00:00.000Z',
    updatedAt: '2024-01-15T00:00:00.000Z',
    ...overrides,
  };
}

/** Deletes the IndexedDB database and clears the cached connection, for test isolation. */
export async function resetDatabase(): Promise<void> {
  _resetDbForTests();
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}
