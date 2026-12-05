// Demo data: 30 common kirana items, 3 suppliers, 4 udhaar customers and three weeks of
// realistic activity, all created through the real use cases so the ledger is consistent.

import * as repo from '../data/repos.js';
import { createProduct } from './catalog.js';
import { parseSize } from '../core/variants.js';
import { addSupplier, recordPurchase, paySupplier } from './purchases.js';
import { checkout } from './sales.js';
import { addCustomer, receivePayment, customerReturn } from './credit.js';
import { adjustStock } from './inventory.js';
import { unitFactor } from '../core/units.js';
import { startOfDay, addDays, dayKey } from '../core/dates.js';
import { amountFor } from '../core/units.js';

const R = (rupees) => Math.round(rupees * 100);

// name, hindi, category, unitType, sellUnit, sale ₹, mrp ₹, buy ₹, lowStock (sell units), keywords, gst, stock (sell units), shelf-life days
const ITEMS = [
  ['Aashirvaad Atta 5kg', 'आशीर्वाद आटा 5kg', 'Atta & Flour', 'piece', 'pcs', 285, 299, 262, 4, 'atta gehun flour', 5, 20, 120],
  ['Loose Chakki Atta', 'चक्की आटा', 'Atta & Flour', 'weight', 'kg', 38, null, 32, 10, 'atta gehun loose', null, 60, 60],
  ['Besan', 'बेसन', 'Atta & Flour', 'weight', 'kg', 95, null, 80, 3, 'gram flour chana', null, 15, 90],
  ['Basmati Rice', 'बासमती चावल', 'Rice', 'weight', 'kg', 110, null, 95, 5, 'chawal basmati', null, 30, 365],
  ['Sona Masoori Rice', 'सोना मसूरी चावल', 'Rice', 'weight', 'kg', 62, null, 54, 10, 'chawal', null, 50, 365],
  ['Toor Dal', 'अरहर दाल', 'Dal & Pulses', 'weight', 'kg', 160, null, 142, 5, 'arhar tuvar dal', null, 25, 240],
  ['Moong Dal', 'मूंग दाल', 'Dal & Pulses', 'weight', 'kg', 130, null, 114, 3, 'moong dal', null, 15, 240],
  ['Chana Dal', 'चना दाल', 'Dal & Pulses', 'weight', 'kg', 95, null, 82, 3, 'chana dal', null, 15, 240],
  ['Masoor Dal', 'मसूर दाल', 'Dal & Pulses', 'weight', 'kg', 105, null, 90, 3, 'masoor lentil', null, 12, 240],
  ['Sugar', 'चीनी', 'Staples', 'weight', 'kg', 46, null, 41, 10, 'chini shakkar', null, 50, 365],
  ['Poha', 'पोहा', 'Staples', 'weight', 'kg', 60, null, 50, 3, 'chivda flattened rice', null, 10, 120],
  ['Tata Salt 1kg', 'टाटा नमक', 'Staples', 'piece', 'packet', 28, 28, 24, 10, 'namak salt', null, 40, 500],
  ['Fortune Soyabean Oil 500 ml', 'फॉर्च्यून सोयाबीन तेल 500 ml', 'Oil & Ghee', 'piece', 'pcs', 75, 82, 68, 6, 'tel oil refined', 5, 24, 270],
  ['Fortune Soyabean Oil 1 L', 'फॉर्च्यून सोयाबीन तेल 1 L', 'Oil & Ghee', 'piece', 'pcs', 140, 155, 128, 6, 'tel oil refined', 5, 24, 270],
  ['Fortune Soyabean Oil 5 L', 'फॉर्च्यून सोयाबीन तेल 5 L', 'Oil & Ghee', 'piece', 'pcs', 660, 725, 615, 2, 'tel oil refined', 5, 6, 270],
  ['Kachi Ghani Mustard Oil (loose)', 'सरसों तेल (खुला)', 'Oil & Ghee', 'volume', 'L', 170, null, 150, 5, 'sarson tel mustard', null, 30, 180],
  ['Amul Ghee 200 ml', 'अमूल घी 200 ml', 'Oil & Ghee', 'piece', 'pcs', 140, 145, 129, 3, 'ghee desi', 12, 12, 270],
  ['Amul Ghee 500 ml', 'अमूल घी 500 ml', 'Oil & Ghee', 'piece', 'pcs', 330, 340, 305, 3, 'ghee desi', 12, 24, 270],
  ['Amul Ghee 1 L', 'अमूल घी 1 L', 'Oil & Ghee', 'piece', 'pcs', 650, 675, 605, 2, 'ghee desi', 12, 6, 270],
  ['Dabur Honey 250 g', 'डाबर शहद 250 g', 'Staples', 'piece', 'pcs', 115, 125, 100, 3, 'shahad madhu honey', 5, 10, 540],
  ['Dabur Honey 500 g', 'डाबर शहद 500 g', 'Staples', 'piece', 'pcs', 215, 235, 190, 2, 'shahad madhu honey', 5, 6, 540],
  ['Amul Taaza Milk 500 ml', 'अमूल ताज़ा दूध 500 ml', 'Dairy', 'piece', 'pcs', 28, 28, 26, 10, 'doodh milk', null, 6, 2],
  ['Amul Taaza Milk 1 L', 'अमूल ताज़ा दूध 1 L', 'Dairy', 'piece', 'pcs', 56, 56, 52, 6, 'doodh milk', null, 4, 2],
  ['Eggs', 'अंडे', 'Dairy', 'piece', 'pcs', 7, null, 5.8, 30, 'anda egg', null, 60, 14],
  ['Bread', 'ब्रेड', 'Bakery', 'piece', 'packet', 45, 45, 38, 5, 'double roti pav', null, 8, 4],
  ['Parle-G 80g', 'पारले-जी', 'Biscuits', 'piece', 'packet', 10, 10, 8.5, 24, 'biscuit glucose', 18, 96, 180],
  ['Britannia Good Day', 'गुड डे', 'Biscuits', 'piece', 'packet', 30, 30, 25.5, 12, 'biscuit cookies', 18, 36, 180],
  ['Maggi Noodles 70g', 'मैगी', 'Snacks', 'piece', 'packet', 15, 15, 12.8, 24, 'noodles', 18, 30, 270],
  ['Kurkure 40g', 'कुरकुरे', 'Snacks', 'piece', 'packet', 20, 20, 17, 12, 'namkeen chips', 18, 8, 120],
  ['Lifebuoy Soap', 'लाइफबॉय साबुन', 'Personal Care', 'piece', 'pcs', 38, 40, 33, 10, 'sabun soap', 18, 40, 730],
  ['Lux Soap', 'लक्स साबुन', 'Personal Care', 'piece', 'pcs', 45, 48, 39, 8, 'sabun soap', 18, 30, 730],
  ['Colgate 100g', 'कोलगेट', 'Personal Care', 'piece', 'pcs', 60, 62, 52, 6, 'toothpaste manjan', 18, 20, 730],
  ['Surf Excel 1kg', 'सर्फ एक्सेल', 'Household', 'piece', 'packet', 140, 145, 126, 4, 'detergent washing powder', 18, 15, 730],
  ['Vim Bar', 'विम बार', 'Household', 'piece', 'pcs', 10, 10, 8.3, 12, 'bartan dishwash', 18, 48, 730],
  ['Tata Tea Premium 250g', 'टाटा चाय', 'Beverages', 'piece', 'packet', 140, 150, 124, 5, 'chai patti tea', 5, 20, 365],
  ['Haldi Powder', 'हल्दी पाउडर', 'Spices', 'weight', 'kg', 280, null, 230, 1, 'haldi turmeric masala', null, 5, 365],
  ['Red Chilli Powder', 'लाल मिर्च पाउडर', 'Spices', 'weight', 'kg', 320, null, 270, 1, 'mirch lal masala', null, 5, 365],
];

// Typical quantities a customer asks for, in base units
const LOOSE_QTY = [250, 250, 500, 500, 500, 1000, 1000, 2000];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @param {{now?: number, days?: number, onProgress?: (pct:number)=>void}} opts
 */
export async function seedDemo({ now = Date.now(), days = 21, onProgress = () => {} } = {}) {
  const rand = rng(42);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const today = startOfDay(now);
  const start = addDays(today, -days);
  const at = (dayOffset, hour, minute = 0) => start + dayOffset * 86400000 + (hour * 60 + minute) * 60000;

  // Packing units for the demo (bags vary in weight; cartons have a carton rate)
const BAG50 = { id: 'bag50', kind: 'bag', label: 'Bag 50kg', qty: 50000, variable: true, salePrice: null };
const DEMO_PACKS = {
  'Loose Chakki Atta': [BAG50], 'Sona Masoori Rice': [BAG50], 'Basmati Rice': [{ ...BAG50, id: 'bag25', label: 'Bag 25kg', qty: 25000 }], Sugar: [BAG50],
  'Parle-G 80g': [{ id: 'ctn', kind: 'carton', label: 'Carton', qty: 48, variable: false, salePrice: R(450) }],
  'Maggi Noodles 70g': [{ id: 'ctn', kind: 'carton', label: 'Carton', qty: 96, variable: false, salePrice: R(1380) }],
  'Britannia Good Day': [{ id: 'ctn', kind: 'carton', label: 'Carton', qty: 24, variable: false, salePrice: null }],
  Eggs: [{ id: 'tray', kind: 'crate', label: 'Tray', qty: 30, variable: false, salePrice: R(200) }],
  'Kachi Ghani Mustard Oil (loose)': [{ id: 'tin15', kind: 'tin', label: 'Tin 15L', qty: 15000, variable: false, salePrice: R(2450) }],
};

  const ids = [];
  for (const it of ITEMS) {
    const [name, hindiName, category, unitType, sellUnit, sale, mrp, buy, low, keywords, gst] = it;
    const f = unitFactor(sellUnit);
    // "Amul Ghee 500 ml" → family "Amul Ghee", size 500 ml (demo items sold in several sizes)
    const sm = name.match(/^(Fortune Soyabean Oil|Amul Ghee|Dabur Honey|Amul Taaza Milk) (\S+ \S+)$/);
    const fam = sm ? { family: sm[1], familyHindi: hindiName.replace(/ \S+ \S+$/, ''), size: parseSize(sm[2]) } : {};
    ids.push(await createProduct({ ...fam,
      name, hindiName, category, unitType, sellUnit, salePrice: R(sale), mrp: mrp == null ? null : R(mrp),
      lastBuyPrice: null, gstPct: gst, lowStock: low * f, keywords, active: true, packs: DEMO_PACKS[name] ?? [],
      barcode: unitType === 'piece' ? `89000000${String(ids.length + 1).padStart(5, '0')}` : null,
    }, start - 3600000));
  }
  const products = await Promise.all(ids.map((id) => repo.products.get(id)));
  const byName = (n) => products.find((p) => p.name.startsWith(n));

  const sup = [
    await addSupplier({ name: 'Sharma Traders', phone: '9876500011', notes: 'Atta, rice, dal, sugar' }),
    await addSupplier({ name: 'Gupta FMCG Distributors', phone: '9876500022', notes: 'Packaged goods, soap, biscuits' }),
    await addSupplier({ name: 'Anand Dairy', phone: '9876500033', notes: 'Milk, bread, eggs daily' }),
  ];
  const supplierFor = (p) => (['Dairy', 'Bakery'].includes(p.category) ? sup[2] : ['Atta & Flour', 'Rice', 'Dal & Pulses', 'Staples', 'Spices', 'Oil & Ghee'].includes(p.category) && p.unitType !== 'piece' ? sup[0] : sup[1]);

  const customers = [
    await addCustomer({ name: 'Ramesh Yadav', phone: '9876511111', at: start - 3600000 }),
    await addCustomer({ name: 'Sunita Devi', phone: '9876522222', openingBalance: R(350), at: start - 3600000 }),
    await addCustomer({ name: 'Mohd. Salim', phone: '9876533333', at: start - 3600000 }),
    await addCustomer({ name: 'Pooja Verma', phone: '9876544444', at: start - 3600000 }),
  ];

  // Build a timeline of events and replay it in order so FIFO sees the real sequence.
  const events = [];
  const purchase = (day, hour, items, paidRatio, invoiceNo) => {
    const groups = new Map();
    for (const [p, qtySell, buy, shelf] of items) {
      const s = supplierFor(p);
      if (!groups.has(s)) groups.set(s, []);
      const expiry = shelf ? dayKey(addDays(at(day, hour), shelf)) : null;
      groups.get(s).push({ productId: p.id, qty: Math.round(qtySell * unitFactor(p.sellUnit)), unitCost: R(buy), expiry, batchNo: `B${day}${hour}` });
    }
    for (const [supplierId, lines] of groups) {
      events.push({ t: at(day, hour), run: async () => {
        const total = lines.reduce((s, l) => s + amountFor(l.qty, l.unitCost, unitFactor(products.find((p) => p.id === l.productId).sellUnit)), 0);
        const paid = Math.round((total * paidRatio) / 100) * 100;
        await recordPurchase({ supplierId, at: at(day, hour), invoiceNo: `${invoiceNo}-${supplierId}`, lines, amountPaid: paid, payMode: 'UPI' });
      } });
    }
  };

  // Opening stock purchase
  // Maggi and Kurkure start short on purpose: the demo shows selling into negative stock,
  // and the Maggi restock later shows FIFO cost reconciliation.
  const short = (name) => name.startsWith('Kurkure') || name.startsWith('Maggi');
  purchase(0, 8, ITEMS.map((it, i) => [products[i], short(it[0]) ? it[11] : it[11] * 2, it[7], it[12]]), 0.6, 'INV-OPEN');
  // Restocks: dairy every 2 days, fast movers mid-way with price rises
  for (let d = 2; d < days; d += 2) {
    purchase(d, 7, [
      [byName('Amul Taaza'), 8, 26, 2], [byName('Bread'), 6, 38, 4], [byName('Eggs'), 30, 5.8, 14],
    ], 1, `DAIRY-${d}`);
  }
  purchase(10, 9, [
    [byName('Sugar'), 50, 42.5, 365], [byName('Loose Chakki'), 50, 33, 60], [byName('Toor Dal'), 25, 148, 240],
    [byName('Parle-G'), 96, 8.5, 180], [byName('Sona Masoori'), 50, 54, 365], [byName('Lifebuoy'), 24, 33, 730],
  ], 0.5, 'INV-R1');
  // Maggi runs out and is sold into negative, then this restock reconciles the cost
  purchase(days - 3, 9, [[byName('Maggi'), 48, 13.2, 270], [byName('Fortune Soyabean Oil 1 L'), 24, 131, 270]], 0, 'INV-R2');

  // Daily sales
  const weights = products.map((p) => (p.name === 'Maggi Noodles 70g' ? 8 : ['Amul Taaza Milk 500 ml', 'Bread', 'Eggs', 'Parle-G 80g', 'Sugar', 'Loose Chakki Atta'].includes(p.name) ? 5 : p.category === 'Spices' || p.family ? 1 : 2));
  const totalW = weights.reduce((a, b) => a + b, 0);
  const weightedPick = () => {
    let r = rand() * totalW;
    for (let i = 0; i < products.length; i++) { r -= weights[i]; if (r <= 0) return products[i]; }
    return products.at(-1);
  };
  for (let d = 0; d <= days; d++) {
    const bills = d === days ? 6 : 8 + Math.floor(rand() * 7);
    for (let b = 0; b < bills; b++) {
      const hour = 8 + Math.floor(rand() * (d === days ? Math.max(1, new Date(now + 19800000).getUTCHours() - 8) : 13));
      const t = at(d, hour, Math.floor(rand() * 60));
      if (t >= now) continue;
      const n = 1 + Math.floor(rand() * 4);
      const chosen = new Map();
      for (let k = 0; k < n; k++) { const p = weightedPick(); chosen.set(p.id, p); }
      const lines = [...chosen.values()].map((p) => {
        const loose = p.unitType !== 'piece';
        const qty = loose ? pick(LOOSE_QTY) : p.name.startsWith('Eggs') ? pick([6, 6, 6, 12]) : pick([1, 1, 1, 1, 2, 2, 3]);
        return { productId: p.id, qty, unitPrice: p.salePrice, factor: unitFactor(p.sellUnit), discount: 0 };
      });
      const r = rand();
      const mode = r < 0.62 ? 'CASH' : r < 0.9 ? 'UPI' : 'UDHAAR';
      events.push({ t, run: () => checkout({ lines, paymentMode: mode, customerId: mode === 'UDHAAR' ? pick(customers) : null, at: t }) });
    }
  }

  // Udhaar payments, a damage, an expiry write-off, a customer return, a supplier payment
  events.push({ t: at(9, 19), run: () => receivePayment({ customerId: customers[0], amount: R(200), mode: 'CASH', at: at(9, 19) }) });
  events.push({ t: at(15, 18), run: () => receivePayment({ customerId: customers[1], amount: R(300), mode: 'UPI', at: at(15, 18) }) });
  events.push({ t: at(18, 19), run: () => receivePayment({ customerId: customers[2], amount: R(250), mode: 'CASH', at: at(18, 19) }) });
  events.push({ t: at(days - 1, 20), run: () => receivePayment({ customerId: customers[3], amount: R(400), mode: 'UPI', at: at(days - 1, 20) }) });
  events.push({ t: at(6, 11), run: () => adjustStock({ productId: byName('Eggs').id, delta: -4, reason: 'DAMAGE', note: 'Tray dropped', at: at(6, 11) }) });
  events.push({ t: at(12, 20), run: () => adjustStock({ productId: byName('Bread').id, delta: -2, reason: 'EXPIRED', at: at(12, 20) }).catch(() => {}) });
  events.push({ t: at(14, 12), run: () => customerReturn({ productId: byName('Lux').id, qty: 1, amount: R(45), refundMode: 'CASH', at: at(14, 12) }) });
  events.push({ t: at(16, 10), run: () => paySupplier({ supplierId: sup[0], amount: R(3000), mode: 'UPI', at: at(16, 10), note: 'Part payment' }) });

  events.sort((a, b) => a.t - b.t);
  for (let i = 0; i < events.length; i++) {
    await events[i].run();
    if (i % 10 === 0) onProgress(Math.round((i / events.length) * 100));
  }
  await repo.settings.set('lastSale', null);
  await repo.settings.set('demo', true);
  onProgress(100);
  return { products: ids.length, events: events.length };
}
