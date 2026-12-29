import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Category, Expense } from '../../types/models';
import { Dashboard } from './Dashboard';
import { currentMonthKey, shiftMonth } from '../../domain/month';

function makeCategory(overrides: Partial<Category> = {}): Category {
  return {
    id: 'cat-1',
    name: 'Groceries',
    color: '#336699',
    monthlyBudget: 1000,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

function makeExpense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: 'exp-1',
    amountCents: 500,
    date: '2024-01-15',
    categoryId: 'cat-1',
    note: '',
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

describe('Dashboard', () => {
  it('defaults to the current month and shows the matching total', async () => {
    const thisMonth = currentMonthKey();
    const categories = [makeCategory()];
    const expenses = [makeExpense({ date: `${thisMonth}-10`, amountCents: 300 })];
    render(<Dashboard expenses={expenses} categories={categories} currencyCode="USD" locale="en-US" />);

    expect(screen.getByLabelText('Selected month')).toHaveTextContent(thisMonth);
    expect(screen.getByText(/Total spent: \$3\.00/)).toBeInTheDocument();
  });

  it('switching the month changes which expenses count toward totals', async () => {
    const user = userEvent.setup();
    const thisMonth = currentMonthKey();
    const lastMonth = shiftMonth(thisMonth, -1);
    const categories = [makeCategory()];
    const expenses = [
      makeExpense({ id: 'a', date: `${thisMonth}-10`, amountCents: 300 }),
      makeExpense({ id: 'b', date: `${lastMonth}-10`, amountCents: 700 }),
    ];
    render(<Dashboard expenses={expenses} categories={categories} currencyCode="USD" locale="en-US" />);

    expect(screen.getByText(/Total spent: \$3\.00/)).toBeInTheDocument();

    await user.click(screen.getByLabelText('Previous month'));

    expect(screen.getByLabelText('Selected month')).toHaveTextContent(lastMonth);
    expect(screen.getByText(/Total spent: \$7\.00/)).toBeInTheDocument();
  });

  it('renders the over-budget warning only when spend exceeds budget', () => {
    const thisMonth = currentMonthKey();
    const categories = [makeCategory({ monthlyBudget: 1000 })];
    const expenses = [makeExpense({ date: `${thisMonth}-10`, amountCents: 1500 })];
    render(<Dashboard expenses={expenses} categories={categories} currencyCode="USD" locale="en-US" />);

    expect(screen.getByText(/Over budget/i)).toBeInTheDocument();
  });

  it('never flags a category with no budget as over budget', () => {
    const thisMonth = currentMonthKey();
    const categories = [makeCategory({ monthlyBudget: null })];
    const expenses = [makeExpense({ date: `${thisMonth}-10`, amountCents: 999999 })];
    render(<Dashboard expenses={expenses} categories={categories} currencyCode="USD" locale="en-US" />);

    expect(screen.queryByText(/Over budget/i)).not.toBeInTheDocument();
    expect(screen.getByText(/No budget set/)).toBeInTheDocument();
  });
});
