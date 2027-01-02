export const PASS = 0.8;
/** A level is complete when its assessment is passed and its assignment is handed in. Lessons help but are not required. */
export function roadmapState(levels, { passed = {}, lessons = {}, assignments = new Set() }) {
  let open = true;
  return levels.map(level => {
    const tested = Boolean(passed[level.id]), assigned = assignments.has(level.id), done = tested && assigned;
    const read = level.lessons.filter(l => lessons[l.id]).length;
    const state = done ? 'done' : open ? 'current' : 'ahead';
    if (!done) open = false;
    return { level, state, tested, assigned, read, score: passed[level.id]?.score ?? null };
  });
}
