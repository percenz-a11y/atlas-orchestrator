import type { Category } from '../types/models';
import { validateCategoryInput, type CategoryInput } from '../domain/validation';
import { openDb, promisifyRequest, promisifyTransaction, STORE_CATEGORIES, STORE_EXPENSES } from './db';

export class CategoryInUseError extends Error {
  constructor(categoryId: string) {
    super(`Category "${categoryId}" is still referenced by one or more expenses and cannot be deleted.`);
    this.name = 'CategoryInUseError';
  }
}

export class InvalidCategoryError extends Error {
  constructor(public readonly errors: { path: string; message: string }[]) {
    super('Invalid category input.');
    this.name = 'InvalidCategoryError';
  }
}

export async function listCategories(): Promise<Category[]> {
  const db = await openDb();
  const tx = db.transaction(STORE_CATEGORIES, 'readonly');
  const result = await promisifyRequest(tx.objectStore(STORE_CATEGORIES).getAll());
  return result as Category[];
}

export async function getCategory(id: string): Promise<Category | undefined> {
  const db = await openDb();
  const tx = db.transaction(STORE_CATEGORIES, 'readonly');
  const result = await promisifyRequest(tx.objectStore(STORE_CATEGORIES).get(id));
  return result as Category | undefined;
}

export async function createCategory(input: unknown): Promise<Category> {
  const validated = validateCategoryInput(input);
  if (!validated.ok) throw new InvalidCategoryError(validated.errors);

  const now = new Date().toISOString();
  const category: Category = {
    id: crypto.randomUUID(),
    ...validated.value,
    createdAt: now,
    updatedAt: now,
  };

  const db = await openDb();
  const tx = db.transaction(STORE_CATEGORIES, 'readwrite');
  tx.objectStore(STORE_CATEGORIES).add(category);
  await promisifyTransaction(tx);
  return category;
}

export async function updateCategory(
  id: string,
  patch: Partial<CategoryInput>,
): Promise<Category> {
  const existing = await getCategory(id);
  if (!existing) throw new Error(`Category "${id}" does not exist.`);

  const merged = {
    name: patch.name ?? existing.name,
    color: patch.color ?? existing.color,
    monthlyBudget: patch.monthlyBudget === undefined ? existing.monthlyBudget : patch.monthlyBudget,
  };
  const validated = validateCategoryInput(merged);
  if (!validated.ok) throw new InvalidCategoryError(validated.errors);

  const updated: Category = {
    ...existing,
    ...validated.value,
    updatedAt: new Date().toISOString(),
  };

  const db = await openDb();
  const tx = db.transaction(STORE_CATEGORIES, 'readwrite');
  tx.objectStore(STORE_CATEGORIES).put(updated);
  await promisifyTransaction(tx);
  return updated;
}

export async function deleteCategory(id: string): Promise<void> {
  const db = await openDb();

  const checkTx = db.transaction(STORE_EXPENSES, 'readonly');
  const inUseCount = await promisifyRequest(
    checkTx.objectStore(STORE_EXPENSES).index('by_categoryId').count(id),
  );
  if (inUseCount > 0) throw new CategoryInUseError(id);

  const tx = db.transaction(STORE_CATEGORIES, 'readwrite');
  tx.objectStore(STORE_CATEGORIES).delete(id);
  await promisifyTransaction(tx);
}
