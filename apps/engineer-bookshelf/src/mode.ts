import { useEffect, useState } from 'react';

export type Mode = 'light' | 'dark';
const KEY = 'engineer-bookshelf-mode'; // also read in index.html, before the first paint
const device = matchMedia('(prefers-color-scheme: dark)');

const deviceMode = (): Mode => (device.matches ? 'dark' : 'light');

/** What to remember: nothing when the choice matches the device, so that the page follows the device again. */
const toRemember = (chosen: Mode, onDevice: Mode): Mode | null => (chosen === onDevice ? null : chosen);

function current(): Mode {
  const { mode, theme } = document.documentElement.dataset; // theme is set by claude.ai around the preview page
  const set = mode ?? theme;
  return set === 'light' || set === 'dark' ? set : deviceMode();
}

function choose(next: Mode) {
  const root = document.documentElement;
  delete root.dataset.mode;
  const keep = toRemember(next, current());
  if (keep) root.dataset.mode = keep;
  try { if (keep) localStorage.setItem(KEY, keep); else localStorage.removeItem(KEY); } catch { /* the choice lasts for this visit */ }
}

function paintBrowserBar() {
  const colour = current() === 'dark' ? '#0d1512' : '#f8f6f0';
  document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]').forEach(m => { m.content = colour; });
}

export function useMode(): [Mode, () => void] {
  const [mode, setMode] = useState(current);
  useEffect(() => {
    const refresh = () => setMode(current());
    device.addEventListener('change', refresh);
    const attributes = new MutationObserver(refresh);
    attributes.observe(document.documentElement, { attributeFilter: ['data-mode', 'data-theme'] });
    return () => { device.removeEventListener('change', refresh); attributes.disconnect(); };
  }, []);
  useEffect(paintBrowserBar, [mode]);
  return [mode, () => choose(mode === 'dark' ? 'light' : 'dark')];
}
