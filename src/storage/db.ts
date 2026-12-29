export const DB_NAME = 'atlas-expense-tracker';
export const DB_VERSION = 1;

export const STORE_EXPENSES = 'expenses';
export const STORE_CATEGORIES = 'categories';
export const STORE_SETTINGS = 'settings';

export class StorageUnavailableError extends Error {
  constructor(message = 'IndexedDB is not available in this browser context.') {
    super(message);
    this.name = 'StorageUnavailableError';
  }
}

export class QuotaExceededError extends Error {
  constructor(message = 'Storage quota exceeded. Free up space or export a backup before continuing.') {
    super(message);
    this.name = 'QuotaExceededError';
  }
}

/**
 * Creates/upgrades the schema. Version 0 -> 1 creates all three stores.
 * Future version bumps must APPEND new `if (oldVersion < N)` blocks below,
 * never replace or remove earlier ones, so upgrading from any old version
 * still applies every intermediate migration step.
 */
export function runMigrations(db: IDBDatabase, oldVersion: number): void {
  if (oldVersion < 1) {
    const expenses = db.createObjectStore(STORE_EXPENSES, { keyPath: 'id' });
    expenses.createIndex('by_date', 'date');
    expenses.createIndex('by_categoryId', 'categoryId');

    const categories = db.createObjectStore(STORE_CATEGORIES, { keyPath: 'id' });
    categories.createIndex('by_name', 'name');

    db.createObjectStore(STORE_SETTINGS, { keyPath: 'id' });
  }
}

let dbPromise: Promise<IDBDatabase> | null = null;
let openConnection: IDBDatabase | null = null;

export function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new StorageUnavailableError());
  }

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      runMigrations(request.result, event.oldVersion);
    };

    request.onsuccess = () => {
      openConnection = request.result;
      // Fires when another connection (another tab, or this same tab running
      // newer app code with a higher DB_VERSION) requests a version change.
      // We just get out of the way: close this connection so we don't block
      // that upgrade indefinitely, and clear the cached promise so the next
      // openDb() call here reopens a fresh connection (still at this build's
      // own DB_VERSION -- reopening doesn't by itself make this tab aware of
      // a schema a newer build introduced; only code built against that
      // higher DB_VERSION can run its own onupgradeneeded migration).
      openConnection.onversionchange = () => {
        openConnection?.close();
        openConnection = null;
        dbPromise = null;
      };
      resolve(request.result);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(toStorageError(request.error));
    };

    request.onblocked = () => {
      dbPromise = null;
      reject(new StorageUnavailableError('Database upgrade blocked by another open tab. Close other tabs of this app and retry.'));
    };
  });

  return dbPromise;
}

function looksLikeError(value: unknown): value is Error {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { name?: unknown }).name === 'string' &&
    typeof (value as { message?: unknown }).message === 'string'
  );
}

/**
 * Classifies an IndexedDB request/transaction error. Uses duck-typing
 * (looksLikeError) rather than `instanceof Error` deliberately: IDBRequest
 * errors are DOMExceptions, and `instanceof` checks on builtins can fail
 * across realms (e.g. a DOMException constructed by one module's internal
 * Node/browser binding vs. the `Error` global visible to this module in a
 * test harness that mixes jsdom with a separate IndexedDB polyfill) even
 * though the object is a perfectly real, well-formed error. Duck-typing
 * avoids silently genericizing a real, already-classified error (e.g. a
 * ConstraintError) into StorageUnavailableError just because of a realm
 * mismatch.
 */
export function toStorageError(error: DOMException | Error | null): Error {
  if (looksLikeError(error) && error.name === 'QuotaExceededError') return new QuotaExceededError();
  if (looksLikeError(error)) return error;
  return new StorageUnavailableError();
}

/** Test-only hook: closes any live connection and forces the next openDb() call to re-open. */
export function _resetDbForTests(): void {
  openConnection?.close();
  openConnection = null;
  dbPromise = null;
}

export function promisifyRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(toStorageError(request.error));
  });
}

export function promisifyTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(toStorageError(tx.error));
    tx.onabort = () => reject(toStorageError(tx.error));
  });
}
