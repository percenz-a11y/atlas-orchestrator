import { useState } from 'react';
import type { Category } from '../../types/models';
import type { CategoryInput } from '../../domain/validation';
import { parseAmountToCents } from '../../domain/currency';

const DEFAULT_COLOR = '#3366cc';
const INVALID_BUDGET_MESSAGE = 'Monthly budget must be a non-negative number with at most 2 decimal places.';

export interface CategoryManagerProps {
  categories: Category[];
  error: string | null;
  add: (input: CategoryInput) => Promise<boolean>;
  update: (id: string, patch: Partial<CategoryInput>) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
}

/** Parses a budget input the same way expense amounts are parsed: '' -> null (no budget), else a strict cents parse. */
function parseBudgetInput(raw: string): { ok: true; value: number | null } | { ok: false } {
  const trimmed = raw.trim();
  if (trimmed === '') return { ok: true, value: null };
  const parsed = parseAmountToCents(trimmed);
  if (parsed === null) return { ok: false };
  return { ok: true, value: parsed };
}

export function CategoryManager({ categories, error, add, update, remove }: CategoryManagerProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(DEFAULT_COLOR);
  const [newBudget, setNewBudget] = useState('');
  const [newBudgetError, setNewBudgetError] = useState<string | null>(null);
  const [rowBudgetErrors, setRowBudgetErrors] = useState<Record<string, string>>({});

  async function handleAdd() {
    const parsed = parseBudgetInput(newBudget);
    if (!parsed.ok) {
      setNewBudgetError(INVALID_BUDGET_MESSAGE);
      return;
    }
    setNewBudgetError(null);
    const ok = await add({ name: newName, color: newColor, monthlyBudget: parsed.value });
    if (ok) {
      setNewName('');
      setNewColor(DEFAULT_COLOR);
      setNewBudget('');
    }
  }

  function handleRowBudgetBlur(category: Category, raw: string) {
    const parsed = parseBudgetInput(raw);
    if (!parsed.ok) {
      setRowBudgetErrors((prev) => ({ ...prev, [category.id]: INVALID_BUDGET_MESSAGE }));
      return;
    }
    setRowBudgetErrors((prev) => {
      const next = { ...prev };
      delete next[category.id];
      return next;
    });
    void update(category.id, { monthlyBudget: parsed.value });
  }

  return (
    <section aria-label="Category management">
      <h2>Categories</h2>
      <p>Each category's monthly budget applies every month — budgets do not vary month to month.</p>
      {error && <div role="alert">{error}</div>}

      <ul>
        {categories.map((category) => (
          <li key={category.id}>
            <span
              aria-hidden="true"
              style={{ display: 'inline-block', width: 12, height: 12, background: category.color }}
            />
            <input
              aria-label={`Name for ${category.name}`}
              defaultValue={category.name}
              onBlur={(e) => {
                if (e.target.value !== category.name) void update(category.id, { name: e.target.value });
              }}
            />
            <input
              aria-label={`Color for ${category.name}`}
              type="color"
              value={category.color}
              onChange={(e) => void update(category.id, { color: e.target.value })}
            />
            <label>
              Monthly budget
              <input
                aria-label={`Monthly budget for ${category.name}`}
                type="number"
                min="0"
                step="0.01"
                placeholder="No budget set"
                defaultValue={category.monthlyBudget === null ? '' : (category.monthlyBudget / 100).toFixed(2)}
                onBlur={(e) => handleRowBudgetBlur(category, e.target.value)}
              />
            </label>
            {rowBudgetErrors[category.id] && <span role="alert">{rowBudgetErrors[category.id]}</span>}
            {category.monthlyBudget === null && <span>No budget set</span>}
            <button type="button" onClick={() => void remove(category.id)}>
              Delete
            </button>
          </li>
        ))}
      </ul>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleAdd();
        }}
      >
        <h3>Add category</h3>
        <label>
          Name
          <input value={newName} onChange={(e) => setNewName(e.target.value)} required />
        </label>
        <label>
          Color
          <input type="color" value={newColor} onChange={(e) => setNewColor(e.target.value)} />
        </label>
        <label>
          Monthly budget
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="No budget set"
            value={newBudget}
            onChange={(e) => setNewBudget(e.target.value)}
          />
        </label>
        {newBudgetError && <span role="alert">{newBudgetError}</span>}
        <button type="submit">Add category</button>
      </form>
    </section>
  );
}
