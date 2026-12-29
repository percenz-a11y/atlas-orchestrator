import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase } from '../test/fixtures';
import {
  DB_VERSION,
  openDb,
  promisifyRequest,
  QuotaExceededError,
  STORE_CATEGORIES,
  STORE_EXPENSES,
  STORE_SETTINGS,
  StorageUnavailableError,
  toStorageError,
} from './db';

beforeEach(resetDatabase);
afterEach(resetDatabase);

describe('openDb / runMigrations', () => {
  it('creates all three object stores on first open', async () => {
    const db = await openDb();
    expect(Array.from(db.objectStoreNames)).toEqual(
      expect.arrayContaining([STORE_EXPENSES, STORE_CATEGORIES, STORE_SETTINGS]),
    );
  });

  it('creates the expected indexes on the expenses store', async () => {
    const db = await openDb();
    const tx = db.transaction(STORE_EXPENSES, 'readonly');
    const store = tx.objectStore(STORE_EXPENSES);
    expect(Array.from(store.indexNames)).toEqual(expect.arrayContaining(['by_date', 'by_categoryId']));
  });

  it('creates the expected index on the categories store', async () => {
    const db = await openDb();
    const tx = db.transaction(STORE_CATEGORIES, 'readonly');
    const store = tx.objectStore(STORE_CATEGORIES);
    expect(Array.from(store.indexNames)).toEqual(expect.arrayContaining(['by_name']));
  });

  it('reuses the same connection on subsequent calls', async () => {
    const first = await openDb();
    const second = await openDb();
    expect(first).toBe(second);
  });

  it('closes the connection and clears cached state when a versionchange event fires', async () => {
    // This tests the onversionchange handler's own effect directly (fires
    // the event on the live connection), not a genuine competing upgrade from
    // a second connection at a higher version -- there is currently only one
    // schema version (DB_VERSION = 1), so there is nothing for a real second
    // connection to upgrade to. A real two-connection upgrade scenario would
    // need a second schema version to exist first.
    const first = await openDb();
    expect(first.version).toBe(DB_VERSION);

    first.onversionchange?.(new Event('versionchange') as IDBVersionChangeEvent);

    // The next openDb() call must reopen rather than reuse the closed connection.
    const second = await openDb();
    expect(second).not.toBe(first);
  });
});

describe('toStorageError classification', () => {
  it('maps a QuotaExceededError DOMException to the typed QuotaExceededError', () => {
    const domException = new DOMException('storage quota exceeded', 'QuotaExceededError');
    expect(toStorageError(domException)).toBeInstanceOf(QuotaExceededError);
  });

  it('passes through an already-typed Error unchanged', () => {
    const original = new Error('some other failure');
    expect(toStorageError(original)).toBe(original);
  });

  it('falls back to StorageUnavailableError for a null/unrecognized error', () => {
    expect(toStorageError(null)).toBeInstanceOf(StorageUnavailableError);
  });

  it('classifies an Error-like object by duck-typing, not instanceof (guards against cross-realm instanceof failures)', () => {
    // A plain object shaped like an Error, deliberately NOT an instance of
    // this realm's Error class -- simulates a DOMException constructed in a
    // different realm (e.g. a bundled/internal Node binding) than the one
    // `instanceof Error` would check against here.
    const crossRealmLike = { name: 'ConstraintError', message: 'constraint violated' };
    const result = toStorageError(crossRealmLike as unknown as DOMException);
    expect(result).toBe(crossRealmLike);
    expect(result.name).toBe('ConstraintError');
  });
});

describe('a genuine async request failure through the real engine', () => {
  it('rejects via promisifyRequest with a correctly classified error when add() violates a real uniqueness constraint', async () => {
    const db = await openDb();
    const tx1 = db.transaction(STORE_CATEGORIES, 'readwrite');
    await promisifyRequest(
      tx1.objectStore(STORE_CATEGORIES).add({ id: 'dup', name: 'A', color: '#111111', monthlyBudget: null }),
    );

    const tx2 = db.transaction(STORE_CATEGORIES, 'readwrite');
    let rejection: unknown;
    try {
      await promisifyRequest(
        tx2.objectStore(STORE_CATEGORIES).add({ id: 'dup', name: 'B', color: '#222222', monthlyBudget: null }),
      );
    } catch (error) {
      rejection = error;
    }
    // toStorageError only special-cases QuotaExceededError and passes through
    // any other real Error/DOMException unchanged -- so a genuine
    // ConstraintError from the engine must surface with that exact name, not
    // be genericized away. Deliberately NOT asserting `instanceof Error`
    // here: fake-indexeddb's DOMException and this test file's `Error` can be
    // different realms, which is exactly the cross-realm gap toStorageError's
    // duck-typing (not instanceof) is designed to handle correctly.
    expect(rejection).not.toBeNull();
    expect((rejection as { name?: unknown }).name).toBe('ConstraintError');
  });
});
