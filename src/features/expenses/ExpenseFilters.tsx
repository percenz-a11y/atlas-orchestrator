import type { Category } from '../../types/models';
import type { ExpenseFilter } from './filterExpenses';

export interface ExpenseFiltersProps {
  categories: Category[];
  filter: ExpenseFilter;
  onChange: (filter: ExpenseFilter) => void;
}

export function ExpenseFilters({ categories, filter, onChange }: ExpenseFiltersProps) {
  function toggleCategory(categoryId: string, checked: boolean) {
    const current = new Set(filter.categoryIds ?? []);
    if (checked) current.add(categoryId);
    else current.delete(categoryId);
    onChange({ ...filter, categoryIds: Array.from(current) });
  }

  return (
    <fieldset aria-label="Expense filters">
      <legend>Filters</legend>
      <label>
        From
        <input
          aria-label="From date"
          type="date"
          value={filter.dateFrom ?? ''}
          onChange={(e) => onChange({ ...filter, dateFrom: e.target.value || undefined })}
        />
      </label>
      <label>
        To
        <input
          aria-label="To date"
          type="date"
          value={filter.dateTo ?? ''}
          onChange={(e) => onChange({ ...filter, dateTo: e.target.value || undefined })}
        />
      </label>
      <div>
        {categories.map((category) => (
          <label key={category.id}>
            <input
              type="checkbox"
              checked={(filter.categoryIds ?? []).includes(category.id)}
              onChange={(e) => toggleCategory(category.id, e.target.checked)}
            />
            {category.name}
          </label>
        ))}
      </div>
      <label>
        Search notes
        <input
          aria-label="Search notes"
          type="text"
          value={filter.noteText ?? ''}
          onChange={(e) => onChange({ ...filter, noteText: e.target.value || undefined })}
        />
      </label>
    </fieldset>
  );
}
