// Two implementations of one interface: the Android plugin (on-device yt-dlp) and the Java web server.
(function () {
  'use strict';
  const read = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const cap = window.Capacitor;

  if (cap && cap.isNativePlatform && cap.isNativePlatform()) {
    const plugin = cap.Plugins.SaveDesk;
    window.Backend = {
      native: true,
      plugin,
      info: async url => JSON.parse((await plugin.info({ url })).json),
      download: (url, quality, item, id) => plugin.download({ url, quality, item, id }),
      cancel: id => plugin.cancel({ id }),
      /** Downloads images to the app cache and returns same-origin URLs, so <img> and canvas can read them. */
      images: async urls => (await plugin.fetchImages({ urls })).paths.map(p => cap.convertFileSrc(p)),
      saveImage: (src, name, remote) => plugin.saveImage({ url: remote, name }),
      savePdf: async (bytes, name) => {
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        return plugin.savePdf({ base64: btoa(bin), name });
      }
    };
    return;
  }

  const base = () => read('sd.server').trim().replace(/\/+$/, '');
  const api = (path, params) => {
    const q = new URLSearchParams(params);
    if (read('sd.token')) q.set('token', read('sd.token'));
    return `${base()}/api/${path}?${q}`;
  };
  const get = async (path, params) => {
    let r;
    try { r = await fetch(api(path, params)); } catch (e) { throw new Error('Cannot reach the SaveDesk server. Start it and check Settings.'); }
    if (r.status === 404 && path !== 'health') throw new Error('No SaveDesk server here. Run it and set its address in Settings, or use the Android app.');
    if (!r.ok) throw new Error(await r.text() || 'Server error ' + r.status);
    return r;
  };
  const save = (blobOrUrl, name) => {
    const a = document.createElement('a');
    const url = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
    a.href = url; a.download = name || ''; document.body.appendChild(a); a.click(); a.remove();
    if (typeof blobOrUrl !== 'string') setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  window.Backend = {
    native: false,
    health: () => get('health', {}),
    info: async url => (await get('info', { url })).json(),
    download: async (url, quality, item) => {
      const r = await get('download', { url, quality, item });
      const name = decodeURIComponent((r.headers.get('Content-Disposition') || '').split("filename*=UTF-8''")[1] || 'video');
      save(await r.blob(), name);
      return { name };
    },
    cancel: async () => {},
    images: async urls => Promise.all(urls.map(async src => URL.createObjectURL(await (await get('image', { src })).blob()))),
    saveImage: async (src, name) => { save(src, name); return { name }; },
    savePdf: async (bytes, name) => { save(new Blob([bytes], { type: 'application/pdf' }), name); return { name }; }
  };
})();
