import { describe, expect, it } from 'vitest';
import type { Expense } from '../../types/models';
import { filterExpenses } from './filterExpenses';

function makeExpense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: 'exp-1',
    amountCents: 1000,
    date: '2024-01-15',
    categoryId: 'cat-1',
    note: 'lunch with team',
    createdAt: '2024-01-15T00:00:00.000Z',
    updatedAt: '2024-01-15T00:00:00.000Z',
    ...overrides,
  };
}

describe('filterExpenses', () => {
  const expenses = [
    makeExpense({ id: 'a', date: '2024-01-01', categoryId: 'cat-1', note: 'groceries' }),
    makeExpense({ id: 'b', date: '2024-01-15', categoryId: 'cat-2', note: 'taxi ride' }),
    makeExpense({ id: 'c', date: '2024-01-31', categoryId: 'cat-1', note: 'taxi to airport' }),
    makeExpense({ id: 'd', date: '2024-02-01', categoryId: 'cat-1', note: 'groceries' }),
  ];

  it('filters by date range inclusively on both ends', () => {
    const result = filterExpenses(expenses, { dateFrom: '2024-01-01', dateTo: '2024-01-31' });
    expect(result.map((e) => e.id)).toEqual(['a', 'b', 'c']);
  });

  it('excludes a date just before dateFrom', () => {
    const result = filterExpenses(expenses, { dateFrom: '2024-01-02' });
    expect(result.map((e) => e.id)).toEqual(['b', 'c', 'd']);
  });

  it('excludes a date just after dateTo', () => {
    const result = filterExpenses(expenses, { dateTo: '2024-01-30' });
    expect(result.map((e) => e.id)).toEqual(['a', 'b']);
  });

  it('filters by a single category', () => {
    const result = filterExpenses(expenses, { categoryIds: ['cat-2'] });
    expect(result.map((e) => e.id)).toEqual(['b']);
  });

  it('filters by multiple categories', () => {
    const result = filterExpenses(expenses, { categoryIds: ['cat-1', 'cat-2'] });
    expect(result).toHaveLength(4);
  });

  it('filters by note text, case-insensitively', () => {
    const result = filterExpenses(expenses, { noteText: 'TAXI' });
    expect(result.map((e) => e.id)).toEqual(['b', 'c']);
  });

  it('combines date, category, and text filters with AND semantics', () => {
    const result = filterExpenses(expenses, {
      dateFrom: '2024-01-01',
      dateTo: '2024-01-31',
      categoryIds: ['cat-1'],
      noteText: 'taxi',
    });
    expect(result.map((e) => e.id)).toEqual(['c']);
  });

  it('returns everything when no filter fields are set', () => {
    expect(filterExpenses(expenses, {})).toHaveLength(4);
  });

  it('returns nothing when a combined filter matches no expense', () => {
    const result = filterExpenses(expenses, { categoryIds: ['cat-2'], noteText: 'groceries' });
    expect(result).toHaveLength(0);
  });
});
