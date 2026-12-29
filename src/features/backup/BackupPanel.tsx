import { useRef, useState } from 'react';
import type { ValidationError } from '../../domain/validation';
import type { SupportedCurrency } from '../../domain/currency';
import { buildBackupFile, downloadBackupFile } from './exportJson';
import { importBackupFile } from './importJson';
import { buildExpenseCsv, downloadCsv } from './exportCsv';
import { listExpenses } from '../../storage/expenseRepo';
import { listCategories } from '../../storage/categoryRepo';

export interface BackupPanelProps {
  currencyCode: SupportedCurrency;
  onRestored: () => void;
}

export function BackupPanel({ currencyCode, onRestored }: BackupPanelProps) {
  const [importErrors, setImportErrors] = useState<ValidationError[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleExportJson() {
    const backup = await buildBackupFile();
    downloadBackupFile(backup);
  }

  async function handleExportCsv() {
    const [expenses, categories] = await Promise.all([listExpenses(), listCategories()]);
    const csv = buildExpenseCsv(expenses, categories, currencyCode);
    downloadCsv(csv, `expense-tracker-${new Date().toISOString().slice(0, 10)}.csv`);
  }

  async function handleImportChange(file: File | undefined) {
    if (!file) return;
    setImportErrors([]);
    setStatus(null);

    const confirmed = window.confirm(
      'Restoring a backup will REPLACE ALL current data (expenses, categories, and settings). This cannot be undone. Continue?',
    );
    if (!confirmed) {
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const outcome = await importBackupFile(file);
    if (outcome.ok) {
      setStatus('Backup restored successfully.');
      onRestored();
    } else {
      setImportErrors(outcome.errors);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  return (
    <section aria-label="Backup and restore">
      <h2>Backup &amp; restore</h2>
      <button type="button" onClick={() => void handleExportJson()}>
        Export JSON backup
      </button>
      <button type="button" onClick={() => void handleExportCsv()}>
        Export CSV
      </button>

      <label>
        Import / restore backup
        <input
          ref={fileInputRef}
          aria-label="Import backup file"
          type="file"
          accept="application/json"
          onChange={(e) => void handleImportChange(e.target.files?.[0])}
        />
      </label>
      <p>Restoring replaces all current data. This cannot be undone.</p>

      {status && <p role="status">{status}</p>}

      {importErrors.length > 0 && (
        <div role="alert">
          <p>The backup file could not be restored:</p>
          <ul>
            {importErrors.map((err, i) => (
              <li key={i}>
                {err.path ? `${err.path}: ` : ''}
                {err.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
