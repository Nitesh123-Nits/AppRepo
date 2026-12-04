// Normalise typed numbers. Many Android keyboards put a comma on the decimal key, so "4,5" means
// 4.5, while "1,250" and "1,25,000" are thousands separators (international and Indian grouping).

/**
 * Returns a plain "1234.56" string, or null when the text is not a valid number.
 * Rules: with both "," and ".", commas are grouping. With commas only, one comma followed by
 * 1–2 digits is a decimal point; otherwise commas must form valid 3-digit (or Indian 2-2-3) groups.
 */
export function normalizeNumberText(input) {
  let s = String(input ?? '').trim().replace(/[₹\s]/g, '');
  if (s === '') return null;
  if (s.includes(',') && s.includes('.')) {
    if (s.indexOf(',') > s.indexOf('.')) return null; // "1.250,50" style is not used in India
    if (!/^\d{1,3}((,\d{2})*,\d{3})?\.?\d*$|^\d{1,3}(,\d{3})+\.?\d*$/.test(s)) return null;
    s = s.replace(/,/g, '');
  } else if (s.includes(',')) {
    const parts = s.split(',');
    if (parts.length === 2 && /^\d*$/.test(parts[0]) && /^\d{1,2}$/.test(parts[1])) s = `${parts[0] || '0'}.${parts[1]}`;
    else if (/^\d{1,3}(,\d{3})+$/.test(s) || /^\d{1,2}(,\d{2})*,\d{3}$/.test(s)) s = s.replace(/,/g, '');
    else return null;
  }
  if (!/^\d*\.?\d*$/.test(s) || s === '.') return null;
  return s;
}
