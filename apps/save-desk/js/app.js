(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const B = window.Backend;
  const store = {
    get: k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked: setting lasts for this visit */ } }
  };
  const jobs = new Map();
  let current = null, toastTimer;

  const el = (tag, props, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter(Boolean));
    return node;
  };
  const toast = msg => {
    $('toast').textContent = msg; $('toast').className = 'on';
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').className = ''; }, 4000);
  };
  const busy = (button, work) => async () => {
    button.disabled = true;
    try { await work(); } finally { button.disabled = false; }
  };

  async function lookup() {
    const link = Core.parseLink($('url').value);
    if (!link) return toast('That is not a YouTube or Instagram link');
    current = null;
    $('go').disabled = true;
    $('result').replaceChildren(el('p', { className: 'loading', textContent: B.native ? 'Reading the link… the first run takes longer' : 'Reading the link…' }));
    try {
      const media = Core.toMedia(await B.info(link.url), link.site);
      if (!media.items.length) throw new Error('Nothing downloadable was found in this post');
      current = { media, url: link.url };
      await render();
    } catch (e) {
      $('result').replaceChildren(el('p', { className: 'error', textContent: Core.friendlyError(e, link.site) }));
    } finally { $('go').disabled = false; }
  }

  async function render() {
    const { media, url } = current;
    const card = el('article', { className: 'card' },
      el('h2', { textContent: media.title.slice(0, 140) }),
      el('p', { className: 'muted', textContent: media.author }));
    $('result').replaceChildren(card);

    // Instagram/YouTube CDNs block hot-linking, so previews are fetched through the backend.
    const posters = media.items.filter(i => i.image);
    let local = [];
    try { local = await B.images(posters.map(i => i.image)); } catch (e) { toast('Previews could not be loaded'); }
    posters.forEach((it, i) => { it.local = local[i]; });

    if (media.items.length === 1 && media.items[0].type === 'video') {
      const it = media.items[0];
      if (it.local) card.append(el('img', { className: 'hero', src: it.local, alt: '' }));
      if (it.duration) card.append(el('p', { className: 'muted', textContent: Core.duration(it.duration) }));
      card.append(videoActions(url, it, media.title));
      return;
    }

    const images = media.items.filter(i => i.type === 'image' && i.local);
    const grid = el('div', { className: 'grid' });
    media.items.forEach((it, index) => {
      const tile = el('div', { className: 'tile' }, it.local && el('img', { src: it.local, alt: `Slide ${index + 1}` }));
      if (it.type === 'image') {
        it.check = el('input', { type: 'checkbox', checked: true });
        const save = el('button', { className: 'ghost', textContent: 'Save' });
        save.onclick = busy(save, () => saveImage(it, media, index));
        tile.append(el('label', {}, it.check, ` ${index + 1}`), save);
      } else {
        const b = el('button', { textContent: 'Video ↓' });
        b.onclick = () => startDownload(url, 'best', it.item, `${media.title} ${index + 1}`);
        tile.append(el('span', { textContent: `${index + 1} · video` }), b);
      }
      grid.append(tile);
    });
    card.append(grid);

    if (images.length) {
      const pdf = el('button', { textContent: 'Make PDF from selected' });
      pdf.onclick = busy(pdf, () => makePdf(images.filter(i => i.check.checked).map(i => i.local), media.title));
      const all = el('button', { className: 'ghost', textContent: 'Save all images' });
      all.onclick = busy(all, async () => {
        for (const it of images.filter(i => i.check.checked)) await saveImage(it, media, media.items.indexOf(it));
      });
      card.append(el('div', { className: 'row' }, pdf, all));
    }
  }

  function videoActions(url, item, title) {
    const select = el('select', { ariaLabel: 'Quality' }, ...Core.qualities(item.heights).map(q => el('option', { value: q.id, textContent: q.label })));
    const button = el('button', { textContent: 'Download' });
    button.onclick = () => startDownload(url, select.value, item.item, title);
    return el('div', { className: 'row' }, select, button);
  }

  async function startDownload(url, quality, item, title) {
    const id = 'job' + Date.now();
    const label = el('span', { textContent: title.slice(0, 60) });
    const state = el('span', { className: 'muted', textContent: B.native ? 'Starting…' : 'Server is preparing the file…' });
    const bar = el('progress', { max: 100 });
    const cancel = el('button', { className: 'ghost', textContent: 'Cancel', hidden: !B.native });
    const row = el('div', { className: 'card job' }, label, state, bar, cancel);
    cancel.onclick = () => B.cancel(id);
    $('jobs').prepend(row);
    jobs.set(id, { bar, state });
    try {
      const done = await B.download(url, quality, item, id);
      bar.value = 100;
      state.textContent = 'Saved ' + (done.name || '');
    } catch (e) {
      bar.remove();
      state.textContent = Core.friendlyError(e, Core.parseLink(url).site);
      state.className = 'error';
    } finally { jobs.delete(id); cancel.remove(); }
  }

  async function saveImage(it, media, index) {
    try {
      await B.saveImage(it.local, Core.fileName(`${media.author} ${media.id} ${index + 1}`, 'jpg'), it.image);
      toast('Image saved');
    } catch (e) { toast(Core.friendlyError(e)); }
  }

  /** Re-encodes any image (webp, png, heic where supported) to the JPEG the PDF embeds. */
  async function toJpeg(src) {
    const img = new Image();
    img.src = src;
    await img.decode();
    const scale = Math.min(1, 3000 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = el('canvas', { width: Math.round(img.naturalWidth * scale), height: Math.round(img.naturalHeight * scale) });
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((ok, fail) => canvas.toBlob(b => (b ? ok(b) : fail(new Error('Could not convert image'))), 'image/jpeg', 0.92));
    return { jpeg: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height };
  }

  async function makePdf(sources, title) {
    if (!sources.length) return toast('Select at least one image');
    try {
      const pages = [];
      for (const src of sources) pages.push(await toJpeg(src));   // sequential keeps memory flat
      const name = Core.fileName(title, 'pdf');
      await B.savePdf(Core.buildPdf(pages, $('layout').value), name);
      toast(`Saved ${name} (${pages.length} pages)`);
    } catch (e) { toast(Core.friendlyError(e)); }
  }

  $('form').onsubmit = e => { e.preventDefault(); lookup(); };
  $('paste').onclick = async () => {
    try { $('url').value = await navigator.clipboard.readText(); lookup(); } catch (e) { toast('Long-press the box and paste'); }
  };
  $('files').onchange = async () => {
    const urls = [...$('files').files].map(f => URL.createObjectURL(f));
    await makePdf(urls, 'images ' + new Date().toISOString().slice(0, 10));
    urls.forEach(URL.revokeObjectURL);
    $('files').value = '';
  };
  $('layout').value = store.get('sd.layout') || 'fit';
  $('layout').onchange = () => store.set('sd.layout', $('layout').value);

  if (B.native) {
    $('nativeSettings').hidden = false;
    const plugin = B.plugin;
    plugin.addListener('progress', p => {
      const job = jobs.get(p.id);
      if (!job) return;
      if (p.percent >= 0) job.bar.value = p.percent;
      job.state.textContent = p.line.startsWith('[Merger]') ? 'Merging video and audio…' : p.percent >= 0 ? `${Math.round(p.percent)}%` : 'Working…';
    });
    const shared = text => {
      const link = Core.parseLink(text);
      if (link) { $('url').value = link.url; lookup(); }
    };
    plugin.addListener('shared', p => shared(p.text));
    plugin.getSharedText().then(p => shared(p.text));
    const status = () => plugin.status().then(s => {
      $('engine').textContent = `Engine ${s.version || 'bundled'} · Instagram ${s.instagram ? 'signed in' : 'not signed in'}`;
      $('login').hidden = s.instagram; $('logout').hidden = !s.instagram;
    });
    status();
    $('settings').addEventListener('toggle', status);
    $('update').onclick = busy($('update'), async () => {
      try { toast((await plugin.update()).updated ? 'Engine updated' : 'Already up to date'); } catch (e) { toast(Core.friendlyError(e)); }
      await status();
    });
    $('login').onclick = () => plugin.instagramLogin().then(status);
    $('logout').onclick = () => plugin.instagramLogout().then(status);
  } else {
    $('webSettings').hidden = false;
    for (const k of ['server', 'token']) {
      $(k).value = store.get('sd.' + k);
      $(k).onchange = () => { store.set('sd.' + k, $(k).value.trim()); check(); };
    }
    const check = () => B.health().then(() => { $('notice').hidden = true; }, () => {
      $('notice').hidden = false;
      $('notice').textContent = 'No download server found. Link downloads need the SaveDesk server or the Android app. Images → PDF works without either.';
    });
    check();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
