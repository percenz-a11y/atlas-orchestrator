import { useMemo, useState } from 'react';
import type { Category, Expense } from '../../types/models';
import { computeBudgetStatuses, computeTotals } from '../../domain/budget';
import type { SupportedCurrency } from '../../domain/currency';
import { formatCents } from '../../domain/currency';
import { currentMonthKey, shiftMonth } from '../../domain/month';
import { BudgetBar } from './BudgetBar';

export interface DashboardProps {
  expenses: Expense[];
  categories: Category[];
  currencyCode: SupportedCurrency;
  locale: string;
}

export function Dashboard({ expenses, categories, currencyCode, locale }: DashboardProps) {
  const [month, setMonth] = useState(() => currentMonthKey());

  const statuses = useMemo(
    () => computeBudgetStatuses(expenses, categories, month),
    [expenses, categories, month],
  );
  const totals = useMemo(() => computeTotals(statuses), [statuses]);

  return (
    <section aria-label="Dashboard">
      <h2>Dashboard</h2>
      <div>
        <button type="button" aria-label="Previous month" onClick={() => setMonth((m) => shiftMonth(m, -1))}>
          ←
        </button>
        <span aria-label="Selected month">{month}</span>
        <button type="button" aria-label="Next month" onClick={() => setMonth((m) => shiftMonth(m, 1))}>
          →
        </button>
      </div>

      <p>
        Total spent: {formatCents(totals.totalSpentCents, currencyCode, locale)} of{' '}
        {formatCents(totals.totalBudgetCents, currencyCode, locale)} budgeted
      </p>

      {statuses.length === 0 ? (
        <p>No categories yet. Add a category to start tracking budgets.</p>
      ) : (
        statuses.map((status) => (
          <BudgetBar key={status.categoryId} status={status} currencyCode={currencyCode} locale={locale} />
        ))
      )}
    </section>
  );
}
