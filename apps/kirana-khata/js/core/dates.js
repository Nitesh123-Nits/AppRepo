// All business days are Asia/Kolkata days ending at local midnight.
// India has no DST, so a fixed +05:30 offset is exact and keeps these functions pure.

export const IST_OFFSET_MS = 330 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

const pad = (n) => String(n).padStart(2, '0');

/** Epoch ms -> 'YYYY-MM-DD' in IST */
export function dayKey(ms) {
  const d = new Date(ms + IST_OFFSET_MS);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** 'YYYY-MM-DD' -> epoch ms of IST midnight that starts that day */
export function dayStart(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d) - IST_OFFSET_MS;
}

export function startOfDay(ms) {
  return Math.floor((ms + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;
}

export function addDays(ms, n) {
  return ms + n * DAY_MS;
}

/** Half-open range [from, to) for a report preset, in epoch ms. */
export function rangeFor(preset, now = Date.now(), custom = {}) {
  const today = startOfDay(now);
  switch (preset) {
    case 'today':
      return { from: today, to: addDays(today, 1) };
    case 'yesterday':
      return { from: addDays(today, -1), to: today };
    case 'week': {
      // Week starts Monday (IST)
      const dow = new Date(today + IST_OFFSET_MS).getUTCDay(); // 0 = Sunday
      const back = (dow + 6) % 7;
      return { from: addDays(today, -back), to: addDays(today, 1) };
    }
    case 'month': {
      const d = new Date(today + IST_OFFSET_MS);
      const from = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - IST_OFFSET_MS;
      return { from, to: addDays(today, 1) };
    }
    case 'last30':
      return { from: addDays(today, -29), to: addDays(today, 1) };
    case 'custom': {
      if (!custom.from || !custom.to) throw new Error('Custom range needs from and to');
      const from = dayStart(custom.from);
      const to = addDays(dayStart(custom.to), 1);
      if (to <= from) throw new Error('End date is before start date');
      return { from, to };
    }
    default:
      throw new Error(`Unknown range: ${preset}`);
  }
}

/** Every day key in [from, to) */
export function daysInRange(from, to) {
  const out = [];
  for (let t = startOfDay(from); t < to; t = addDays(t, 1)) out.push(dayKey(t));
  return out;
}

const dtFmt = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true,
});
const dFmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' });
const tFmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true });

export const formatDateTime = (ms) => dtFmt.format(ms);
export const formatDate = (ms) => dFmt.format(ms);
export const formatTime = (ms) => tFmt.format(ms);

/** Days from now until an expiry day key (negative when already expired). */
export function daysUntil(expiryKey, now = Date.now()) {
  if (!expiryKey) return Infinity;
  return Math.round((dayStart(expiryKey) - startOfDay(now)) / DAY_MS);
}
