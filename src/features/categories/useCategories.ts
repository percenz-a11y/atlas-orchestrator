import { useCallback, useEffect, useState } from 'react';
import type { Category } from '../../types/models';
import { createCategory, deleteCategory, updateCategory } from '../../storage/categoryRepo';
import { listCategories } from '../../storage/categoryRepo';
import type { CategoryInput } from '../../domain/validation';

export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const all = await listCategories();
      setCategories(all.sort((a, b) => a.name.localeCompare(b.name)));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load categories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const add = useCallback(
    async (input: CategoryInput) => {
      try {
        await createCategory(input);
        setError(null);
        await refresh();
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to create category.');
        return false;
      }
    },
    [refresh],
  );

  const update = useCallback(
    async (id: string, patch: Partial<CategoryInput>) => {
      try {
        await updateCategory(id, patch);
        setError(null);
        await refresh();
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to update category.');
        return false;
      }
    },
    [refresh],
  );

  const remove = useCallback(
    async (id: string) => {
      try {
        await deleteCategory(id);
        setError(null);
        await refresh();
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to delete category.');
        return false;
      }
    },
    [refresh],
  );

  return { categories, loading, error, add, update, remove, refresh };
}
