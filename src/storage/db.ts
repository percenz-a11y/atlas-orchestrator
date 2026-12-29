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
      // If another tab needs a newer schema version, close this connection so
      // its upgrade isn't blocked; the next openDb() call here will reopen
      // fresh and pick up the new schema via onupgradeneeded.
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

export function toStorageError(error: DOMException | Error | null): Error {
  if (error && error.name === 'QuotaExceededError') return new QuotaExceededError();
  if (error instanceof Error) return error;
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
