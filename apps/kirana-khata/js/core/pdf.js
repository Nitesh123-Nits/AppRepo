// Minimal PDF writer: one full-page JPEG image per page. Pure (bytes in, bytes out), no library.
// Rendering the invoice to an image first keeps Hindi (Devanagari) text exact without embedding fonts.

export const A4 = Object.freeze({ width: 595.28, height: 841.89 }); // points

const enc = new TextEncoder();

/** PDF literal string with (, ), \ escaped and non-ASCII dropped (metadata only). */
function pdfString(s) {
  return `(${String(s ?? '').replace(/[^\x20-\x7e]/g, '').replace(/([\\()])/g, '\\$1')})`;
}

function pdfDate(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `D:${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
}

/**
 * @param {{jpeg: Uint8Array, width: number, height: number}[]} pages  JPEG bytes and pixel size
 * @param {{title?: string, author?: string, createdAt?: number, pageSize?: {width:number,height:number}}} meta
 * @returns {Uint8Array} a complete PDF file
 */
export function buildImagePdf(pages, { title = '', author = '', createdAt = Date.now(), pageSize = A4 } = {}) {
  if (!pages.length) throw new Error('PDF needs at least one page');
  const chunks = [];
  const offsets = [];
  let length = 0;
  const push = (data) => {
    const bytes = typeof data === 'string' ? enc.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  // Object numbering: 1 catalog, 2 pages, 3 info, then 3 objects per page (page, image, content).
  const pageObj = (i) => 4 + i * 3;
  const total = 3 + pages.length * 3;
  const begin = (n) => { offsets[n] = length; push(`${n} 0 obj\n`); };
  const end = () => push('\nendobj\n');

  push('%PDF-1.4\n');
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])); // binary marker so tools treat the file as binary

  begin(1); push('<< /Type /Catalog /Pages 2 0 R >>'); end();
  begin(2); push(`<< /Type /Pages /Kids [${pages.map((_, i) => `${pageObj(i)} 0 R`).join(' ')}] /Count ${pages.length} >>`); end();
  begin(3); push(`<< /Title ${pdfString(title)} /Author ${pdfString(author)} /Producer (Kirana Khata) /CreationDate (${pdfDate(createdAt)}) >>`); end();

  const W = pageSize.width.toFixed(2);
  const H = pageSize.height.toFixed(2);
  pages.forEach((pg, i) => {
    if (!(pg.jpeg?.length > 2 && pg.jpeg[0] === 0xff && pg.jpeg[1] === 0xd8)) throw new Error(`Page ${i + 1} is not a JPEG`);
    const p = pageObj(i);
    begin(p);
    push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im${i} ${p + 1} 0 R >> /ProcSet [/PDF /ImageC] >> /Contents ${p + 2} 0 R >>`);
    end();
    begin(p + 1);
    push(`<< /Type /XObject /Subtype /Image /Width ${pg.width} /Height ${pg.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpeg.length} >>\nstream\n`);
    push(pg.jpeg);
    push('\nendstream');
    end();
    const content = `q ${W} 0 0 ${H} 0 0 cm /Im${i} Do Q`;
    begin(p + 2);
    push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    end();
  });

  const xref = length;
  push(`xref\n0 ${total + 1}\n0000000000 65535 f \n`);
  for (let n = 1; n <= total; n++) push(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${total + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
