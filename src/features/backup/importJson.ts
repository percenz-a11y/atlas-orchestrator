import type { ValidationError } from '../../domain/validation';
import { MAX_IMPORT_FILE_BYTES, validateBackupFile } from '../../domain/validation';
import { restoreAll } from '../../storage/restoreAll';

export type ImportOutcome = { ok: true } | { ok: false; errors: ValidationError[] };

/**
 * Reads a File as text via FileReader rather than Blob.text()/arrayBuffer().
 * FileReader has broader, longer-standing support (including in test
 * environments like jsdom, which does not implement Blob.text()).
 */
function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file.'));
    reader.readAsText(file);
  });
}

/**
 * Size check -> JSON.parse -> full validation -> only then restoreAll.
 * Any failure at any step returns errors WITHOUT ever calling restoreAll,
 * so existing data is structurally guaranteed to be untouched on failure.
 */
export async function importBackupFile(file: File): Promise<ImportOutcome> {
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    return {
      ok: false,
      errors: [{ path: '', message: `File is too large (${file.size} bytes). Maximum is ${MAX_IMPORT_FILE_BYTES} bytes.` }],
    };
  }

  let parsed: unknown;
  try {
    const text = await readFileAsText(file);
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, errors: [{ path: '', message: 'File is not valid JSON.' }] };
  }

  const validated = validateBackupFile(parsed);
  if (!validated.ok) return { ok: false, errors: validated.errors };

  await restoreAll(validated.value);
  return { ok: true };
}
