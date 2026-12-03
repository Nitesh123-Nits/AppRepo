/* Today — daily command center */
const GH = 'https://nitesh123-nits.github.io/';
const DEFAULT_LINKS = [
  ['Ledger', '📒', GH + 'AppRepo/ledger/'], ['Prod Diary', '🔥', GH + 'AppRepo/prod-diary/'], ['Wealth OS', '💎', GH + 'AppRepo/wealth-os/'], ['nk.books', '📚', GH + 'AppRepo/storefront/admin.html'],
  ['Daily Task', '✅', GH + 'DailytaskApp/'], ['DevAscent', '🧗', GH + 'devascent/'], ['JobHub', '💼', GH + 'Job-Hub/'], ['Devstop', '📰', GH + 'Devstop/'],
  ['DevTube', '🎓', GH + 'DevTube/'], ['FunTube', '🎉', GH + 'FunTube/'], ['Bhakti Tube', '🪔', GH + 'Bhaktitube/'], ['Portfolio', '🧑‍💻', GH + 'Nitesh-kumar-sah/'],
  ['LeetCode', '🧩', 'https://leetcode.com/problemset/'], ['GitHub', '🐙', 'https://github.com/Nitesh123-Nits'],
].map(([name, emoji, url]) => ({ id: uid(), name, emoji, url }));
const DEFAULT_HABITS = [['Workout', '🏃'], ['Read 20m', '📖'], ['DSA', '🧩'], ['No junk', '🥗'], ['Sleep by 11', '🌙'], ['Water 3L', '💧']].map(([name, emoji]) => ({ id: uid(), name, emoji }));

const store = makeStore('today.v1', { name: 'nk', tasks: {}, habits: DEFAULT_HABITS, habitLog: {}, checkins: {}, dsaDone: {}, dsaSkip: {}, focus: {}, links: DEFAULT_LINKS, timer: null });
let S = store.load();
const save = () => { store.save(S); render(); };

const MOODS = ['😞', '😕', '😐', '🙂', '😄'], ENERGY = ['🪫', '😴', '⚡', '🔋', '🚀'];
const THOUGHTS = [
  'Ship the boring version first. Clever can come later, if it is still needed.',
  'One hard thing before noon makes the rest of the day easy.',
  'You do not rise to your goals; you fall to your systems. Fix the system.',
  'Write it down. Memory is a cache, not a database.',
  'The best engineers ask "what happens when this fails?" before "how fast is it?".',
  'Small, daily, compounding. That applies to code, money and health.',
  'Say the uncomfortable thing in the design review, not in the postmortem.',
  'Rest is part of the work. A tired mind writes the bugs you debug tomorrow.',
  'If you explained it to a junior and they understood, you understand it.',
  'Protect your mornings. Meetings expand to fill whatever time you give them.',
  'Measure before you optimise. Guesses are expensive in production.',
  'Call your parents. No sprint is more important.',
  'Progress over perfection. A merged PR beats a perfect branch.',
  'Every incident is free training, if you write down what you learned.',
  'Spend less than you earn, invest the gap, and let time do the heavy lifting.',
  'Your future self is a real person. Do them a favour today.',
  'Clarity is kindness: in code, in emails, in conversations.',
  'Do fewer things, better. Three priorities is a plan; ten is a wish list.',
  'Learn the fundamentals deeply. Frameworks change; trade-offs do not.',
  'Be the engineer people are relieved to see in an incident channel.',
  'A walk solves more design problems than another hour staring at the screen.',
];

/* ---------- helpers ---------- */
const T = () => (S.tasks[today()] = S.tasks[today()] || []);
function habitStreak(id) { let d = S.habitLog[today()]?.[id] ? today() : addDays(today(), -1), n = 0; while (S.habitLog[d]?.[id]) { n++; d = addDays(d, -1); } return n; }
function dsaToday() {
  const left = DSA.filter(p => !S.dsaDone[p[0]]);
  if (!left.length) return null;
  const day = Math.floor(new Date(today() + 'T00:00') / 864e5);
  return left[(day + (S.dsaSkip[today()] || 0)) % left.length];
}
function greeting() { const h = new Date().getHours(); return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }

/* ---------- focus timer ---------- */
let tick = null;
const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function timerState() { return S.timer || { total: 25 * 60, left: 25 * 60, endAt: null }; }
function drawTimer() {
  const t = timerState(), left = t.endAt ? Math.max(0, (t.endAt - Date.now()) / 1000) : t.left;
  $('#timer').textContent = fmt(Math.ceil(left));
  $('#tStart').textContent = t.endAt ? '⏸ Pause' : left < t.total ? '▶ Resume' : '▶ Start';
  document.title = t.endAt ? `${fmt(Math.ceil(left))} · Today` : 'Today — Daily Command Center';
  if (t.endAt && left <= 0) finishTimer();
}
function finishTimer() {
  const t = timerState(), mins = Math.round(t.total / 60);
  if (t.total >= 15 * 60) S.focus[today()] = (S.focus[today()] || 0) + mins;
  S.timer = { total: t.total, left: t.total, endAt: null };
  clearInterval(tick); tick = null; save();
  navigator.vibrate?.([200, 100, 200]); toast(t.total >= 15 * 60 ? `🎉 ${mins} focus minutes logged` : 'Break over — back to it');
}
function startPause() {
  const t = timerState();
  if (t.endAt) { S.timer = { ...t, left: Math.max(0, (t.endAt - Date.now()) / 1000), endAt: null }; clearInterval(tick); tick = null; }
  else { S.timer = { ...t, endAt: Date.now() + t.left * 1000 }; runTick(); }
  store.save(S); drawTimer();
}
function runTick() { clearInterval(tick); tick = setInterval(drawTimer, 500); }
function setMinutes(m) { S.timer = { total: m * 60, left: m * 60, endAt: null }; clearInterval(tick); tick = null; store.save(S); drawTimer(); $$('[data-min]').forEach(c => c.classList.toggle('acc', +c.dataset.min === m)); }

/* ---------- sheets ---------- */
function habitsSheet() {
  const rows = () => S.habits.map((h, i) => `<div class="row" style="margin-bottom:8px"><input name="e${i}" value="${esc(h.emoji)}" style="width:58px;text-align:center"><input name="n${i}" value="${esc(h.name)}"><button type="button" class="btn sm danger" data-rm="${i}">✕</button></div>`).join('');
  const sh = sheet('Edit habits', `<div id="hrows">${rows()}</div><button type="button" class="btn sm" id="hadd">+ Add habit</button>`, {
    onSubmit: d => {
      S.habits = S.habits.map((h, i) => ({ ...h, emoji: d['e' + i] || '✨', name: (d['n' + i] || '').trim() })).filter(h => h.name);
      save(); toast('Habits updated');
    },
  });
  const bind = () => $$('[data-rm]', sh).forEach(b => b.onclick = () => { collect(); S.habits.splice(+b.dataset.rm, 1); $('#hrows', sh).innerHTML = rows(); bind(); });
  const collect = () => { const f = Object.fromEntries(new FormData($('form', sh))); S.habits = S.habits.map((h, i) => ({ ...h, emoji: f['e' + i] ?? h.emoji, name: f['n' + i] ?? h.name })); };
  $('#hadd', sh).onclick = () => { collect(); S.habits.push({ id: uid(), name: 'New habit', emoji: '✨' }); $('#hrows', sh).innerHTML = rows(); bind(); };
  bind();
}
function linkForm(l = {}) {
  sheet(l.id ? 'Edit link' : 'Add app / link', `
    <div class="frow" style="grid-template-columns:80px 1fr"><label class="f"><span>Icon</span><input name="emoji" value="${esc(l.emoji || '🔗')}" maxlength="4" style="text-align:center"></label>
    <label class="f"><span>Name *</span><input name="name" required value="${esc(l.name)}"></label></div>
    <label class="f"><span>URL *</span><input name="url" required value="${esc(l.url)}" placeholder="../my-app/ or https://…"></label>
    <p class="muted small">Tip: use <code>../repo-name/index.html</code> for your other GitHub Pages apps.</p>`, {
    onSubmit: d => {
      const o = { id: l.id || uid(), name: d.name.trim(), emoji: d.emoji || '🔗', url: d.url.trim() };
      if (l.id) S.links = S.links.map(x => x.id === l.id ? o : x); else S.links.push(o);
      save();
    },
    onDelete: l.id ? () => { S.links = S.links.filter(x => x.id !== l.id); save(); } : null,
  });
}
function manageLinks() {
  const sh = sheet('Manage links', S.links.map((l, i) => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)"><span style="font-size:20px">${esc(l.emoji)}</span><span style="flex:1" class="bold">${esc(l.name)}</span><button type="button" class="btn sm" data-up="${i}" ${i ? '' : 'disabled'}>↑</button><button type="button" class="btn sm" data-ed="${l.id}">Edit</button></div>`).join(''), { closeText: 'Done' });
  $$('[data-up]', sh).forEach(b => b.onclick = () => { const i = +b.dataset.up; [S.links[i - 1], S.links[i]] = [S.links[i], S.links[i - 1]]; save(); manageLinks(); });
  $$('[data-ed]', sh).forEach(b => b.onclick = () => linkForm(S.links.find(l => l.id === b.dataset.ed)));
}
function settingsSheet() {
  const sh = backupSheet('today', store, () => S, d => { S = d; save(); }, `<label class="f" style="margin:6px 0 0"><span>Your name</span><input id="nameIn" value="${esc(S.name)}"></label>`);
  $('#nameIn', sh).onchange = e => { S.name = e.target.value.trim() || 'friend'; save(); };
}

/* ---------- render ---------- */
function render() {
  const now = new Date();
  $('#dateLine').textContent = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  $('#hello').textContent = `${greeting()}, ${S.name} 👋`;
  const tasks = T(), done = tasks.filter(t => t.done).length;
  $('#dayProg').textContent = tasks.length ? `${done} of ${tasks.length} priorities done${done === tasks.length ? ' — great day! 🎉' : ''}` : 'Set up to 3 priorities to make today count.';
  $('#dayBar').style.width = tasks.length ? (done / tasks.length * 100) + '%' : '0';
  const ci = S.checkins[today()] || {};
  $('#mood').innerHTML = MOODS.map((m, i) => `<button class="${ci.mood === i + 1 ? 'on' : ''}" data-mood="${i + 1}">${m}</button>`).join('');
  $('#energy').innerHTML = ENERGY.map((m, i) => `<button class="${ci.energy === i + 1 ? 'on' : ''}" data-energy="${i + 1}">${m}</button>`).join('');
  if (document.activeElement !== $('#sleep')) $('#sleep').value = ci.sleep ?? '';
  $('#tasks').innerHTML = tasks.map(t => `<div class="task ${t.done ? 'done' : ''}"><div class="ck" data-tk="${t.id}">${t.done ? '✓' : ''}</div><div class="tx">${esc(t.text)}</div><button class="x" data-tdel="${t.id}">✕</button></div>`).join('') || '<div class="muted small">No priorities yet.</div>';
  const y = (S.tasks[addDays(today(), -1)] || []).filter(t => !t.done && !tasks.some(x => x.text === t.text));
  const carry = $('#btnCarry'); carry.style.display = y.length ? '' : 'none'; carry.textContent = `↪ Carry ${y.length} from yesterday`;
  const hl = S.habitLog[today()] || {};
  $('#habits').innerHTML = S.habits.map(h => { const st = habitStreak(h.id); return `<div class="habit ${hl[h.id] ? 'on' : ''}" data-hb="${h.id}"><span class="he">${esc(h.emoji)}</span><span class="hn">${esc(h.name)}</span><span class="tiny muted">${st ? '🔥 ' + st : '—'}</span></div>`; }).join('') || '<span class="muted small">Add a habit with Edit.</span>';
  const p = dsaToday(), solved = Object.keys(S.dsaDone).length;
  $('#dsaProg').textContent = `${solved}/${DSA.length} solved`;
  $('#dsa').innerHTML = p ? `<div class="row between" style="align-items:flex-start"><div><div class="bold" style="font-size:17px">${esc(p[1])}</div><div class="chips" style="margin-top:6px"><span class="chip ${p[2] === 'Easy' ? 'ok' : p[2] === 'Medium' ? 'warn' : 'bad'}">${p[2]}</span><span class="chip acc">${esc(p[3])}</span></div></div><span style="font-size:30px">🧩</span></div>
    <div class="row" style="margin-top:14px"><a class="btn primary" style="flex:2" href="https://leetcode.com/problems/${p[0]}/" target="_blank" rel="noopener">Open on LeetCode ↗</a><button class="btn" style="flex:1" data-solve="${p[0]}">✓ Solved</button><button class="btn" data-skip>Skip</button></div>
    <div class="bar" style="margin-top:14px"><i style="width:${solved / DSA.length * 100}%"></i></div>` : '<div class="bold">🏆 All problems solved. Time for mock interviews.</div>';
  $('#focusToday').textContent = `${S.focus[today()] || 0} focus minutes today`;
  drawTimer();
  // cross-app snapshot (same origin)
  const led = peek('ledger.v1'), pd = peek('prodDiary.v1'), w = peek('wealth.v1');
  const cards = [];
  if (led?.entries) { const last = led.entries.map(e => e.date).sort().at(-1); const ago = last ? Math.round((new Date(today()) - new Date(last)) / 864e5) : null; cards.push(`<a class="card stat" href="../ledger/index.html" style="color:inherit;margin:0"><div class="k">📒 Ledger</div><div class="v" style="font-size:18px">${led.entries.length} wins</div><div class="muted tiny">${ago === null ? 'none yet' : ago === 0 ? 'logged today ✓' : `last ${ago}d ago`}</div></a>`); }
  if (pd?.incidents) { const open = pd.incidents.filter(i => i.status !== 'Resolved').length; cards.push(`<a class="card stat" href="../prod-diary/index.html" style="color:inherit;margin:0"><div class="k">🔥 Prod Diary</div><div class="v ${open ? 'warn-t' : ''}" style="font-size:18px">${open} open</div><div class="muted tiny">${pd.incidents.length} logged</div></a>`); }
  if (w?.txns) { const m = monthKey(), sp = w.txns.filter(t => t.kind === 'expense' && monthKey(t.date) === m).reduce((s, t) => s + t.amount, 0); cards.push(`<a class="card stat" href="../wealth-os/index.html" style="color:inherit;margin:0"><div class="k">💎 Spent this month</div><div class="v" style="font-size:18px;${w.settings?.hide ? 'filter:blur(7px)' : ''}">${inrShort(sp)}</div><div class="muted tiny">tap to open</div></a>`); }
  $('#fromApps').innerHTML = cards.length ? `<h2 class="sec">From your apps</h2><div class="grid ${cards.length === 1 ? '' : cards.length === 2 ? 'g2' : 'g3'}">${cards.join('')}</div>` : '';
  $('#quote').textContent = THOUGHTS[Math.floor(new Date(today() + 'T00:00') / 864e5) % THOUGHTS.length];
  const tile = l => `<a href="${esc(l.url)}" ${/^https?:/.test(l.url) ? 'target="_blank" rel="noopener"' : ''}><span class="le">${esc(l.emoji)}</span>${esc(l.name)}</a>`;
  $('#launchMini').innerHTML = S.links.slice(0, 8).map(tile).join('');
  $('#launchAll').innerHTML = S.links.map(tile).join('');
  renderWeek();
}
function renderWeek() {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today(), -6 + i));
  const fm = days.map(d => S.focus[d] || 0), maxF = Math.max(60, ...fm);
  const tDone = days.reduce((s, d) => s + (S.tasks[d] || []).filter(t => t.done).length, 0), tAll = days.reduce((s, d) => s + (S.tasks[d] || []).length, 0);
  const habitsHit = days.reduce((s, d) => s + Object.values(S.habitLog[d] || {}).filter(Boolean).length, 0);
  $('#wkStats').innerHTML = `<div class="card stat"><div class="k">Focus</div><div class="v">${(fm.reduce((a, b) => a + b, 0) / 60).toFixed(1)}h</div></div><div class="card stat"><div class="k">Priorities</div><div class="v">${tAll ? Math.round(tDone / tAll * 100) : 0}%</div></div><div class="card stat"><div class="k">Habit ticks</div><div class="v">${habitsHit}</div></div>`;
  $('#wkRows').innerHTML = days.slice().reverse().map(d => { const c = S.checkins[d] || {}, ts = S.tasks[d] || [], f = S.focus[d] || 0; return `<div class="wk"><b>${new Date(d + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short' })}<div class="tiny muted">${fmtShort(d)}</div></b><div><div class="bar"><i style="width:${f / maxF * 100}%"></i></div><div class="tiny muted" style="margin-top:3px">${f}m focus · ${ts.filter(t => t.done).length}/${ts.length} tasks${c.sleep ? ` · ${c.sleep}h sleep` : ''}</div></div><span class="tiny muted">${Object.values(S.habitLog[d] || {}).filter(Boolean).length}/${S.habits.length} hab</span><span style="font-size:18px">${c.mood ? MOODS[c.mood - 1] : '·'}</span></div>`; }).join('');
  const m30 = Array.from({ length: 30 }, (_, i) => addDays(today(), -29 + i)).filter(d => S.checkins[d]?.mood).map(d => ({ label: fmtShort(d), value: S.checkins[d].mood }));
  $('#moodChart').innerHTML = lineChart(m30, 120, '#f59e0b');
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tk],[data-tdel],[data-hb],[data-mood],[data-energy],[data-solve],[data-skip],[data-min],[data-goto]');
  if (!t) return; const d = t.dataset;
  if (d.tk) { const x = T().find(k => k.id === d.tk); x.done = !x.done; if (x.done) navigator.vibrate?.(20); save(); }
  if (d.tdel) { S.tasks[today()] = T().filter(k => k.id !== d.tdel); save(); }
  if (d.hb) { const l = S.habitLog[today()] = S.habitLog[today()] || {}; l[d.hb] = !l[d.hb]; if (l[d.hb]) navigator.vibrate?.(20); save(); }
  if (d.mood || d.energy) { const c = S.checkins[today()] = S.checkins[today()] || {}; if (d.mood) c.mood = +d.mood; else c.energy = +d.energy; save(); }
  if (d.solve) { S.dsaDone[d.solve] = today(); save(); toast('Nice work 💪'); }
  if ('skip' in d) { S.dsaSkip[today()] = (S.dsaSkip[today()] || 0) + 1; save(); }
  if (d.min) setMinutes(+d.min);
  if (d.goto) go(d.goto);
});
$('#sleep').onchange = e => { const c = S.checkins[today()] = S.checkins[today()] || {}; c.sleep = e.target.value === '' ? undefined : +e.target.value; save(); };
$('#taskForm').onsubmit = e => { e.preventDefault(); const v = $('#taskIn').value.trim(); if (!v) return; T().push({ id: uid(), text: v, done: false }); $('#taskIn').value = ''; save(); };
$('#btnCarry').onclick = () => { (S.tasks[addDays(today(), -1)] || []).filter(t => !t.done && !T().some(x => x.text === t.text)).forEach(t => T().push({ id: uid(), text: t.text, done: false })); save(); toast('Carried over'); };
$('#btnHabits').onclick = habitsSheet;
$('#tStart').onclick = startPause;
$('#tReset').onclick = () => setMinutes(Math.round(timerState().total / 60));
$('#btnAddLink').onclick = () => linkForm();
$('#btnManage').onclick = manageLinks;
$('#btnBackup').onclick = settingsSheet;
addEventListener('focus', () => { S = store.load(); render(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
const go = tabs();
render();
if (timerState().endAt) runTick();
setInterval(() => { if (!tick) render(); }, 60000); // roll over at midnight
registerSW();
