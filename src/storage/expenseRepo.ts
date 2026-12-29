import type { Expense } from '../types/models';
import { validateExpenseInput, type ExpenseInput } from '../domain/validation';
import { openDb, promisifyRequest, promisifyTransaction, STORE_EXPENSES } from './db';

export class InvalidExpenseError extends Error {
  constructor(public readonly errors: { path: string; message: string }[]) {
    super('Invalid expense input.');
    this.name = 'InvalidExpenseError';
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

  const db = await openDb();
  const tx = db.transaction(STORE_EXPENSES, 'readwrite');
  tx.objectStore(STORE_EXPENSES).add(expense);
  await promisifyTransaction(tx);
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

  const db = await openDb();
  const tx = db.transaction(STORE_EXPENSES, 'readwrite');
  tx.objectStore(STORE_EXPENSES).put(updated);
  await promisifyTransaction(tx);
  return updated;
}

export async function deleteExpense(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_EXPENSES, 'readwrite');
  tx.objectStore(STORE_EXPENSES).delete(id);
  await promisifyTransaction(tx);
}
