import type { CategoryBudgetStatus } from '../../domain/budget';
import type { SupportedCurrency } from '../../domain/currency';
import { formatCents } from '../../domain/currency';

export interface BudgetBarProps {
  status: CategoryBudgetStatus;
  currencyCode: SupportedCurrency;
  locale: string;
}

export function BudgetBar({ status, currencyCode, locale }: BudgetBarProps) {
  const spent = formatCents(status.spentCents, currencyCode, locale);
  const budget = status.budgetCents === null ? null : formatCents(status.budgetCents, currencyCode, locale);
  const percent =
    status.budgetCents && status.budgetCents > 0
      ? Math.min(100, Math.round((status.spentCents / status.budgetCents) * 100))
      : 0;

  return (
    <div data-testid={`budget-bar-${status.categoryId}`} aria-label={`Budget for ${status.categoryName}`}>
      <strong>{status.categoryName}</strong>
      <div
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        style={{
          width: '100%',
          height: 8,
          background: '#e0e0e0',
          position: 'relative',
        }}
      >
        <div
          style={{
            width: `${percent}%`,
            height: '100%',
            background: status.isOverBudget ? '#cc3333' : '#3366cc',
          }}
        />
      </div>
      {budget === null ? (
        <span>{spent} spent · No budget set</span>
      ) : (
        <span>
          {spent} of {budget} spent
          {status.isOverBudget ? (
            <strong role="alert">
              {' '}
              ⚠ Over budget by {formatCents(Math.abs(status.remainingCents ?? 0), currencyCode, locale)}
            </strong>
          ) : (
            <> · {formatCents(status.remainingCents ?? 0, currencyCode, locale)} remaining</>
          )}
        </span>
      )}
    </div>
  );
}
