import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from '../../types/models';
import { resetDatabase } from '../../test/fixtures';
import { createCategory } from '../../storage/categoryRepo';
import { listCategories } from '../../storage/categoryRepo';
import { MAX_IMPORT_FILE_BYTES } from '../../domain/validation';
import { importBackupFile } from './importJson';

beforeEach(resetDatabase);
afterEach(resetDatabase);

function validBackupJson() {
  return JSON.stringify({
    schemaVersion: SCHEMA_VERSION,
    exportedAt: '2024-06-01T00:00:00.000Z',
    settings: { currencyCode: 'GBP', locale: 'en-GB', schemaVersion: SCHEMA_VERSION, updatedAt: '2024-06-01T00:00:00.000Z' },
    categories: [
      { id: 'cat-1', name: 'Travel', color: '#aabbcc', monthlyBudget: null, createdAt: '2024-06-01T00:00:00.000Z', updatedAt: '2024-06-01T00:00:00.000Z' },
    ],
    expenses: [],
  });
}

describe('importBackupFile', () => {
  it('restores a valid backup', async () => {
    const file = new File([validBackupJson()], 'backup.json', { type: 'application/json' });
    const outcome = await importBackupFile(file);
    expect(outcome.ok).toBe(true);
    expect((await listCategories())[0].name).toBe('Travel');
  });

  it('rejects a file larger than the max size without writing anything', async () => {
    const existing = await createCategory({ name: 'Keep', color: '#112233', monthlyBudget: null });
    const oversized = 'x'.repeat(MAX_IMPORT_FILE_BYTES + 1);
    const file = new File([oversized], 'big.json', { type: 'application/json' });
    const outcome = await importBackupFile(file);
    expect(outcome.ok).toBe(false);
    const categories = await listCategories();
    expect(categories).toEqual([existing]);
  });

  it('rejects malformed JSON without writing anything', async () => {
    const existing = await createCategory({ name: 'Keep', color: '#112233', monthlyBudget: null });
    const file = new File(['{not valid json'], 'bad.json', { type: 'application/json' });
    const outcome = await importBackupFile(file);
    expect(outcome.ok).toBe(false);
    const categories = await listCategories();
    expect(categories).toEqual([existing]);
  });

  it('rejects a semantically invalid payload without writing anything', async () => {
    const existing = await createCategory({ name: 'Keep', color: '#112233', monthlyBudget: null });
    const badPayload = JSON.parse(validBackupJson());
    badPayload.expenses.push({ id: 'orphan', amountCents: 100, date: '2024-01-01', categoryId: 'does-not-exist', note: '' });
    const file = new File([JSON.stringify(badPayload)], 'bad.json', { type: 'application/json' });
    const outcome = await importBackupFile(file);
    expect(outcome.ok).toBe(false);
    const categories = await listCategories();
    expect(categories).toEqual([existing]);
  });
});
