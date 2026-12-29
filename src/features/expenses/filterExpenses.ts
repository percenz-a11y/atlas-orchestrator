import type { Expense } from '../../types/models';

export interface ExpenseFilter {
  /** YYYY-MM-DD, inclusive. */
  dateFrom?: string;
  /** YYYY-MM-DD, inclusive. */
  dateTo?: string;
  /** Empty/undefined = all categories. */
  categoryIds?: string[];
  /** Case-insensitive substring match against note. */
  noteText?: string;
}

export function filterExpenses(expenses: Expense[], filter: ExpenseFilter): Expense[] {
  const noteNeedle = filter.noteText?.trim().toLowerCase();

  return expenses.filter((expense) => {
    if (filter.dateFrom && expense.date < filter.dateFrom) return false;
    if (filter.dateTo && expense.date > filter.dateTo) return false;
    if (filter.categoryIds && filter.categoryIds.length > 0 && !filter.categoryIds.includes(expense.categoryId)) {
      return false;
    }
    if (noteNeedle && !expense.note.toLowerCase().includes(noteNeedle)) return false;
    return true;
  });
}
