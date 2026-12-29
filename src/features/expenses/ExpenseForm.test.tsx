import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Category } from '../../types/models';
import { ExpenseForm, type ExpenseFormValues } from './ExpenseForm';

const categories: Category[] = [
  { id: 'cat-1', name: 'Groceries', color: '#336699', monthlyBudget: null, createdAt: '', updatedAt: '' },
];

describe('ExpenseForm', () => {
  it('shows a validation error and does not call onSubmit when required fields are missing', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ExpenseForm categories={categories} onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: 'Add expense' }));

    expect(await screen.findAllByRole('alert')).not.toHaveLength(0);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits valid input as a correctly-shaped ExpenseInput', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ExpenseForm categories={categories} onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('Amount'), '12.34');
    await user.type(screen.getByLabelText('Date'), '2024-01-15');
    await user.selectOptions(screen.getByLabelText('Category'), 'cat-1');
    await user.type(screen.getByLabelText('Note'), 'lunch');
    await user.click(screen.getByRole('button', { name: 'Add expense' }));

    expect(onSubmit).toHaveBeenCalledWith({
      amountCents: 1234,
      date: '2024-01-15',
      categoryId: 'cat-1',
      note: 'lunch',
    });
  });

  it('caps the note field at the max length via maxLength', () => {
    render(<ExpenseForm categories={categories} onSubmit={vi.fn()} />);
    expect(screen.getByLabelText('Note')).toHaveAttribute('maxLength', '200');
  });

  it('rejects a non-numeric amount without calling onSubmit', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ExpenseForm categories={categories} onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('Amount'), 'abc');
    await user.type(screen.getByLabelText('Date'), '2024-01-15');
    await user.selectOptions(screen.getByLabelText('Category'), 'cat-1');
    await user.click(screen.getByRole('button', { name: 'Add expense' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(await screen.findByText(/non-negative integer/i)).toBeInTheDocument();
  });

  it('shows the new initialValues when remounted via a changed key (regression: App.tsx reuses this component across different edit targets)', () => {
    const valuesA: ExpenseFormValues = { amount: '10.00', date: '2024-01-01', categoryId: 'cat-1', note: 'first' };
    const valuesB: ExpenseFormValues = { amount: '20.00', date: '2024-02-02', categoryId: 'cat-1', note: 'second' };

    const { rerender } = render(
      <ExpenseForm key="exp-a" categories={categories} initialValues={valuesA} onSubmit={vi.fn()} />,
    );
    expect(screen.getByLabelText('Amount')).toHaveValue('10.00');
    expect(screen.getByLabelText('Note')).toHaveValue('first');

    // Simulates App.tsx selecting a different expense to edit: a new `key` forces
    // a fresh component instance instead of reusing stale useState from the first mount.
    rerender(<ExpenseForm key="exp-b" categories={categories} initialValues={valuesB} onSubmit={vi.fn()} />);

    expect(screen.getByLabelText('Amount')).toHaveValue('20.00');
    expect(screen.getByLabelText('Note')).toHaveValue('second');
  });

  it('resets to empty values when switching from editing back to "new" via a changed key', () => {
    const valuesA: ExpenseFormValues = { amount: '10.00', date: '2024-01-01', categoryId: 'cat-1', note: 'first' };

    const { rerender } = render(
      <ExpenseForm key="exp-a" categories={categories} initialValues={valuesA} onSubmit={vi.fn()} />,
    );
    expect(screen.getByLabelText('Amount')).toHaveValue('10.00');

    rerender(<ExpenseForm key="new" categories={categories} onSubmit={vi.fn()} />);

    expect(screen.getByLabelText('Amount')).toHaveValue('');
    expect(screen.getByLabelText('Note')).toHaveValue('');
  });
});
