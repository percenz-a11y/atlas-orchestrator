import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase } from '../test/fixtures';
import { getSettings, updateSettings } from './settingsRepo';

beforeEach(resetDatabase);
afterEach(resetDatabase);

describe('settingsRepo', () => {
  it('creates a default settings row on first access', async () => {
    const settings = await getSettings();
    expect(settings.currencyCode).toBe('USD');
    expect(settings.id).toBe('singleton');
  });

  it('persists currency updates', async () => {
    await updateSettings({ currencyCode: 'JPY' });
    const settings = await getSettings();
    expect(settings.currencyCode).toBe('JPY');
  });

  it('rejects an unsupported currency code', async () => {
    await expect(updateSettings({ currencyCode: 'ZZZ' })).rejects.toThrow();
  });
});
