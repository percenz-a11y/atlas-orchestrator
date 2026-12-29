import type { BackupFile } from '../../types/models';
import { SCHEMA_VERSION } from '../../types/models';
import { listCategories } from '../../storage/categoryRepo';
import { listExpenses } from '../../storage/expenseRepo';
import { getSettings } from '../../storage/settingsRepo';

export async function buildBackupFile(): Promise<BackupFile> {
  const [categories, expenses, settings] = await Promise.all([
    listCategories(),
    listExpenses(),
    getSettings(),
  ]);

  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    settings: {
      currencyCode: settings.currencyCode,
      locale: settings.locale,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: settings.updatedAt,
    },
    categories,
    expenses,
  };
}

export function downloadBackupFile(backup: BackupFile): void {
  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `expense-tracker-backup-${backup.exportedAt.slice(0, 10)}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}
