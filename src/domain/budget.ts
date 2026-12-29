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

const MAX_SAFE_INTEGER_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

/**
 * Sums monetary amounts (cents) using BigInt internally, so precision is
 * never lost to floating-point rounding regardless of how many terms there
 * are -- each individual amount is already bounded well below
 * Number.MAX_SAFE_INTEGER (domain/validation.ts's MAX_AMOUNT_CENTS), but
 * enough of them added together with plain `number` arithmetic can still
 * silently round once the running total itself exceeds 2^53.
 *
 * If the mathematically exact total still cannot be represented exactly as
 * a safe JS integer -- an extreme scenario for a personal tracker, since it
 * requires combined spending or budgets in the trillions -- this
 * deterministically saturates at Number.MAX_SAFE_INTEGER rather than ever
 * silently returning a wrong value close to (but not equal to) the truth.
 */
export function sumAmountsSafely(amounts: readonly number[]): number {
  let total = 0n;
  for (const amount of amounts) {
    total += BigInt(amount);
  }
  return total > MAX_SAFE_INTEGER_BIGINT ? Number.MAX_SAFE_INTEGER : Number(total);
}

export function computeBudgetStatuses(
  expenses: Expense[],
  categories: Category[],
  month: MonthKey,
): CategoryBudgetStatus[] {
  return categories.map((category) => {
    const spentCents = sumAmountsSafely(
      expenses
        .filter((e) => e.categoryId === category.id && isInMonth(e.date, month))
        .map((e) => e.amountCents),
    );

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
  return {
    totalSpentCents: sumAmountsSafely(statuses.map((s) => s.spentCents)),
    totalBudgetCents: sumAmountsSafely(statuses.map((s) => s.budgetCents ?? 0)),
  };
}
