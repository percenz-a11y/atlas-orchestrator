import type { BackupFile, Settings } from '../types/models';
import { openDb, promisifyTransaction, STORE_CATEGORIES, STORE_EXPENSES, STORE_SETTINGS } from './db';

/**
 * Replaces the ENTIRE dataset (all three stores) in one atomic IndexedDB
 * transaction. Callers MUST validate `payload` with
 * domain/validation.ts's validateBackupFile BEFORE calling this — this
 * function performs no validation itself and assumes the payload is already
 * known-good, so the "validate fully, then commit atomically, else touch
 * nothing" ordering is enforced by which module is allowed to touch
 * IndexedDB at all, not just by convention.
 *
 * This is a REPLACE, not a merge: existing categories/expenses/settings are
 * cleared before the backup's records are written. If the transaction fails
 * or aborts for any reason (including mid-way through), IndexedDB's own
 * transaction semantics guarantee nothing partial is committed — the
 * pre-restore data remains exactly as it was.
 */
export async function restoreAll(payload: BackupFile): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([STORE_EXPENSES, STORE_CATEGORIES, STORE_SETTINGS], 'readwrite');
  const txCompletion = promisifyTransaction(tx);

  const expenseStore = tx.objectStore(STORE_EXPENSES);
  const categoryStore = tx.objectStore(STORE_CATEGORIES);
  const settingsStore = tx.objectStore(STORE_SETTINGS);

  try {
    expenseStore.clear();
    categoryStore.clear();
    settingsStore.clear();

    for (const category of payload.categories) {
      categoryStore.put(category);
    }
    for (const expense of payload.expenses) {
      expenseStore.put(expense);
    }
    const settings: Settings = { id: 'singleton', ...payload.settings };
    settingsStore.put(settings);
  } catch (error) {
    // A synchronous exception thrown directly by a request method (e.g.
    // DataCloneError for a value IndexedDB can't store) does NOT abort the
    // transaction by itself -- only an uncaught exception inside a request's
    // own event handler does that automatically. Without this explicit
    // abort, the .clear() calls already issued above would still commit,
    // leaving a partially-restored, corrupted dataset.
    tx.abort();
    txCompletion.catch(() => {}); // the abort's own rejection isn't the useful error here; `error` is
    throw error;
  }

  await txCompletion;
}
