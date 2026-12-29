import type { Category, Expense } from '../types/models';
import { isInMonth, type MonthKey } from './month';

export interface CategoryBudgetStatus {
  categoryId: string;
  categoryName: string;
  spentCents: number;
  /** null if this category has no budget tracked (monthlyBudget was null/0). */
  budgetCents: number | null;
  /** null whenever budgetCents is null. */
  remainingCents: number | null;
  /** Always false when budgetCents is null or 0 — "not tracked" is never "over budget". */
  isOverBudget: boolean;
}

export function computeBudgetStatuses(
  expenses: Expense[],
  categories: Category[],
  month: MonthKey,
): CategoryBudgetStatus[] {
  return categories.map((category) => {
    const spentCents = expenses
      .filter((e) => e.categoryId === category.id && isInMonth(e.date, month))
      .reduce((sum, e) => sum + e.amountCents, 0);

    const budgetCents = category.monthlyBudget && category.monthlyBudget > 0 ? category.monthlyBudget : null;
    const remainingCents = budgetCents === null ? null : budgetCents - spentCents;
    const isOverBudget = budgetCents !== null && spentCents > budgetCents;

    return {
      categoryId: category.id,
      categoryName: category.name,
      spentCents,
      budgetCents,
      remainingCents,
      isOverBudget,
    };
  });
}

export function computeTotals(statuses: CategoryBudgetStatus[]): {
  totalSpentCents: number;
  totalBudgetCents: number;
} {
  return statuses.reduce(
    (totals, status) => ({
      totalSpentCents: totals.totalSpentCents + status.spentCents,
      totalBudgetCents: totals.totalBudgetCents + (status.budgetCents ?? 0),
    }),
    { totalSpentCents: 0, totalBudgetCents: 0 },
  );
}
