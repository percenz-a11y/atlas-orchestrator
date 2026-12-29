import { useState } from 'react';
import type { Expense } from './types/models';
import { isSupportedCurrency } from './domain/currency';
import { useCategories } from './features/categories/useCategories';
import { CategoryManager } from './features/categories/CategoryManager';
import { useExpenses } from './features/expenses/useExpenses';
import { ExpenseForm, type ExpenseFormValues } from './features/expenses/ExpenseForm';
import { ExpenseFilters } from './features/expenses/ExpenseFilters';
import { ExpenseList } from './features/expenses/ExpenseList';
import { filterExpenses, type ExpenseFilter } from './features/expenses/filterExpenses';
import { Dashboard } from './features/dashboard/Dashboard';
import { useSettings } from './features/settings/useSettings';
import { SettingsPage } from './features/settings/SettingsPage';
import { OfflineReadyBanner } from './offline/OfflineReadyBanner';

type Tab = 'dashboard' | 'expenses' | 'categories' | 'settings';

export default function App() {
  const [tab, setTab] = useState<Tab>('dashboard');
  const categoriesState = useCategories();
  const expensesState = useExpenses();
  const settingsState = useSettings();
  const [filter, setFilter] = useState<ExpenseFilter>({});
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  async function handleRestored() {
    await Promise.all([categoriesState.refresh?.(), expensesState.refresh?.(), settingsState.refresh()]);
  }

  const currencyCode =
    settingsState.settings && isSupportedCurrency(settingsState.settings.currencyCode)
      ? settingsState.settings.currencyCode
      : 'USD';
  const locale = settingsState.settings?.locale ?? 'en-US';

  const filteredExpenses = filterExpenses(expensesState.expenses, filter);

  async function handleExpenseSubmit(input: Parameters<typeof expensesState.add>[0]) {
    if (editingExpense) {
      const ok = await expensesState.update(editingExpense.id, input);
      if (ok) setEditingExpense(null);
      return ok;
    }
    return expensesState.add(input);
  }

  const editingValues: ExpenseFormValues | undefined = editingExpense
    ? {
        amount: (editingExpense.amountCents / 100).toFixed(2),
        date: editingExpense.date,
        categoryId: editingExpense.categoryId,
        note: editingExpense.note,
      }
    : undefined;

  return (
    <div>
      <OfflineReadyBanner />
      <header>
        <h1>Atlas Expense Tracker</h1>
        <nav>
          <button type="button" onClick={() => setTab('dashboard')} aria-current={tab === 'dashboard'}>
            Dashboard
          </button>
          <button type="button" onClick={() => setTab('expenses')} aria-current={tab === 'expenses'}>
            Expenses
          </button>
          <button type="button" onClick={() => setTab('categories')} aria-current={tab === 'categories'}>
            Categories
          </button>
          <button type="button" onClick={() => setTab('settings')} aria-current={tab === 'settings'}>
            Settings
          </button>
        </nav>
      </header>

      {categoriesState.error && <div role="alert">{categoriesState.error}</div>}
      {expensesState.error && <div role="alert">{expensesState.error}</div>}
      {settingsState.error && <div role="alert">{settingsState.error}</div>}

      {tab === 'dashboard' && (
        <Dashboard
          expenses={expensesState.expenses}
          categories={categoriesState.categories}
          currencyCode={currencyCode}
          locale={locale}
        />
      )}

      {tab === 'expenses' && (
        <section aria-label="Expenses">
          <h2>{editingExpense ? 'Edit expense' : 'Add expense'}</h2>
          <ExpenseForm
            key={editingExpense?.id ?? 'new'}
            categories={categoriesState.categories}
            initialValues={editingValues}
            submitLabel={editingExpense ? 'Save changes' : 'Add expense'}
            onSubmit={handleExpenseSubmit}
          />
          {editingExpense && (
            <button type="button" onClick={() => setEditingExpense(null)}>
              Cancel edit
            </button>
          )}

          <ExpenseFilters categories={categoriesState.categories} filter={filter} onChange={setFilter} />
          <ExpenseList
            expenses={filteredExpenses}
            categories={categoriesState.categories}
            currencyCode={currencyCode}
            locale={locale}
            onEdit={setEditingExpense}
            onDelete={(id) => void expensesState.remove(id)}
          />
        </section>
      )}

      {tab === 'categories' && (
        <CategoryManager
          categories={categoriesState.categories}
          error={categoriesState.error}
          add={categoriesState.add}
          update={categoriesState.update}
          remove={categoriesState.remove}
        />
      )}

      {tab === 'settings' && settingsState.settings && (
        <SettingsPage
          settings={settingsState.settings}
          onCurrencyChange={(code) => void settingsState.setCurrency(code)}
          onRestored={() => void handleRestored()}
        />
      )}
    </div>
  );
}
