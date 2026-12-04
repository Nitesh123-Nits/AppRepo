import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { buildImagePdf, A4 } from '../js/core/pdf.js';
import { numberToIndianWords, amountInWords } from '../js/core/money.js';
import { gstBreakup } from '../js/core/billing.js';

const fakeJpeg = (n = 64) => { const b = new Uint8Array(n); b[0] = 0xff; b[1] = 0xd8; b[n - 2] = 0xff; b[n - 1] = 0xd9; return b; };
const latin1 = (bytes) => Buffer.from(bytes).toString('latin1');

describe('PDF writer', () => {
  test('valid structure with correct xref offsets and page count', () => {
    const pdf = buildImagePdf([{ jpeg: fakeJpeg(), width: 1240, height: 1754 }, { jpeg: fakeJpeg(100), width: 1240, height: 1754 }], { title: 'Invoice 7 (test)', createdAt: 0 });
    const s = latin1(pdf);
    assert.ok(s.startsWith('%PDF-1.4\n'));
    assert.ok(s.trimEnd().endsWith('%%EOF'));
    assert.match(s, /\/Count 2 /);
    assert.match(s, /\/Title \(Invoice 7 \\\(test\\\)\)/);
    assert.match(s, new RegExp(`/MediaBox \\[0 0 ${A4.width.toFixed(2)} ${A4.height.toFixed(2)}\\]`));
    const startxref = Number(s.match(/startxref\n(\d+)/)[1]);
    assert.equal(s.slice(startxref, startxref + 4), 'xref');
    const entries = s.slice(startxref).split('\n').slice(3).filter((l) => / 00000 n $/.test(l));
    assert.equal(entries.length, 3 + 2 * 3);
    entries.forEach((e, i) => {
      const off = Number(e.slice(0, 10));
      assert.equal(s.slice(off, off + `${i + 1} 0 obj`.length), `${i + 1} 0 obj`, `object ${i + 1} offset`);
    });
    // image stream length matches the JPEG size
    assert.match(s, /\/Length 100 >>\nstream\n/);
  });
  test('rejects empty input and non-JPEG pages', () => {
    assert.throws(() => buildImagePdf([]));
    assert.throws(() => buildImagePdf([{ jpeg: new Uint8Array([1, 2, 3]), width: 1, height: 1 }]));
  });
});

describe('amount in words (Indian system)', () => {
  test('numbers', () => {
    assert.equal(numberToIndianWords(0), 'Zero');
    assert.equal(numberToIndianWords(15), 'Fifteen');
    assert.equal(numberToIndianWords(341), 'Three Hundred Forty One');
    assert.equal(numberToIndianWords(100000), 'One Lakh');
    assert.equal(numberToIndianWords(12345678), 'One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight');
    assert.equal(numberToIndianWords(1000000000), 'One Hundred Crore');
  });
  test('rupees and paise', () => {
    assert.equal(amountInWords(34100), 'Rupees Three Hundred Forty One Only');
    assert.equal(amountInWords(34150), 'Rupees Three Hundred Forty One and Fifty Paise Only');
    assert.throws(() => amountInWords(-1));
  });
});

describe('GST breakup (prices include GST)', () => {
  test('splits by rate, spreads bill discount, skips untaxed lines', () => {
    const sale = {
      billDiscount: 1000,
      lines: [
        { net: 11800, gstPct: 18 }, // biscuits
        { net: 10500, gstPct: 5 }, // atta
        { net: 4600, gstPct: null }, // loose sugar
      ],
    };
    const g = gstBreakup(sale);
    assert.deepEqual(g.map((r) => r.rate), [5, 18]);
    const shareOf18 = Math.round(1000 * 11800 / 26900);
    const v18 = 11800 - shareOf18;
    assert.equal(g[1].value, v18);
    assert.equal(g[1].taxable, Math.round(v18 * 100 / 118));
    assert.equal(g[1].taxable + g[1].tax, g[1].value);
  });
  test('no GST lines gives an empty breakup', () => {
    assert.deepEqual(gstBreakup({ billDiscount: 0, lines: [{ net: 500, gstPct: 0 }] }), []);
  });
});
