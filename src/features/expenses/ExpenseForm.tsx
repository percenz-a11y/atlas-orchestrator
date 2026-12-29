import { useState, type FormEvent } from 'react';
import type { Category } from '../../types/models';
import type { ExpenseInput } from '../../domain/validation';
import { MAX_NOTE_LENGTH, validateExpenseInput } from '../../domain/validation';
import { parseAmountToCents } from '../../domain/currency';

export interface ExpenseFormValues {
  amount: string;
  date: string;
  categoryId: string;
  note: string;
}

export interface ExpenseFormProps {
  categories: Category[];
  initialValues?: ExpenseFormValues;
  submitLabel?: string;
  onSubmit: (input: ExpenseInput) => Promise<boolean>;
}

const EMPTY_VALUES: ExpenseFormValues = { amount: '', date: '', categoryId: '', note: '' };

export function ExpenseForm({ categories, initialValues, submitLabel = 'Add expense', onSubmit }: ExpenseFormProps) {
  const [values, setValues] = useState<ExpenseFormValues>(initialValues ?? EMPTY_VALUES);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    const amountCents = parseAmountToCents(values.amount);
    const candidate = {
      amountCents: amountCents ?? -1, // force validation failure if unparseable
      date: values.date,
      categoryId: values.categoryId,
      note: values.note,
    };

    const result = validateExpenseInput(candidate);
    if (!result.ok) {
      const errors: Record<string, string> = {};
      for (const err of result.errors) errors[err.path] = err.message;
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    const ok = await onSubmit(result.value);
    if (ok && !initialValues) {
      setValues(EMPTY_VALUES);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} noValidate>
      <label>
        Amount
        <input
          aria-label="Amount"
          inputMode="decimal"
          value={values.amount}
          onChange={(e) => setValues((v) => ({ ...v, amount: e.target.value }))}
          required
        />
        {fieldErrors.amountCents && <span role="alert">{fieldErrors.amountCents}</span>}
      </label>

      <label>
        Date
        <input
          aria-label="Date"
          type="date"
          value={values.date}
          onChange={(e) => setValues((v) => ({ ...v, date: e.target.value }))}
          required
        />
        {fieldErrors.date && <span role="alert">{fieldErrors.date}</span>}
      </label>

      <label>
        Category
        <select
          aria-label="Category"
          value={values.categoryId}
          onChange={(e) => setValues((v) => ({ ...v, categoryId: e.target.value }))}
          required
        >
          <option value="">Select a category</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        {fieldErrors.categoryId && <span role="alert">{fieldErrors.categoryId}</span>}
      </label>

      <label>
        Note
        <textarea
          aria-label="Note"
          maxLength={MAX_NOTE_LENGTH}
          value={values.note}
          onChange={(e) => setValues((v) => ({ ...v, note: e.target.value }))}
        />
        {fieldErrors.note && <span role="alert">{fieldErrors.note}</span>}
      </label>

      <button type="submit">{submitLabel}</button>
    </form>
  );
}
