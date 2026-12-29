import type { Settings } from '../../types/models';
import { isSupportedCurrency, type SupportedCurrency } from '../../domain/currency';
import { CurrencySelector } from './CurrencySelector';
import { BackupPanel } from '../backup/BackupPanel';

export interface SettingsPageProps {
  settings: Settings;
  onCurrencyChange: (currencyCode: SupportedCurrency) => void;
  onRestored: () => void;
}

export function SettingsPage({ settings, onCurrencyChange, onRestored }: SettingsPageProps) {
  if (!isSupportedCurrency(settings.currencyCode)) return null;

  return (
    <section aria-label="Settings">
      <h2>Settings</h2>
      <CurrencySelector currencyCode={settings.currencyCode} onChange={onCurrencyChange} />
      <BackupPanel currencyCode={settings.currencyCode} onRestored={onRestored} />
    </section>
  );
}
