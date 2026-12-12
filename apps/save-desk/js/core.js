// Pure logic (no DOM): URL validation, yt-dlp JSON → items, quality list, file names and a small PDF writer.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const HOSTS = {
    youtube: ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'],
    instagram: ['instagram.com', 'www.instagram.com']
  };

  /** Finds the first supported link in pasted/shared text. Returns {url, site} or null. */
  function parseLink(text) {
    for (const token of String(text || '').match(/[^\s<>"']+/g) || []) {
      let u;
      try { u = new URL(/^https?:\/\//i.test(token) ? token : 'https://' + token); } catch (e) { continue; }
      const site = Object.keys(HOSTS).find(s => HOSTS[s].includes(u.hostname.toLowerCase()));
      if (!site || u.username || u.password || u.port) continue;
      const path = u.pathname;
      // single videos and posts only: playlists, channels and profiles are not supported
      const ok = u.hostname === 'youtu.be' ? /^\/[\w-]+/.test(path)
        : site === 'youtube' ? (path === '/watch' && u.searchParams.has('v')) || /^\/(shorts|live|embed|clip)\/[\w-]+/.test(path)
          : /^(\/[\w.]+)?\/(p|reel|reels|tv)\/[\w-]+/.test(path) || /^\/share\/[\w/-]+/.test(path);
      if (!ok) continue;
      u.protocol = 'https:';
      return { url: u.href, site };
    }
    return null;
  }

  const bestImage = e => {
    const list = (e.thumbnails || []).filter(t => t && t.url);
    if (!list.length) return e.thumbnail || null;
    return list.reduce((a, b) => ((b.width || 0) * (b.height || 0) >= (a.width || 0) * (a.height || 0) ? b : a)).url;
  };
  const hasVideo = e => (e.formats || []).some(f => f.vcodec !== 'none') || (!e.formats && !!e.url && e.ext === 'mp4');

  /** Normalises `yt-dlp --dump-single-json` output. `item` is the 1-based playlist index used to download one entry. */
  function toMedia(info, site) {
    const isList = info._type === 'playlist' && Array.isArray(info.entries);
    const entries = isList ? info.entries : [info];
    const items = entries.map((e, i) => {
      if (!e) return null;
      const video = site === 'youtube' || hasVideo(e);
      return {
        item: isList ? i + 1 : 0, type: video ? 'video' : 'image', id: e.id || info.id || 'media',
        image: bestImage(e), duration: e.duration || 0,
        // resolution = the shorter side, so a 1080x1920 Short counts as 1080p (matches yt-dlp's `res` sort)
        heights: [...new Set((e.formats || []).filter(f => f.vcodec !== 'none' && f.height).map(f => Math.min(f.height, f.width || f.height)))].sort((a, b) => b - a)
      };
    }).filter(x => x && (x.type === 'video' || x.image));
    return {
      id: info.id || 'media', site,
      title: info.title || info.description || 'Untitled',
      author: info.channel || info.uploader || '',
      items
    };
  }

  const STEPS = [2160, 1440, 1080, 720, 480, 360];
  /** Quality choices for a video, limited to what the source really offers. */
  function qualities(heights) {
    const max = heights && heights.length ? heights[0] : 0;
    const video = STEPS.filter(h => h < max).map(h => ({ id: String(h), label: h === 2160 ? '4K' : h + 'p' }));
    return [{ id: 'best', label: max ? `Best (${max}p)` : 'Best' }, ...video, { id: 'mp3', label: 'MP3' }, { id: 'm4a', label: 'M4A' }];
  }

  function fileName(title, ext) {
    const base = String(title || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    return (base.replace(/^\.+/, '') || 'savedesk') + '.' + ext;
  }

  function duration(s) {
    s = Math.round(s || 0);
    if (!s) return '';
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
  }

  /**
   * Builds a PDF with one JPEG per page (JPEG bytes are embedded as-is, so no quality loss here).
   * pages: [{jpeg: Uint8Array, width, height}] in pixels. layout: 'fit' (page = image) | 'a4'.
   */
  function buildPdf(pages, layout) {
    if (!pages.length) throw new Error('No images to put in the PDF');
    const enc = new TextEncoder(), parts = [], offsets = [];
    let length = 0;
    const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); length += b.length; };
    const obj = (n, body, stream) => {
      offsets[n] = length;
      push(`${n} 0 obj\n${body}\n`);
      if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); }
      push('endobj\n');
    };
    const num = v => Number(v.toFixed(2));
    push('%PDF-1.4\n');
    push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    const pageId = i => 3 + i * 3;
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => pageId(i) + ' 0 R').join(' ')}] >>`);
    pages.forEach((p, i) => {
      let pw, ph, w, h;
      if (layout === 'a4') {
        const landscape = p.width > p.height;
        pw = landscape ? 841.89 : 595.28; ph = landscape ? 595.28 : 841.89;
        const s = Math.min(pw / p.width, ph / p.height);
        w = p.width * s; h = p.height * s;
      } else { pw = w = p.width * 0.75; ph = h = p.height * 0.75; }
      const id = pageId(i), content = `q ${num(w)} 0 0 ${num(h)} ${num((pw - w) / 2)} ${num((ph - h) / 2)} cm /Im0 Do Q`;
      obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(pw)} ${num(ph)}] /Resources << /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
      obj(id + 1, `<< /Length ${content.length} >>`, content);
      obj(id + 2, `<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>`, p.jpeg);
    });
    const count = 3 + pages.length * 3, xref = length;
    push(`xref\n0 ${count}\n0000000000 65535 f \n`);
    for (let n = 1; n < count; n++) push(String(offsets[n]).padStart(10, '0') + ' 00000 n \n');
    push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const out = new Uint8Array(length);
    let at = 0;
    for (const b of parts) { out.set(b, at); at += b.length; }
    return out;
  }

  /** Turns yt-dlp's error dump into one readable sentence. */
  function friendlyError(raw, site) {
    const s = String((raw && raw.message) || raw || 'Something went wrong');
    if (/login|logged-in|empty media response|rate-limit|restricted video/i.test(s) && site === 'instagram')
      return 'Instagram wants a signed-in session for this post. In the Android app, sign in under Settings and try again.';
    if (/sign in to confirm|not a bot/i.test(s)) return 'YouTube is challenging this network. Try again later or switch between Wi-Fi and mobile data.';
    if (/private video|is private/i.test(s)) return 'This content is private.';
    if (/unable to (download|resolve)|getaddrinfo|timed out|network/i.test(s)) return 'Network problem. Check the connection and retry.';
    const line = s.split('\n').reverse().find(l => l.startsWith('ERROR:')) || s.split('\n')[0];
    return line.replace(/^ERROR:\s*/, '').slice(0, 220);
  }

  return { parseLink, toMedia, qualities, fileName, duration, buildPdf, friendlyError };
});
