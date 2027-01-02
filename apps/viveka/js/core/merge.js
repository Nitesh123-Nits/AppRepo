/** Joins what this device knows with what the server sent. Nothing is ever lost: records are added, and the newer edit wins. */
export function mergeRecords(mine, theirs) {
  const map = new Map(mine.map(r => [r.id, r]));
  for (const r of theirs) { const o = map.get(r.id); if (!o || (r.updated ?? r.at) > (o.updated ?? o.at)) map.set(r.id, r); }
  return [...map.values()];
}
const earliest = (a = {}, b = {}) => { const out = { ...b }; for (const [k, v] of Object.entries(a)) if (!(k in out) || v < out[k]) out[k] = v; return out; };
export function mergeLearning(a = {}, b = {}) {
  const passed = { ...b.passed };
  for (const [k, v] of Object.entries(a.passed ?? {})) if (!passed[k] || v.score > passed[k].score) passed[k] = v;
  const daily = { ...b.daily };
  for (const [day, plan] of Object.entries(a.daily ?? {})) daily[day] = daily[day] ? { ...daily[day], done: { ...daily[day].done, ...plan.done } } : plan;
  const saved = { ...b.saved };
  for (const [k, v] of Object.entries(a.saved ?? {})) if (!saved[k] || v.at > saved[k].at) saved[k] = v;
  const keep = Object.keys(daily).sort().slice(-90);
  return { lessons: earliest(a.lessons, b.lessons), passed, daily: Object.fromEntries(keep.map(k => [k, daily[k]])), saved };
}
