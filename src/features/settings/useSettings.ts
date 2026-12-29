import { useCallback, useEffect, useState } from 'react';
import type { Settings } from '../../types/models';
import { getSettings, updateSettings } from '../../storage/settingsRepo';
import type { SupportedCurrency } from '../../domain/currency';

export function useSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setSettings(await getSettings());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load settings.');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setCurrency = useCallback(
    async (currencyCode: SupportedCurrency) => {
      try {
        setSettings(await updateSettings({ currencyCode }));
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to update currency.');
      }
    },
    [],
  );

  return { settings, error, setCurrency, refresh };
}
