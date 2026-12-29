import type { Category, Expense } from '../../types/models';
import type { SupportedCurrency } from '../../domain/currency';
import { formatCents } from '../../domain/currency';

export interface ExpenseListProps {
  expenses: Expense[];
  categories: Category[];
  currencyCode: SupportedCurrency;
  locale: string;
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => void;
}

export function ExpenseList({ expenses, categories, currencyCode, locale, onEdit, onDelete }: ExpenseListProps) {
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  if (expenses.length === 0) {
    return <p>No expenses match the current filters.</p>;
  }

  return (
    <table>
      <thead>
        <tr>
          <th>Date</th>
          <th>Category</th>
          <th>Amount</th>
          <th>Note</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {expenses.map((expense) => (
          <tr key={expense.id}>
            <td>{expense.date}</td>
            <td>{categoryNameById.get(expense.categoryId) ?? 'Unknown category'}</td>
            <td>{formatCents(expense.amountCents, currencyCode, locale)}</td>
            <td>{expense.note}</td>
            <td>
              <button type="button" onClick={() => onEdit(expense)}>
                Edit
              </button>
              <button type="button" onClick={() => onDelete(expense.id)}>
                Delete
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
