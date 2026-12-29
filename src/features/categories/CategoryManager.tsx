import { useState } from 'react';
import type { Category } from '../../types/models';
import type { CategoryInput } from '../../domain/validation';

const DEFAULT_COLOR = '#3366cc';

export interface CategoryManagerProps {
  categories: Category[];
  error: string | null;
  add: (input: CategoryInput) => Promise<boolean>;
  update: (id: string, patch: Partial<CategoryInput>) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
}

export function CategoryManager({ categories, error, add, update, remove }: CategoryManagerProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(DEFAULT_COLOR);
  const [newBudget, setNewBudget] = useState('');

  async function handleAdd() {
    const monthlyBudget = newBudget.trim() === '' ? null : Math.round(Number(newBudget) * 100);
    const ok = await add({ name: newName, color: newColor, monthlyBudget });
    if (ok) {
      setNewName('');
      setNewColor(DEFAULT_COLOR);
      setNewBudget('');
    }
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
                onBlur={(e) => {
                  const value = e.target.value.trim();
                  const monthlyBudget = value === '' ? null : Math.round(Number(value) * 100);
                  void update(category.id, { monthlyBudget });
                }}
              />
            </label>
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
        <button type="submit">Add category</button>
      </form>
    </section>
  );
}
