import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { resetDatabase } from './test/fixtures';
import { createCategory } from './storage/categoryRepo';
import { createExpense } from './storage/expenseRepo';
import App from './App';

beforeEach(resetDatabase);
afterEach(resetDatabase);

describe('App integration: expense edit lifecycle through the real composed tree', () => {
  it('selecting a different expense to edit shows that expense (not stale data), and saving / cancelling behave correctly', async () => {
    const user = userEvent.setup();
    const category = await createCategory({ name: 'Groceries', color: '#336699', monthlyBudget: null });
    await createExpense({ amountCents: 1000, date: '2024-01-10', categoryId: category.id, note: 'first expense' });
    await createExpense({ amountCents: 2000, date: '2024-02-20', categoryId: category.id, note: 'second expense' });

    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Expenses' }));
    await waitFor(() => expect(screen.getByText('first expense')).toBeInTheDocument());

    const editButtons = screen.getAllByRole('button', { name: 'Edit' });
    expect(editButtons).toHaveLength(2);

    // Edit the first expense in the list; the form should show its values.
    await user.click(editButtons[0]);
    const noteField = screen.getByLabelText('Note');
    const amountField = screen.getByLabelText('Amount');
    await waitFor(() => expect((noteField as HTMLTextAreaElement).value).toContain('expense'));
    const firstEditedNote = (noteField as HTMLTextAreaElement).value;
    const firstEditedAmount = (amountField as HTMLInputElement).value;

    // Without saving, select the OTHER expense to edit instead. The App-level
    // regression this guards against: ExpenseForm previously kept stale
    // useState from the first edit target because App reused the same
    // component instance (fixed via `key={editingExpense?.id ?? 'new'}`).
    const editButtonsAgain = screen.getAllByRole('button', { name: 'Edit' });
    await user.click(editButtonsAgain[1]);

    await waitFor(() => {
      expect((screen.getByLabelText('Note') as HTMLTextAreaElement).value).not.toBe(firstEditedNote);
    });
    expect((screen.getByLabelText('Amount') as HTMLInputElement).value).not.toBe(firstEditedAmount);

    // Save an actual edit to the currently-selected (second) expense.
    const noteFieldNow = screen.getByLabelText('Note');
    await user.clear(noteFieldNow);
    await user.type(noteFieldNow, 'edited via App');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.getByText('edited via App')).toBeInTheDocument());
    // Exactly one of the two original notes was edited; the other expense must
    // remain exactly as it was (the bug this guards against would corrupt both).
    const remainingOriginalNotes = screen.queryAllByText(/^(first|second) expense$/);
    expect(remainingOriginalNotes).toHaveLength(1);

    // Editing again and cancelling must return to a clean "Add expense" form.
    const editButtonsFinal = screen.getAllByRole('button', { name: 'Edit' });
    await user.click(editButtonsFinal[0]);
    await user.click(screen.getByRole('button', { name: 'Cancel edit' }));

    expect(screen.getByRole('button', { name: 'Add expense' })).toBeInTheDocument();
    expect(screen.getByLabelText('Amount')).toHaveValue('');
    expect(screen.getByLabelText('Note')).toHaveValue('');
  });
});
