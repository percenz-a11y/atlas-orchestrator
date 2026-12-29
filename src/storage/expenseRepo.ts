import type { Category, Expense } from '../types/models';
import { validateExpenseInput, type ExpenseInput } from '../domain/validation';
import { openDb, promisifyRequest, promisifyTransaction, STORE_CATEGORIES, STORE_EXPENSES } from './db';

export class InvalidExpenseError extends Error {
  constructor(public readonly errors: { path: string; message: string }[]) {
    super('Invalid expense input.');
    this.name = 'InvalidExpenseError';
  }
}

export class CategoryNotFoundError extends Error {
  constructor(categoryId: string) {
    super(`Category "${categoryId}" does not exist.`);
    this.name = 'CategoryNotFoundError';
  }
}

export async function listExpenses(): Promise<Expense[]> {
  const db = await openDb();
  const tx = db.transaction(STORE_EXPENSES, 'readonly');
  const result = await promisifyRequest(tx.objectStore(STORE_EXPENSES).getAll());
  return result as Expense[];
}

export async function getExpense(id: string): Promise<Expense | undefined> {
  const db = await openDb();
  const tx = db.transaction(STORE_EXPENSES, 'readonly');
  const result = await promisifyRequest(tx.objectStore(STORE_EXPENSES).get(id));
  return result as Expense | undefined;
}

/**
 * Checks category existence and writes the expense in ONE transaction spanning
 * both stores, so a concurrent category deletion in another tab can't race
 * with this write to produce an orphaned expense (or vice versa — see
 * categoryRepo.deleteCategory, which uses the same two-store transaction).
 */
async function putExpenseWithReferentialCheck(expense: Expense, mode: 'add' | 'put'): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([STORE_EXPENSES, STORE_CATEGORIES], 'readwrite');
  const category = (await promisifyRequest(
    tx.objectStore(STORE_CATEGORIES).get(expense.categoryId),
  )) as Category | undefined;
  if (!category) {
    tx.abort();
    throw new CategoryNotFoundError(expense.categoryId);
  }
  tx.objectStore(STORE_EXPENSES)[mode](expense);
  await promisifyTransaction(tx);
}

export async function createExpense(input: unknown): Promise<Expense> {
  const validated = validateExpenseInput(input);
  if (!validated.ok) throw new InvalidExpenseError(validated.errors);

  const now = new Date().toISOString();
  const expense: Expense = {
    id: crypto.randomUUID(),
    ...validated.value,
    createdAt: now,
    updatedAt: now,
  };

  await putExpenseWithReferentialCheck(expense, 'add');
  return expense;
}

export async function updateExpense(id: string, patch: Partial<ExpenseInput>): Promise<Expense> {
  const existing = await getExpense(id);
  if (!existing) throw new Error(`Expense "${id}" does not exist.`);

  const merged = {
    amountCents: patch.amountCents ?? existing.amountCents,
    date: patch.date ?? existing.date,
    categoryId: patch.categoryId ?? existing.categoryId,
    note: patch.note ?? existing.note,
  };
  const validated = validateExpenseInput(merged);
  if (!validated.ok) throw new InvalidExpenseError(validated.errors);

  const updated: Expense = {
    ...existing,
    ...validated.value,
    updatedAt: new Date().toISOString(),
  };

  await putExpenseWithReferentialCheck(updated, 'put');
  return updated;
}

export async function deleteExpense(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_EXPENSES, 'readwrite');
  tx.objectStore(STORE_EXPENSES).delete(id);
  await promisifyTransaction(tx);
}
