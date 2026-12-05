// Shop expenses use cases.
import * as repo from '../data/repos.js';
import { AppError } from './stockOps.js';
import { validateExpense } from '../core/expenses.js';

export async function addExpense({ amount, category, mode = 'CASH', note = '', at = Date.now() }) {
  const e = { amount, category, mode, note: String(note ?? '').trim(), at, createdAt: Date.now() };
  const err = validateExpense(e);
  if (err) throw new AppError(err, err);
  return repo.expenses.add(e);
}

export const deleteExpense = (id) => repo.expenses.remove(id);
export const expensesBetween = (from, to) => repo.expenses.between(from, to);
