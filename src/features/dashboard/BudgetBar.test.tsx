import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { CategoryBudgetStatus } from '../../domain/budget';
import { BudgetBar } from './BudgetBar';

function makeStatus(overrides: Partial<CategoryBudgetStatus> = {}): CategoryBudgetStatus {
  return {
    categoryId: 'cat-1',
    categoryName: 'Groceries',
    spentCents: 4000,
    budgetCents: 10000,
    remainingCents: 6000,
    isOverBudget: false,
    ...overrides,
  };
}

describe('BudgetBar remaining-budget visibility', () => {
  it('displays the remaining budget when under budget', () => {
    render(<BudgetBar status={makeStatus()} currencyCode="USD" locale="en-US" />);
    expect(screen.getByText(/\$60\.00 remaining/)).toBeInTheDocument();
  });

  it('displays how much over budget when spend exceeds the budget', () => {
    const status = makeStatus({ spentCents: 11000, remainingCents: -1000, isOverBudget: true });
    render(<BudgetBar status={status} currencyCode="USD" locale="en-US" />);
    expect(screen.getByText(/Over budget by \$10\.00/)).toBeInTheDocument();
  });

  it('shows "No budget set" and no remaining-budget text when untracked', () => {
    const status = makeStatus({ budgetCents: null, remainingCents: null, isOverBudget: false });
    render(<BudgetBar status={status} currencyCode="USD" locale="en-US" />);
    expect(screen.getByText(/No budget set/)).toBeInTheDocument();
    expect(screen.queryByText(/remaining/)).not.toBeInTheDocument();
  });
});
