import type { Settings } from '../types/models';
import { SCHEMA_VERSION } from '../types/models';
import { isSupportedCurrency } from '../domain/currency';
import { openDb, promisifyRequest, promisifyTransaction, STORE_SETTINGS } from './db';

const SETTINGS_ID = 'singleton';

function defaultSettings(): Settings {
  const detectedLocale = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US';
  return {
    id: SETTINGS_ID,
    currencyCode: 'USD',
    locale: detectedLocale,
    schemaVersion: SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  };
}

export async function getSettings(): Promise<Settings> {
  const db = await openDb();
  const tx = db.transaction(STORE_SETTINGS, 'readonly');
  const existing = (await promisifyRequest(tx.objectStore(STORE_SETTINGS).get(SETTINGS_ID))) as
    | Settings
    | undefined;
  if (existing) return existing;

  const created = defaultSettings();
  const writeTx = db.transaction(STORE_SETTINGS, 'readwrite');
  writeTx.objectStore(STORE_SETTINGS).put(created);
  await promisifyTransaction(writeTx);
  return created;
}

export async function updateSettings(patch: Partial<Pick<Settings, 'currencyCode' | 'locale'>>): Promise<Settings> {
  const existing = await getSettings();

  if (patch.currencyCode !== undefined && !isSupportedCurrency(patch.currencyCode)) {
    throw new Error(`Unsupported currency code "${patch.currencyCode}".`);
  }

  const updated: Settings = {
    ...existing,
    currencyCode: patch.currencyCode ?? existing.currencyCode,
    locale: patch.locale ?? existing.locale,
    updatedAt: new Date().toISOString(),
  };

  const db = await openDb();
  const tx = db.transaction(STORE_SETTINGS, 'readwrite');
  tx.objectStore(STORE_SETTINGS).put(updated);
  await promisifyTransaction(tx);
  return updated;
}
