import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('./exportJson', () => ({
  buildBackupFile: vi.fn().mockRejectedValue(new Error('IndexedDB is not available in this browser context.')),
  downloadBackupFile: vi.fn(),
}));
vi.mock('../../storage/expenseRepo', () => ({
  listExpenses: vi.fn().mockResolvedValue([]),
}));
vi.mock('../../storage/categoryRepo', () => ({
  listCategories: vi.fn().mockResolvedValue([]),
}));

const { BackupPanel } = await import('./BackupPanel');

describe('BackupPanel error surfacing', () => {
  beforeEach(() => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  it('surfaces an error instead of failing silently when export throws', async () => {
    const user = userEvent.setup();
    render(<BackupPanel currencyCode="USD" onRestored={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Export JSON backup' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/IndexedDB is not available/i);
  });
});
