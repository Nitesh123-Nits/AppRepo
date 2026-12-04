import { penaltyMs } from '../js/core/pin-policy.js';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { toPaise, formatINR, roundToRupee, allocateProportionally, paiseToInput, marginPct } from '../js/core/money.js';
import { parseQty, formatQty, qtyForAmount, amountFor, unitFactor } from '../js/core/units.js';
import { dayKey, dayStart, rangeFor, startOfDay, daysUntil } from '../js/core/dates.js';
import { allocateFifo, applyAllocations, settleDeficits, applySettlements, costOf, averageCost } from '../js/core/fifo.js';
import { deriveStock, stockOf, reconcile, stockStatus, valuation, MOVEMENT } from '../js/core/stock.js';
import { computeBill, lineRevenues, saleProfit, validateLine } from '../js/core/billing.js';
import { customerBalance, customerBalances, supplierBalance, withRunningBalance, normalizeIndianPhone, whatsappLink } from '../js/core/ledgers.js';
import { salesSummary, productPerformance, wastageLoss, dailySeries, moneyIn, udhaarCollected } from '../js/core/reports.js';
import { indexProduct, searchProducts, editDistance } from '../js/core/search.js';
import { parseCsv, toCsv, parseProductCsv } from '../js/core/csv.js';
import { validateProduct, suggestSalePrice } from '../js/core/validation.js';

describe('money', () => {
  test('parses rupee text to integer paise', () => {
    assert.equal(toPaise('12'), 1200);
    assert.equal(toPaise('12.5'), 1250);
    assert.equal(toPaise('₹1,250.75'), 125075);
    assert.equal(toPaise('.5'), 50);
    assert.ok(Number.isNaN(toPaise('-5')));
    assert.ok(Number.isNaN(toPaise('12.345')));
    assert.ok(Number.isNaN(toPaise('abc')));
    assert.equal(toPaise(0.1 + 0.2), 30); // float noise is rounded away
  });
  test('formats with Indian grouping', () => {
    assert.equal(formatINR(123456700), '₹12,34,567');
    assert.equal(formatINR(1250), '₹12.50');
    assert.equal(formatINR(-500), '-₹5');
    assert.equal(paiseToInput(1250), '12.5');
    assert.equal(paiseToInput(1205), '12.05');
  });
  test('rounds bill to nearest rupee, half up', () => {
    assert.deepEqual(roundToRupee(12349), { rounded: 12300, roundOff: -49 });
    assert.deepEqual(roundToRupee(12350), { rounded: 12400, roundOff: 50 });
    assert.deepEqual(roundToRupee(12399), { rounded: 12400, roundOff: 1 });
    assert.deepEqual(roundToRupee(12300), { rounded: 12300, roundOff: 0 });
    assert.deepEqual(roundToRupee(40), { rounded: 0, roundOff: -40 });
  });
  test('proportional allocation always sums exactly', () => {
    const parts = allocateProportionally(100, [1, 1, 1]);
    assert.deepEqual(parts, [34, 33, 33]);
    assert.equal(allocateProportionally(-7, [500, 300, 200]).reduce((a, b) => a + b), -7);
    assert.deepEqual(allocateProportionally(5, [0, 0]), [3, 2]);
    assert.deepEqual(allocateProportionally(0, [10, 20]), [0, 0]);
  });
  test('margin on selling price', () => {
    assert.equal(marginPct(10000, 8000), 20);
    assert.equal(marginPct(0, 100), 0);
  });
});

describe('units', () => {
  test('parses keypad quantities into base units', () => {
    assert.equal(parseQty('1.5', 'kg'), 1500);
    assert.equal(parseQty('250', 'g'), 250);
    assert.equal(parseQty('0.75', 'L'), 750);
    assert.equal(parseQty('3', 'pcs'), 3);
    assert.ok(Number.isNaN(parseQty('1.5', 'pcs')));
    assert.ok(Number.isNaN(parseQty('', 'kg')));
    assert.ok(Number.isNaN(parseQty('1..2', 'kg')));
  });
  test('formats base quantities', () => {
    assert.equal(formatQty(250, 'weight'), '250 g');
    assert.equal(formatQty(1500, 'weight'), '1.5 kg');
    assert.equal(formatQty(-300, 'weight'), '-300 g');
    assert.equal(formatQty(2000, 'volume'), '2 L');
    assert.equal(formatQty(4, 'piece', 'packet'), '4 pkt');
  });
  test('amount <-> quantity for loose items', () => {
    assert.equal(amountFor(250, 4800, unitFactor('kg')), 1200); // 250 g @ ₹48/kg = ₹12
    assert.equal(qtyForAmount(5000, 4800, 1000), 1042); // ₹50 of sugar @ ₹48/kg ≈ 1.042 kg
    assert.ok(Number.isNaN(qtyForAmount(5000, 0, 1000)));
  });
});

describe('dates (Asia/Kolkata)', () => {
  test('day boundary is IST midnight, not UTC', () => {
    const lateNightIST = Date.UTC(2026, 11, 4, 18, 29); // 23:59 IST on 4 Dec
    const afterMidnightIST = Date.UTC(2026, 11, 4, 18, 31); // 00:01 IST on 5 Dec
    assert.equal(dayKey(lateNightIST), '2026-12-04');
    assert.equal(dayKey(afterMidnightIST), '2026-12-05');
    assert.equal(dayStart('2026-12-05'), Date.UTC(2026, 11, 4, 18, 30));
    assert.equal(startOfDay(afterMidnightIST), dayStart('2026-12-05'));
  });
  test('report ranges', () => {
    const now = Date.UTC(2026, 11, 4, 9, 30); // Fri 4 Dec 15:00 IST
    const today = rangeFor('today', now);
    assert.equal(today.to - today.from, 86400000);
    const week = rangeFor('week', now);
    assert.equal(dayKey(week.from), '2026-11-30'); // Monday
    const month = rangeFor('month', now);
    assert.equal(dayKey(month.from), '2026-12-01');
    const custom = rangeFor('custom', now, { from: '2026-11-01', to: '2026-11-30' });
    assert.equal(dayKey(custom.to), '2026-12-01');
    assert.throws(() => rangeFor('custom', now, { from: '2026-11-30', to: '2026-11-01' }));
  });
  test('days until expiry', () => {
    const now = Date.UTC(2026, 11, 4, 9, 30);
    assert.equal(daysUntil('2026-12-11', now), 7);
    assert.equal(daysUntil('2026-12-03', now), -1);
  });
});

describe('FIFO costing', () => {
  const batches = [
    { id: 2, remaining: 5000, unitCost: 4200, factor: 1000, receivedAt: 200 }, // newer: ₹42/kg
    { id: 1, remaining: 2000, unitCost: 4000, factor: 1000, receivedAt: 100 }, // older: ₹40/kg
  ];
  test('takes oldest batch first and costs exactly', () => {
    const r = allocateFifo(batches, 3000);
    assert.deepEqual(r.allocations, [
      { batchId: 1, qty: 2000, cost: 8000 },
      { batchId: 2, qty: 1000, cost: 4200 },
    ]);
    assert.equal(r.cost, 12200);
    assert.equal(r.shortfall, 0);
    const after = applyAllocations(batches, r.allocations);
    assert.equal(after.find((b) => b.id === 1).remaining, 0);
    assert.equal(after.find((b) => b.id === 2).remaining, 4000);
  });
  test('reports shortfall when selling more than stock', () => {
    const r = allocateFifo(batches, 8000);
    assert.equal(r.shortfall, 1000);
    assert.equal(r.cost, 8000 + 21000);
  });
  test('preferred batch (e.g. expired) goes first', () => {
    const r = allocateFifo(batches, 1000, { preferBatchId: 2 });
    assert.equal(r.allocations[0].batchId, 2);
  });
  test('skips empty batches and rejects bad qty', () => {
    const r = allocateFifo([{ id: 9, remaining: 0, unitCost: 1, factor: 1, receivedAt: 1 }], 5);
    assert.equal(r.shortfall, 5);
    assert.throws(() => allocateFifo(batches, 0));
    assert.throws(() => allocateFifo(batches, 1.5));
  });
  test('next purchase settles deficits and yields cost deltas', () => {
    // Sold 1.5 kg with no stock; provisional cost at ₹40/kg = ₹60
    const deficits = [{ id: 1, qty: 1500, settledQty: 0, provisionalCost: 6000, provisionalSettled: 0, at: 10 }];
    // 1 kg arrives at ₹44/kg: settles 1 kg of the deficit
    const s1 = settleDeficits(deficits, 1000, 4400, 1000);
    assert.equal(s1.remaining, 0);
    assert.deepEqual(s1.settlements[0], { deficitId: 1, qty: 1000, actualCost: 4400, provisionalShare: 4000, delta: 400, closes: false });
    const d1 = applySettlements(deficits, s1.settlements);
    // 10 kg more at ₹44: closes the remaining 500 g, rest becomes a batch
    const s2 = settleDeficits(d1, 10000, 4400, 1000);
    assert.equal(s2.remaining, 9500);
    assert.equal(s2.settlements[0].provisionalShare, 2000); // remainder of provisional
    assert.equal(s2.settlements[0].delta, 200);
    const d2 = applySettlements(d1, s2.settlements);
    assert.equal(d2[0].status, 'SETTLED');
    // total cost of the 1.5 kg ends at the real ₹66
    assert.equal(6000 + 400 + 200, costOf(1500, 4400, 1000));
  });
  test('weighted average cost', () => {
    assert.equal(averageCost(batches, 1000), Math.round(((2000 * 4) + (5000 * 4.2)) / 7000 * 1000));
    assert.equal(averageCost([], 1000), null);
  });
});

describe('stock ledger', () => {
  const mv = (productId, type, qty) => ({ productId, type, qty, at: 1 });
  const ledger = [
    mv(1, MOVEMENT.PURCHASE, 10000),
    mv(1, MOVEMENT.SALE, -2500),
    mv(2, MOVEMENT.PURCHASE, 24),
    mv(1, MOVEMENT.DAMAGE, -500),
    mv(2, MOVEMENT.SALE, -30),
    mv(1, MOVEMENT.RETURN, 250),
    mv(1, MOVEMENT.MANUAL_ADJUSTMENT, -250),
  ];
  test('current stock is the sum of the ledger', () => {
    const s = deriveStock(ledger);
    assert.equal(s.get(1), 7000);
    assert.equal(s.get(2), -6);
    assert.equal(stockOf(ledger, 1), 7000);
  });
  test('ledger and cost layers reconcile, including negative stock', () => {
    assert.ok(reconcile(7000, [{ remaining: 5000 }, { remaining: 2000 }], []).ok);
    assert.ok(reconcile(-6, [{ remaining: 0 }], [{ qty: 6, settledQty: 0, status: 'OPEN' }]).ok);
    assert.ok(!reconcile(5, [{ remaining: 4 }], []).ok);
  });
  test('status flags', () => {
    const p = { lowStock: 2000 };
    assert.equal(stockStatus(p, -1), 'negative');
    assert.equal(stockStatus(p, 0), 'out');
    assert.equal(stockStatus(p, 2000), 'low');
    assert.equal(stockStatus(p, 2001), 'ok');
  });
  test('valuation at cost and sale', () => {
    const v = valuation({ salePrice: 5000 }, 3000, [{ remaining: 3000, unitCost: 4000, factor: 1000 }], 1000);
    assert.deepEqual(v, { costValue: 12000, saleValue: 15000, marginPct: 20 });
  });
});

describe('billing', () => {
  const sugar = { productId: 1, qty: 1042, unitPrice: 4800, factor: 1000, amountOverride: 5000, discount: 0 };
  const dal = { productId: 2, qty: 500, unitPrice: 13000, factor: 1000, discount: 0 }; // ₹65
  const soap = { productId: 3, qty: 3, unitPrice: 3850, factor: 1, discount: 150 }; // ₹115.50 - 1.50
  test('totals, discounts and round-off', () => {
    const b = computeBill([sugar, dal, soap], 1000);
    assert.equal(b.subtotal, 5000 + 6500 + 11550);
    assert.equal(b.lineDiscounts, 150);
    assert.equal(b.rawTotal, 23050 - 150 - 1000);
    assert.equal(b.total, 21900);
    assert.equal(b.roundOff, 0);
    const b2 = computeBill([dal, { ...soap, discount: 0 }]);
    assert.equal(b2.rawTotal, 18050);
    assert.equal(b2.total, 18100);
    assert.equal(b2.roundOff, 50);
  });
  test('rejects discount larger than the bill', () => {
    assert.deepEqual(computeBill([dal], 7000).errors, ['DISCOUNT_TOO_BIG']);
    assert.deepEqual(validateLine({ ...dal, discount: 9000 }), ['DISCOUNT_TOO_BIG']);
    assert.deepEqual(validateLine({ ...dal, qty: 0 }), ['QTY_POSITIVE']);
    assert.deepEqual(validateLine({ ...dal, unitPrice: -1 }), ['PRICE_NON_NEGATIVE']);
  });
  test('line revenues add up to the bill total', () => {
    const b = computeBill([sugar, dal, soap], 1037);
    const rev = lineRevenues(b);
    assert.equal(rev.reduce((a, c) => a + c, 0), b.total);
  });
  test('profit per bill includes later FIFO reconciliation', () => {
    const sale = { id: 7, total: 21900, lines: [{ cogs: 4200 }, { cogs: 5600 }, { cogs: 9000 }] };
    assert.equal(saleProfit(sale).profit, 21900 - 18800);
    const p = saleProfit(sale, [{ saleId: 7, delta: 300 }, { saleId: 8, delta: 999 }]);
    assert.equal(p.cogs, 19100);
    assert.equal(p.profit, 2800);
  });
});

describe('udhaar and supplier ledgers', () => {
  const txns = [
    { id: 1, customerId: 1, type: 'CREDIT_SALE', amount: 50000, at: 1 },
    { id: 2, customerId: 1, type: 'PAYMENT', amount: 20000, at: 2 },
    { id: 3, customerId: 2, type: 'OPENING', amount: 10000, at: 1 },
    { id: 4, customerId: 1, type: 'RETURN_CREDIT', amount: 4500, at: 3 },
    { id: 5, customerId: 1, type: 'CREDIT_SALE', amount: 3000, at: 4 },
    { id: 6, customerId: 1, type: 'SALE_UNDO', amount: 3000, at: 5 },
  ];
  test('balance is derived from entries', () => {
    assert.equal(customerBalance(txns.filter((t) => t.customerId === 1)), 25500);
    const all = customerBalances(txns);
    assert.equal(all.get(1), 25500);
    assert.equal(all.get(2), 10000);
  });
  test('running balance for the statement', () => {
    const rows = withRunningBalance(txns.filter((t) => t.customerId === 1));
    assert.deepEqual(rows.map((r) => r.balance), [50000, 30000, 25500, 28500, 25500]);
  });
  test('rejects unknown types and negative amounts', () => {
    assert.throws(() => customerBalance([{ type: 'GIFT', amount: 1 }]));
    assert.throws(() => customerBalance([{ type: 'PAYMENT', amount: -1 }]));
  });
  test('supplier payable', () => {
    assert.equal(supplierBalance([
      { type: 'PURCHASE', amount: 100000 }, { type: 'PAYMENT', amount: 60000 }, { type: 'RETURN', amount: 5000 },
    ]), 35000);
  });
  test('phone normalisation and WhatsApp link', () => {
    assert.equal(normalizeIndianPhone('98765 43210'), '919876543210');
    assert.equal(normalizeIndianPhone('+91-98765-43210'), '919876543210');
    assert.equal(normalizeIndianPhone('12345'), null);
    assert.ok(whatsappLink('9876543210', 'hi ₹').startsWith('https://wa.me/919876543210?text=hi%20'));
  });
});

describe('reports', () => {
  const sales = [
    { id: 1, at: Date.UTC(2026, 11, 4, 5), status: 'DONE', paymentMode: 'CASH', subtotal: 10000, lineDiscounts: 0, billDiscount: 0, roundOff: 0, total: 10000,
      lines: [{ productId: 1, name: 'A', qty: 1000, revenue: 6000, cogs: 5000 }, { productId: 2, name: 'B', qty: 2, revenue: 4000, cogs: 3000 }] },
    { id: 2, at: Date.UTC(2026, 11, 4, 6), status: 'DONE', paymentMode: 'UDHAAR', subtotal: 5050, lineDiscounts: 0, billDiscount: 0, roundOff: -50, total: 5000,
      lines: [{ productId: 1, name: 'A', qty: 500, revenue: 5000, cogs: 2500 }] },
    { id: 3, at: Date.UTC(2026, 11, 4, 7), status: 'VOIDED', paymentMode: 'UPI', subtotal: 9900, lineDiscounts: 0, billDiscount: 0, roundOff: 0, total: 9900,
      lines: [{ productId: 2, name: 'B', qty: 3, revenue: 9900, cogs: 4500 }] },
  ];
  const adjustments = [{ saleId: 2, lineIndex: 0, delta: 250 }];
  test('summary excludes voided bills and includes reconciliation and returns', () => {
    const s = salesSummary(sales, adjustments, [{ amount: 1000, cost: 800 }]);
    assert.equal(s.billCount, 2);
    assert.equal(s.revenue, 15000);
    assert.equal(s.netRevenue, 14000);
    assert.equal(s.cogs, 5000 + 3000 + 2500 + 250 - 800);
    assert.equal(s.profit, 14000 - 9950);
    assert.deepEqual(s.byMode, { CASH: 10000, UPI: 0, UDHAAR: 5000 });
  });
  test('money in counts udhaar only when collected', () => {
    const s = salesSummary(sales, adjustments);
    const col = udhaarCollected([{ type: 'PAYMENT', mode: 'UPI', amount: 2000 }, { type: 'CREDIT_SALE', amount: 5000 }]);
    const m = moneyIn(s, col);
    assert.equal(m.cash, 10000);
    assert.equal(m.upi, 2000);
    assert.equal(m.udhaarGiven, 5000);
  });
  test('product performance', () => {
    const perf = productPerformance(sales, adjustments);
    const a = perf.find((p) => p.productId === 1);
    assert.equal(a.qty, 1500);
    assert.equal(a.profit, 11000 - 7750);
    assert.equal(perf.find((p) => p.productId === 2).qty, 2);
  });
  test('wastage loss and daily series', () => {
    const w = wastageLoss([
      { type: 'DAMAGE', qty: -1, costPaise: 300 }, { type: 'WASTAGE', qty: -500, costPaise: 2000 }, { type: 'SALE', qty: -1, costPaise: 9 },
    ]);
    assert.equal(w.total, 2300);
    const from = dayStart('2026-12-03');
    const series = dailySeries(sales, adjustments, from, dayStart('2026-12-05'));
    assert.equal(series.length, 2);
    assert.equal(series[1].sales, 15000);
    assert.equal(series[1].profit, 15000 - 10750);
  });
});

describe('fuzzy search', () => {
  const products = [
    { id: 1, name: 'Sugar', hindiName: 'चीनी', keywords: 'chini shakkar', category: 'Staples' },
    { id: 2, name: 'Aashirvaad Atta 5kg', hindiName: 'आटा', keywords: 'atta gehun flour', category: 'Staples' },
    { id: 3, name: 'Toor Dal', hindiName: 'अरहर दाल', keywords: 'arhar tuvar', category: 'Pulses' },
    { id: 4, name: 'Parle-G Biscuit', hindiName: 'पारले जी', keywords: 'biscuit', barcode: '8901719101038', category: 'Biscuits' },
  ];
  const idx = products.map(indexProduct);
  const first = (q) => searchProducts(idx, q)[0]?.id;
  test('English, prefix and Hinglish', () => {
    assert.equal(first('sug'), 1);
    assert.equal(first('chini'), 1);
    assert.equal(first('ata'), 2);
    assert.equal(first('arhar'), 3);
  });
  test('Hindi script', () => {
    assert.equal(first('चीनी'), 1);
    assert.equal(first('दाल'), 3);
  });
  test('typos', () => {
    assert.equal(first('suagr'), 1);
    assert.equal(first('biskit'), 4);
    assert.equal(editDistance('suagr', 'sugar'), 1);
  });
  test('barcode exact match and no false positives', () => {
    assert.equal(first('8901719101038'), 4);
    assert.equal(searchProducts(idx, 'xyzzy').length, 0);
  });
});

describe('CSV', () => {
  test('round-trips quotes, commas and newlines', () => {
    const rows = [['a', 'b,c', 'say "hi"', 'line\nbreak']];
    assert.deepEqual(parseCsv(toCsv(rows)), rows);
  });
  test('neutralises formula injection', () => {
    assert.ok(toCsv([['=HYPERLINK("x")']]).startsWith(`"'=HYPERLINK`));
    assert.ok(toCsv([['-12.5']]).startsWith('-12.5'));
  });
  test('product import maps units and reports bad rows', () => {
    const csv = 'name,unit_type,sell_unit,sale_price,buy_price,opening_stock,low_stock\n' +
      'Sugar,weight,kg,46,40,25,5\n' +
      'Bad,weight,pcs,10,,,\n' +
      ',piece,pcs,5,,,\n' +
      'Oil 1L,volume,l,150,130,12,2\n';
    const { items, errors } = parseProductCsv(csv);
    assert.equal(items.length, 2);
    assert.equal(items[0].openingStock, 25000);
    assert.equal(items[0].product.lowStock, 5000);
    assert.equal(items[1].product.sellUnit, 'L');
    assert.equal(errors.length, 2);
  });
});

describe('validation and pricing', () => {
  test('product rules', () => {
    assert.deepEqual(validateProduct({ name: 'Rice', unitType: 'weight', sellUnit: 'kg', salePrice: 6000, mrp: 6500 }), {});
    const e = validateProduct({ name: '', unitType: 'weight', sellUnit: 'pcs', salePrice: -1 });
    assert.ok(e.name && e.sellUnit && e.salePrice);
    assert.ok(validateProduct({ name: 'X', unitType: 'piece', sellUnit: 'pcs', salePrice: 1100, mrp: 1000 }).salePrice);
  });
  test('suggested sale price keeps usual markup, rounds to rupee, caps at MRP', () => {
    assert.deepEqual(suggestSalePrice({ newBuyPrice: 4400, lastBuyPrice: 4000, currentSalePrice: 4600, mrp: 0 }), { price: 5100, markupPct: 15 });
    assert.equal(suggestSalePrice({ newBuyPrice: 4400, lastBuyPrice: 4000, currentSalePrice: 4600, mrp: 5000 }).price, 5000);
    assert.equal(suggestSalePrice({ newBuyPrice: 1000, defaultMarkupPct: 10 }).price, 1100);
  });
});

describe('payment details on bills', async () => {
  const { isValidUpiId, validateMethod, migrateMethods, resolvePayment, describeChoice } = await import('../js/core/payments.js');
  const methods = [
    { id: 'pp', label: 'PhonePe', upiId: 'sharma@ybl', qr: 'data:image/png;base64,AAAA' },
    { id: 'gp', label: 'GPay', upiId: 'sharma@okhdfcbank', qr: null },
  ];
  test('UPI ID format', () => {
    assert.ok(isValidUpiId('sharma.kirana@okhdfcbank'));
    assert.ok(isValidUpiId('9876543210@ybl'));
    assert.ok(!isValidUpiId('sharma'));
    assert.ok(!isValidUpiId('sharma@'));
    assert.ok(!isValidUpiId('@ybl'));
  });
  test('a method needs a name and a UPI ID or QR', () => {
    assert.equal(validateMethod(methods[0]), '');
    assert.ok(validateMethod({ label: '', upiId: 'a@b' }));
    assert.ok(validateMethod({ label: 'X' }));
    assert.ok(validateMethod({ label: 'X', upiId: 'bad' }));
    assert.equal(validateMethod({ label: 'QR only', qr: 'data:image/jpeg;base64,AA' }), '');
  });
  test('old single UPI ID moves into the list once', () => {
    assert.deepEqual(migrateMethods({ upiId: 'old@upi' }).methods.map((m) => m.upiId), ['old@upi']);
    assert.equal(migrateMethods({ upiId: 'old@upi', paymentMethods: methods }).migrated, false);
    assert.deepEqual(migrateMethods({}).methods, []);
  });
  test('nothing is shared unless chosen; UPI and QR separately', () => {
    assert.equal(resolvePayment(methods, null), null);
    assert.equal(resolvePayment(methods, { methodId: 'gone' }), null);
    assert.deepEqual(resolvePayment(methods, { methodId: 'pp', upi: true, qr: true }), { label: 'PhonePe', upiId: 'sharma@ybl', qr: 'data:image/png;base64,AAAA' });
    assert.deepEqual(resolvePayment(methods, { methodId: 'pp', upi: false, qr: true }).upiId, null);
    assert.equal(resolvePayment(methods, { methodId: 'gp', upi: false, qr: true }), null, 'GPay has no QR, and UPI was turned off');
    assert.equal(describeChoice(resolvePayment(methods, { methodId: 'pp' })), 'UPI + QR');
  });
});

describe('comma decimals from Android keyboards', async () => {
  const { normalizeNumberText } = await import('../js/core/numtext.js');
  test('a comma followed by 1-2 digits is the decimal point', () => {
    assert.equal(toPaise('4,5'), 450);
    assert.equal(toPaise('4,50'), 450);
    assert.equal(toPaise(',5'), 50);
    assert.equal(parseQty('1,5', 'kg'), 1500);
    assert.equal(parseQty('0,25', 'L'), 250);
  });
  test('thousands separators still work (international and Indian)', () => {
    assert.equal(toPaise('1,250'), 125000);
    assert.equal(toPaise('1,25,000'), 12500000);
    assert.equal(toPaise('12,500.75'), 1250075);
    assert.equal(toPaise('₹ 1,250'), 125000);
    assert.equal(parseQty('1,000', 'pcs'), 1000);
  });
  test('ambiguous or broken numbers are rejected, not guessed', () => {
    assert.ok(Number.isNaN(toPaise('4,5,6')));
    assert.ok(Number.isNaN(toPaise('1.250,50')));
    assert.ok(Number.isNaN(toPaise('12,34567')));
    assert.ok(Number.isNaN(parseQty('1,2,3', 'kg')));
    assert.equal(normalizeNumberText(''), null);
  });
});

describe('PIN wrong-try slowdown', () => {

  test('first 4 misses are free, then 30s, doubling, capped at 15 min', () => {
    assert.equal(penaltyMs(1), 0);
    assert.equal(penaltyMs(4), 0);
    assert.equal(penaltyMs(5), 30000);
    assert.equal(penaltyMs(6), 0);
    assert.equal(penaltyMs(10), 60000);
    assert.equal(penaltyMs(15), 120000);
    assert.equal(penaltyMs(50), 15 * 60000);
  });
});
