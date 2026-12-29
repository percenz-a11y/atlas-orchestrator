import { useCallback, useEffect, useState } from 'react';
import type { Expense } from '../../types/models';
import { createExpense, deleteExpense, listExpenses, updateExpense } from '../../storage/expenseRepo';
import type { ExpenseInput } from '../../domain/validation';

export function useExpenses() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const all = await listExpenses();
      setExpenses(all.sort((a, b) => b.date.localeCompare(a.date)));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load expenses.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const add = useCallback(
    async (input: ExpenseInput) => {
      try {
        await createExpense(input);
        setError(null);
        await refresh();
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to create expense.');
        return false;
      }
    },
    [refresh],
  );

  const update = useCallback(
    async (id: string, patch: Partial<ExpenseInput>) => {
      try {
        await updateExpense(id, patch);
        setError(null);
        await refresh();
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to update expense.');
        return false;
      }
    },
    [refresh],
  );

  const remove = useCallback(
    async (id: string) => {
      try {
        await deleteExpense(id);
        setError(null);
        await refresh();
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to delete expense.');
        return false;
      }
    },
    [refresh],
  );

  return { expenses, loading, error, add, update, remove, refresh };
}
