import { describe, expect, it } from 'vitest';
import type { Category, Expense } from '../../types/models';
import { buildExpenseCsv, withUtf8Bom } from './exportCsv';

const category: Category = {
  id: 'cat-1',
  name: 'Groceries',
  color: '#336699',
  monthlyBudget: null,
  createdAt: '',
  updatedAt: '',
};

function makeExpense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: 'exp-1',
    amountCents: 1234,
    date: '2024-01-15',
    categoryId: 'cat-1',
    note: '',
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

describe('buildExpenseCsv formula-injection guard', () => {
  it.each(['=1+1', '+1', '-1', '@SUM(A1:A2)'])('prefixes a note beginning with "%s" with an apostrophe', (note) => {
    const csv = buildExpenseCsv([makeExpense({ note })], [category], 'USD');
    const dataLine = csv.split('\r\n')[1];
    expect(dataLine).toContain(`'${note}`);
  });

  it('does not alter a normal note', () => {
    const csv = buildExpenseCsv([makeExpense({ note: 'lunch' })], [category], 'USD');
    expect(csv).toContain('lunch');
    expect(csv).not.toContain("'lunch");
  });

  it.each(['  =1+1', '\t=1+1', '\r=1+1'])(
    'prefixes a note with leading whitespace before a formula char ("%s")',
    (note) => {
      const csv = buildExpenseCsv([makeExpense({ note })], [category], 'USD');
      const dataLine = csv.split('\r\n')[1];
      expect(dataLine).toContain(`'${note}`);
    },
  );
});

describe('buildExpenseCsv RFC 4180 quoting', () => {
  it('quotes and doubles embedded quotes in a note containing a comma', () => {
    const csv = buildExpenseCsv([makeExpense({ note: 'a, "nice" lunch' })], [category], 'USD');
    const dataLine = csv.split('\r\n')[1];
    expect(dataLine).toContain('"a, ""nice"" lunch"');
  });

  it('quotes a note containing a newline', () => {
    const csv = buildExpenseCsv([makeExpense({ note: 'line1\nline2' })], [category], 'USD');
    expect(csv).toContain('"line1\nline2"');
  });

  it('leaves a plain field unquoted', () => {
    const csv = buildExpenseCsv([makeExpense({ note: 'plain' })], [category], 'USD');
    const dataLine = csv.split('\r\n')[1];
    expect(dataLine).not.toContain('"plain"');
  });
});

describe('buildExpenseCsv numeric amount column', () => {
  it('renders the amount as a plain decimal number, not a locale-formatted currency string', () => {
    const csv = buildExpenseCsv([makeExpense({ amountCents: 1234 })], [category], 'USD');
    const dataLine = csv.split('\r\n')[1];
    expect(dataLine).toContain('12.34');
    expect(dataLine).not.toContain('$');
  });
});

describe('withUtf8Bom', () => {
  it('prefixes the content with a UTF-8 BOM character', () => {
    const result = withUtf8Bom('hello');
    expect(result.charCodeAt(0)).toBe(0xfeff);
    expect(result.slice(1)).toBe('hello');
  });
});
