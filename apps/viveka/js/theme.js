// Runs before the first paint, so that the page never flashes in the wrong theme.
try { const t = localStorage.getItem('viveka.theme'); if (t === 'dark' || t === 'light') document.documentElement.dataset.theme = t; } catch {}
