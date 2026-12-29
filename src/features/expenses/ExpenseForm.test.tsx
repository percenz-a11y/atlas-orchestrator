import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Category } from '../../types/models';
import { ExpenseForm } from './ExpenseForm';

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
});
