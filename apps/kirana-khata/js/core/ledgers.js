// Customer udhaar and supplier payable ledgers. Balances are always derived from entries.

import { formatINR } from './money.js';

export const CUSTOMER_TXN = Object.freeze({
  OPENING: 'OPENING', // + balance brought forward
  CREDIT_SALE: 'CREDIT_SALE', // + goods given on credit
  PAYMENT: 'PAYMENT', // - customer paid
  RETURN_CREDIT: 'RETURN_CREDIT', // - goods returned, credited to account
  SALE_UNDO: 'SALE_UNDO', // - a credit sale was undone
});

const CUSTOMER_SIGN = { OPENING: 1, CREDIT_SALE: 1, PAYMENT: -1, RETURN_CREDIT: -1, SALE_UNDO: -1 };

export const SUPPLIER_TXN = Object.freeze({
  OPENING: 'OPENING', // + we owe from before
  PURCHASE: 'PURCHASE', // + bill from supplier
  PAYMENT: 'PAYMENT', // - we paid
  RETURN: 'RETURN', // - goods sent back, credited
});

const SUPPLIER_SIGN = { OPENING: 1, PURCHASE: 1, PAYMENT: -1, RETURN: -1 };

function signed(txn, signs) {
  const s = signs[txn.type];
  if (!s) throw new Error(`Unknown ledger entry type: ${txn.type}`);
  if (!Number.isInteger(txn.amount) || txn.amount < 0) throw new Error('Ledger amounts must be non-negative paise');
  return s * txn.amount;
}

export const customerEntryAmount = (t) => signed(t, CUSTOMER_SIGN);
export const supplierEntryAmount = (t) => signed(t, SUPPLIER_SIGN);

export function customerBalance(txns) {
  return txns.reduce((s, t) => s + customerEntryAmount(t), 0);
}

export function supplierBalance(txns) {
  return txns.reduce((s, t) => s + supplierEntryAmount(t), 0);
}

function byKey(txns, key, fn) {
  const m = new Map();
  for (const t of txns) m.set(t[key], (m.get(t[key]) ?? 0) + fn(t));
  return m;
}

export const customerBalances = (txns) => byKey(txns, 'customerId', customerEntryAmount);
export const supplierBalances = (txns) => byKey(txns, 'supplierId', supplierEntryAmount);

/** Entries oldest-first with a running balance, for the statement view. */
export function withRunningBalance(txns, amountFn = customerEntryAmount) {
  let bal = 0;
  return [...txns]
    .sort((a, b) => a.at - b.at || a.id - b.id)
    .map((t) => {
      const amt = amountFn(t);
      bal += amt;
      return { ...t, signedAmount: amt, balance: bal };
    });
}

/** Digits-only Indian mobile with country code, or null. */
export function normalizeIndianPhone(phone) {
  const d = String(phone ?? '').replace(/\D/g, '');
  if (d.length === 10 && /^[6-9]/.test(d)) return `91${d}`;
  if (d.length === 12 && d.startsWith('91')) return d;
  if (d.length === 11 && d.startsWith('0')) return `91${d.slice(1)}`;
  return null;
}

export function whatsappLink(phone, text) {
  const p = normalizeIndianPhone(phone);
  return `https://wa.me/${p ?? ''}?text=${encodeURIComponent(text)}`;
}

export function reminderText({ shopName, customerName, balance, upiId, lang = 'en' }) {
  const amt = formatINR(balance);
  if (lang === 'hi') {
    return `नमस्ते ${customerName} जी,\n${shopName} पर आपका बकाया ${amt} है। कृपया सुविधा अनुसार भुगतान कर दें।${upiId ? `\nUPI: ${upiId}` : ''}\nधन्यवाद 🙏`;
  }
  return `Namaste ${customerName} ji,\nYour pending amount at ${shopName} is ${amt}. Please pay at your convenience.${upiId ? `\nUPI: ${upiId}` : ''}\nThank you 🙏`;
}
