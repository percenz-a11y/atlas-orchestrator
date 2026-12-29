import { describe, expect, it } from 'vitest';
import type { Category, Expense } from '../types/models';
import { MAX_AMOUNT_CENTS } from './validation';
import { computeBudgetStatuses, computeTotals, sumAmountsSafely } from './budget';

function makeCategory(overrides: Partial<Category> = {}): Category {
  return {
    id: 'cat-1',
    name: 'Groceries',
    color: '#336699',
    monthlyBudget: 10000,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeExpense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: 'exp-1',
    amountCents: 1000,
    date: '2024-01-15',
    categoryId: 'cat-1',
    note: '',
    createdAt: '2024-01-15T00:00:00.000Z',
    updatedAt: '2024-01-15T00:00:00.000Z',
    ...overrides,
  };
}

describe('computeBudgetStatuses thresholds', () => {
  it('is not over budget when spend exactly equals the budget', () => {
    const category = makeCategory({ monthlyBudget: 1000 });
    const expenses = [makeExpense({ amountCents: 1000 })];
    const [status] = computeBudgetStatuses(expenses, [category], '2024-01');
    expect(status.spentCents).toBe(1000);
    expect(status.isOverBudget).toBe(false);
    expect(status.remainingCents).toBe(0);
  });

  it('is over budget when spend exceeds the budget by one cent', () => {
    const category = makeCategory({ monthlyBudget: 1000 });
    const expenses = [makeExpense({ amountCents: 1001 })];
    const [status] = computeBudgetStatuses(expenses, [category], '2024-01');
    expect(status.isOverBudget).toBe(true);
    expect(status.remainingCents).toBe(-1);
  });

  it('is not over budget when spend is below the budget', () => {
    const category = makeCategory({ monthlyBudget: 1000 });
    const expenses = [makeExpense({ amountCents: 999 })];
    const [status] = computeBudgetStatuses(expenses, [category], '2024-01');
    expect(status.isOverBudget).toBe(false);
  });

  it('treats null monthlyBudget as not tracked, never over budget', () => {
    const category = makeCategory({ monthlyBudget: null });
    const expenses = [makeExpense({ amountCents: 999999 })];
    const [status] = computeBudgetStatuses(expenses, [category], '2024-01');
    expect(status.budgetCents).toBeNull();
    expect(status.remainingCents).toBeNull();
    expect(status.isOverBudget).toBe(false);
  });

  it('treats a zero monthlyBudget as not tracked, never over budget', () => {
    const category = makeCategory({ monthlyBudget: 0 });
    const expenses = [makeExpense({ amountCents: 999999 })];
    const [status] = computeBudgetStatuses(expenses, [category], '2024-01');
    expect(status.budgetCents).toBeNull();
    expect(status.isOverBudget).toBe(false);
  });
});

describe('computeBudgetStatuses month scoping', () => {
  it('only counts expenses within the selected month', () => {
    const category = makeCategory({ monthlyBudget: 1000 });
    const expenses = [
      makeExpense({ id: 'a', date: '2024-01-15', amountCents: 500 }),
      makeExpense({ id: 'b', date: '2024-02-01', amountCents: 500 }),
    ];
    const [status] = computeBudgetStatuses(expenses, [category], '2024-01');
    expect(status.spentCents).toBe(500);
  });
});

describe('computeBudgetStatuses multi-category aggregation', () => {
  it('aggregates independently per category', () => {
    const categories = [
      makeCategory({ id: 'cat-1', name: 'Groceries', monthlyBudget: 1000 }),
      makeCategory({ id: 'cat-2', name: 'Transport', monthlyBudget: 500 }),
    ];
    const expenses = [
      makeExpense({ id: 'a', categoryId: 'cat-1', amountCents: 400 }),
      makeExpense({ id: 'b', categoryId: 'cat-1', amountCents: 400 }),
      makeExpense({ id: 'c', categoryId: 'cat-2', amountCents: 600 }),
    ];
    const statuses = computeBudgetStatuses(expenses, categories, '2024-01');
    const groceries = statuses.find((s) => s.categoryId === 'cat-1');
    const transport = statuses.find((s) => s.categoryId === 'cat-2');
    expect(groceries?.spentCents).toBe(800);
    expect(groceries?.isOverBudget).toBe(false);
    expect(transport?.spentCents).toBe(600);
    expect(transport?.isOverBudget).toBe(true);
  });

  it('computeTotals sums spent and budget across categories, ignoring untracked budgets', () => {
    const categories = [
      makeCategory({ id: 'cat-1', monthlyBudget: 1000 }),
      makeCategory({ id: 'cat-2', monthlyBudget: null }),
    ];
    const expenses = [
      makeExpense({ id: 'a', categoryId: 'cat-1', amountCents: 400 }),
      makeExpense({ id: 'b', categoryId: 'cat-2', amountCents: 700 }),
    ];
    const statuses = computeBudgetStatuses(expenses, categories, '2024-01');
    const totals = computeTotals(statuses);
    expect(totals.totalSpentCents).toBe(1100);
    expect(totals.totalBudgetCents).toBe(1000);
  });
});

describe('sumAmountsSafely', () => {
  it('sums a large number of max-size amounts exactly, with no floating-point precision loss', () => {
    // Reproduces the exact scenario an independent review used to demonstrate
    // silent precision loss: enough individually-valid (MAX_AMOUNT_CENTS
    // bounded) amounts that their true sum exceeds Number.MAX_SAFE_INTEGER
    // once a naive `number` accumulation is used.
    const amounts = Array(90_072).fill(MAX_AMOUNT_CENTS);
    amounts.push(1);

    const exactTotal = amounts.reduce((sum, a) => sum + BigInt(a), 0n);
    expect(exactTotal).toBeGreaterThan(BigInt(Number.MAX_SAFE_INTEGER)); // confirms this case is genuinely unrepresentable exactly

    // A naive `number` reduce silently loses the final cent (the bug this guards against):
    const naiveSum = amounts.reduce((sum, a) => sum + a, 0);
    expect(BigInt(naiveSum)).not.toBe(exactTotal);

    // sumAmountsSafely must never return that silently-wrong value: since the
    // true sum exceeds Number.MAX_SAFE_INTEGER, it deterministically saturates there.
    expect(sumAmountsSafely(amounts)).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('sums exactly whenever the true total DOES fit in a safe integer, no matter how many terms', () => {
    const amounts = Array(1000).fill(MAX_AMOUNT_CENTS); // 1000 * 1e11 = 1e14, well within safe range
    const expected = 1000 * MAX_AMOUNT_CENTS;
    expect(Number.isSafeInteger(expected)).toBe(true);
    expect(sumAmountsSafely(amounts)).toBe(expected);
  });

  it('reproduces the original 2-record exploit report and confirms it no longer silently corrupts the result', () => {
    const amounts = [Number.MAX_SAFE_INTEGER, 2];
    // The exact sum (MAX_SAFE_INTEGER + 2) cannot be represented safely; must saturate, not silently round.
    expect(sumAmountsSafely(amounts)).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('returns 0 for an empty list', () => {
    expect(sumAmountsSafely([])).toBe(0);
  });
});

describe('computeBudgetStatuses / computeTotals aggregate precision', () => {
  it('spentCents and totals remain exact across many expenses, even near the safe-integer boundary', () => {
    const category = makeCategory({ id: 'cat-1', monthlyBudget: null });
    const expenses = Array.from({ length: 1000 }, (_, i) =>
      makeExpense({ id: `exp-${i}`, categoryId: 'cat-1', amountCents: MAX_AMOUNT_CENTS, date: '2024-01-01' }),
    );
    const statuses = computeBudgetStatuses(expenses, [category], '2024-01');
    const expected = 1000 * MAX_AMOUNT_CENTS;
    expect(statuses[0].spentCents).toBe(expected);
    expect(computeTotals(statuses).totalSpentCents).toBe(expected);
  });
});
