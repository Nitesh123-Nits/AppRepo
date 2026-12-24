// One foil-stamped line drawing per cover, as SVG path data in a 100x100 box. Web and Android draw the same paths.
const f = n => +n.toFixed(2), pol = (cx, cy, r, a) => [f(cx + r * Math.cos(a * Math.PI / 180)), f(cy + r * Math.sin(a * Math.PI / 180))];
const circle = (x, y, r) => `M${f(x - r)} ${f(y)}A${r} ${r} 0 1 1 ${f(x + r)} ${f(y)}A${r} ${r} 0 1 1 ${f(x - r)} ${f(y)}Z`;
const line = (...p) => 'M' + p.map(q => q.map(f).join(' ')).join('L');
const poly = (...p) => line(...p) + 'Z';
const rect = (x, y, w, h) => poly([x, y], [x + w, y], [x + w, y + h], [x, y + h]);
const ngon = (cx, cy, r, n, rot = 0) => poly(...Array.from({ length: n }, (_, i) => pol(cx, cy, r, rot + i * 360 / n)));
const range = n => Array.from({ length: n }, (_, i) => i);
const branch = (x, y, len, a, d) => { const [u, v] = pol(x, y, len, a); return line([x, y], [u, v]) + (d ? branch(u, v, len * .72, a - 26, d - 1) + branch(u, v, len * .72, a + 26, d - 1) : ''); };
const ell = (y, rx = 32, ry = 9) => `M${50 - rx} ${y}A${rx} ${ry} 0 1 1 ${50 + rx} ${y}A${rx} ${ry} 0 1 1 ${50 - rx} ${y}Z`;
const low = y => `M18 ${y}A32 9 0 0 0 82 ${y}`;
export const motifs = {
  'pragmatic-programmer': [40, 30, 20, 10].map(r => circle(50, 50, r)).join('') + line([4, 96], [50, 50]) + line([50, 50], [41, 52]) + line([50, 50], [48, 59]),
  'ddia': ell(22) + low(40) + low(59) + low(78) + line([18, 22], [18, 78]) + line([82, 22], [82, 78]),
  'clean-code': range(6).map(i => rect(12 + i * 6.4, 12 + i * 6.4, 76 - i * 12.8, 76 - i * 12.8)).join(''),
  'mythical-man-month': range(8).flatMap(i => range(i).map(j => line(pol(50, 50, 40, i * 45 - 90), pol(50, 50, 40, j * 45 - 90)))).join(''),
  'refactoring': range(9).map(i => ngon(50, 50, 44 * .84 ** i, 4, 45 + i * 10)).join(''),
  'legacy-code': rect(10, 14, 33, 72) + rect(57, 14, 33, 72) + range(6).map(i => line([36, 22 + i * 11], [64, 28 + i * 11])).join(''),
  'hard-parts': range(3).map(i => { const [dx, dy] = pol(0, 0, 9, 30 + i * 120), p = a => { const q = pol(50 + dx, 50 + dy, 34, a); return q; }; const s = 30 + i * 120; return poly([50 + dx, 50 + dy], p(s - 60), p(s), p(s + 60)); }).join(''),
  'database-internals': rect(38, 10, 24, 12) + [10, 38, 66].map(x => rect(x, 44, 24, 12) + line([50, 22], [x + 12, 44])).join('') + range(6).map(i => rect(5 + i * 15.2, 78, 11, 11) + line([22 + Math.floor(i / 2) * 28, 56], [10.5 + i * 15.2, 78])).join(''),
  'staff-engineer': range(6).map(i => line([10 + i * 13.3, 88], [10 + i * 13.3, 88 - (i + 1) * 12.6], [23.3 + i * 13.3, 88 - (i + 1) * 12.6], [23.3 + i * 13.3, 88])).join(''),
  'extreme-ownership': range(6).map(i => line([14, 38 + i * 11], [50, 14 + i * 11], [86, 38 + i * 11])).join(''),
  'philosophy-software-design': line([8, 20], [92, 20]) + range(5).map(i => line([18 + i * 7, 20], [18 + i * 7, 88 - i * 13], [82 - i * 7, 88 - i * 13], [82 - i * 7, 20])).join(''),
  'why-programs-fail': range(7).map(i => { const a = -90 + 62 * (1 - i / 6), x = 12 + i * 12.6, [u, v] = pol(x, 82, 46, a), [dx, dy] = pol(0, 0, 5, a + 90); return poly([x, 82], [u, v], [u + dx, v + dy], [x + dx, 82 + dy]); }).join('') + line([6, 87], [98, 87]),
  'code-complete': range(6).map(r => range(4).map(c => { const x = Math.max(10, 10 + c * 26.7 - (r % 2 ? 13.3 : 0)), e = Math.min(90, 10 + (c + 1) * 26.7 - (r % 2 ? 13.3 : 0)); return e - x > 2 ? rect(x, 13 + r * 12.6, e - x, 10.4) + '' : ''; }).join('')).join(''),
  'clrs': branch(50, 94, 27, -90, 5),
  'c-programming-language': range(3).map(i => { const y = 14 + i * 28, x = 8 + i * 12; return rect(x, y, 40, 16) + line([x + 26, y], [x + 26, y + 16]) + (i < 2 ? `M${x + 33} ${y + 8}L${x + 54} ${y + 8}L${x + 54} ${y + 36}L${x + 52} ${y + 36}` : circle(x + 33, y + 8, 2.4)); }).join(''),
  'taocp-1': rect(6, 19, 88, 54.4) + line([60.4, 19], [60.4, 73.4]) + line([60.4, 52.6], [94, 52.6]) + line([73.2, 52.6], [73.2, 73.4]) + line([60.4, 60.5], [73.2, 60.5]) + 'M6 73.4A54.4 54.4 0 0 1 60.4 19A33.6 33.6 0 0 1 94 52.6A20.8 20.8 0 0 1 73.2 73.4A12.8 12.8 0 0 1 60.4 60.5A8 8 0 0 1 68.3 52.6',
  'building-microservices': [[50, 50], ...range(6).map(i => pol(50, 50, 29, 30 + i * 60))].map(([x, y]) => ngon(x, y, 15.4, 6, 30 + 60)).join(''),
  'sicp': circle(50, 50, 42) + 'M50 8A21 21 0 0 1 50 50A21 21 0 0 0 50 92' + circle(50, 29, 12) + circle(50, 71, 12) + circle(50, 29, 5) + circle(50, 71, 5),
  'peopleware': range(9).map(i => circle(...pol(50, 50, 28, i * 40), 14)).join(''),
  'design-patterns': range(5).flatMap(r => range(5 - r).flatMap(c => { const s = 17, h = s * .866, x = 7.5 + r * s / 2 + c * s, y = 86 - r * h; return [poly([x, y], [x + s, y], [x + s / 2, y - h]), circle(x + s / 2, y - h / 3, 2.6)]; })).join(''),
};
