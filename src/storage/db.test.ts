import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase } from '../test/fixtures';
import { DB_VERSION, openDb, STORE_CATEGORIES, STORE_EXPENSES, STORE_SETTINGS } from './db';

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
    const first = await openDb();
    expect(first.version).toBe(DB_VERSION);

    // Simulates another tab/process requesting a schema upgrade: fired
    // directly (rather than via a real second indexedDB.open at a higher
    // version) so this test doesn't permanently bump the real database's
    // version out of sync with the DB_VERSION constant for later tests/calls.
    first.onversionchange?.(new Event('versionchange') as IDBVersionChangeEvent);

    // The next openDb() call must reopen rather than reuse the closed connection.
    const second = await openDb();
    expect(second).not.toBe(first);
  });
});
