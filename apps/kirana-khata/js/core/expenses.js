// Shop expenses: money spent running the shop (not stock purchases). Pure helpers.

export const EXPENSE_CATEGORIES = ['RENT', 'ELECTRICITY', 'SALARY', 'TEA', 'TRANSPORT', 'PACKAGING', 'REPAIRS', 'PHONE', 'OTHER'];
export const EXPENSE_ICONS = { RENT: '🏠', ELECTRICITY: '💡', SALARY: '👷', TEA: '☕', TRANSPORT: '🛺', PACKAGING: '🛍️', REPAIRS: '🔧', PHONE: '📱', OTHER: '📝' };

export function validateExpense(e) {
  if (!Number.isInteger(e.amount) || e.amount <= 0) return 'AMOUNT_POSITIVE';
  if (!EXPENSE_CATEGORIES.includes(e.category)) return 'CATEGORY_INVALID';
  if (!['CASH', 'UPI'].includes(e.mode)) return 'MODE_INVALID';
  if (!Number.isFinite(e.at)) return 'DATE_INVALID';
  return null;
}

/** Totals by category and mode for a list of expenses. */
export function expenseSummary(list) {
  const byCategory = {};
  const byMode = { CASH: 0, UPI: 0 };
  let total = 0;
  for (const e of list) {
    total += e.amount;
    byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
    byMode[e.mode] = (byMode[e.mode] ?? 0) + e.amount;
  }
  return { total, byCategory, byMode, count: list.length };
}
