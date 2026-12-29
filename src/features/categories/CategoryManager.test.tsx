import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Category } from '../../types/models';
import { CategoryManager } from './CategoryManager';

function makeCategory(overrides: Partial<Category> = {}): Category {
  return {
    id: 'cat-1',
    name: 'Groceries',
    color: '#336699',
    monthlyBudget: null,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

describe('CategoryManager', () => {
  it('submits a new category with a budget converted to cents', async () => {
    const user = userEvent.setup();
    const add = vi.fn().mockResolvedValue(true);
    render(<CategoryManager categories={[]} error={null} add={add} update={vi.fn()} remove={vi.fn()} />);

    await user.type(screen.getByLabelText('Name'), 'Groceries');
    await user.type(screen.getByLabelText('Monthly budget'), '150');
    await user.click(screen.getByRole('button', { name: 'Add category' }));

    expect(add).toHaveBeenCalledWith({ name: 'Groceries', color: '#3366cc', monthlyBudget: 15000 });
  });

  it('clearing a budget updates with monthlyBudget: null and shows "No budget set"', async () => {
    const user = userEvent.setup();
    const update = vi.fn().mockResolvedValue(true);
    const category = makeCategory({ monthlyBudget: 10000 });
    render(<CategoryManager categories={[category]} error={null} add={vi.fn()} update={update} remove={vi.fn()} />);

    const budgetInput = screen.getByLabelText('Monthly budget for Groceries');
    await user.clear(budgetInput);
    await user.tab();

    expect(update).toHaveBeenCalledWith('cat-1', { monthlyBudget: null });
  });

  it('shows "No budget set" when monthlyBudget is null', () => {
    const category = makeCategory({ monthlyBudget: null });
    render(<CategoryManager categories={[category]} error={null} add={vi.fn()} update={vi.fn()} remove={vi.fn()} />);
    expect(screen.getByText('No budget set')).toBeInTheDocument();
  });

  it('renames a category on blur', async () => {
    const user = userEvent.setup();
    const update = vi.fn().mockResolvedValue(true);
    const category = makeCategory({ name: 'Old Name' });
    render(<CategoryManager categories={[category]} error={null} add={vi.fn()} update={update} remove={vi.fn()} />);

    const nameInput = screen.getByLabelText('Name for Old Name');
    await user.clear(nameInput);
    await user.type(nameInput, 'New Name');
    await user.tab();

    expect(update).toHaveBeenCalledWith('cat-1', { name: 'New Name' });
  });

  it('renders an error message (e.g. category still in use) passed via props', () => {
    const category = makeCategory();
    render(
      <CategoryManager
        categories={[category]}
        error='Category "cat-1" is still referenced by one or more expenses and cannot be deleted.'
        add={vi.fn()}
        update={vi.fn()}
        remove={vi.fn()}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/still referenced/i);
  });

  it('calls remove when Delete is clicked', async () => {
    const user = userEvent.setup();
    const remove = vi.fn().mockResolvedValue(true);
    const category = makeCategory();
    render(<CategoryManager categories={[category]} error={null} add={vi.fn()} update={vi.fn()} remove={remove} />);

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(remove).toHaveBeenCalledWith('cat-1');
  });
});
