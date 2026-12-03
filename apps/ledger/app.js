/* Ledger — career & brag journal */
const store = makeStore('ledger.v1', { entries: [], importedPD: [] });
let S = store.load();
const save = () => { store.save(S); render(); };

const TYPES = {
  shipped:     { label: 'Shipped',      em: '🚀', verb: 'Delivered' },
  incident:    { label: 'Incident',     em: '🔥', verb: 'Resolved' },
  design:      { label: 'Design',       em: '🧩', verb: 'Designed' },
  optimize:    { label: 'Optimization', em: '⚡', verb: 'Optimized' },
  mentoring:   { label: 'Mentoring',    em: '🤝', verb: 'Mentored' },
  learning:    { label: 'Learning',     em: '📚', verb: 'Learned' },
  recognition: { label: 'Recognition',  em: '🏆', verb: 'Recognized for' },
  process:     { label: 'Process',      em: '🛠️', verb: 'Improved' },
};
const PROMPTS = [
  'What did you ship or move forward today?', 'Did you unblock anyone today? Who, and how?',
  'What bug, alert or incident did you handle?', 'What decision did you influence, and why was it right?',
  'What did you make faster, cheaper or more reliable?', 'What did you learn that you can use next sprint?',
  'Did anyone thank you or call out your work?', 'What would your manager not know you did this week?',
  'What number moved because of your work? (latency, cost, errors, time)', 'What did you review, document or automate today?',
];
const PAST_VERBS = /^(built|led|designed|delivered|shipped|reduced|improved|cut|migrated|automated|implemented|resolved|fixed|optimized|launched|created|developed|refactored|mentored|owned|drove|scaled|introduced|eliminated|increased|decreased|wrote|debugged|investigated|integrated|rolled|onboarded|recognized|learned|completed|achieved|won)\b/i;

/* ---------- forms ---------- */
function entryForm(e = {}) {
  const st = e.star || {};
  sheet(e.id ? 'Edit entry' : 'Log a win', `
    <label class="f"><span>What did you do? *</span><input name="title" required value="${esc(e.title)}" placeholder="e.g. Cut payment API p99 from 900ms to 180ms"></label>
    <div class="frow">
      <label class="f"><span>Type</span><select name="type">${opts(Object.entries(TYPES).map(([k, v]) => [k, v.em + ' ' + v.label]), e.type || 'shipped')}</select></label>
      <label class="f"><span>Date</span><input type="date" name="date" value="${e.date || today()}"></label>
    </div>
    <div class="frow">
      <label class="f"><span>Impact</span><select name="impact">${opts([[1, '★ Low'], [2, '★★ Medium'], [3, '★★★ High']], e.impact || 2)}</select></label>
      <label class="f"><span>Metric / result</span><input name="metric" value="${esc(e.metric)}" placeholder="-80% latency, ₹2L/yr saved"></label>
    </div>
    <label class="f"><span>Details / context</span><textarea name="details" placeholder="Why it mattered, who was involved, tech used…">${esc(e.details)}</textarea></label>
    <label class="f"><span>Tags (comma separated)</span><input name="tags" value="${esc((e.tags || []).join(', '))}" placeholder="kafka, spring-boot, payments"></label>
    <details ${st.s ? 'open' : ''} style="margin-bottom:8px"><summary class="bold" style="cursor:pointer;margin-bottom:10px">⭐ Turn into a STAR story (optional)</summary>
      <label class="f"><span>Situation</span><textarea name="s">${esc(st.s)}</textarea></label>
      <label class="f"><span>Task</span><textarea name="t">${esc(st.t)}</textarea></label>
      <label class="f"><span>Action</span><textarea name="a">${esc(st.a)}</textarea></label>
      <label class="f"><span>Result</span><textarea name="r">${esc(st.r)}</textarea></label>
    </details>`, {
    onSubmit: d => {
      const obj = { id: e.id || uid(), title: d.title.trim(), type: d.type, date: d.date || today(), impact: +d.impact, metric: d.metric.trim(), details: d.details.trim(), tags: tagsOf(d.tags), star: (d.s || d.t || d.a || d.r) ? { s: d.s.trim(), t: d.t.trim(), a: d.a.trim(), r: d.r.trim() } : null, source: e.source };
      if (e.id) S.entries = S.entries.map(x => x.id === e.id ? obj : x); else S.entries.push(obj);
      save(); toast(e.id ? 'Updated' : 'Logged ✨');
    },
    onDelete: e.id ? () => { S.entries = S.entries.filter(x => x.id !== e.id); save(); } : null,
  });
}
function viewEntry(e) {
  const t = TYPES[e.type] || TYPES.shipped, st = e.star;
  const sh = sheet(t.em + ' ' + e.title, `<div class="detail">
    <div class="chips"><span class="chip acc">${t.label}</span><span class="chip">${fmtDate(e.date)}</span><span class="chip impact">${'★'.repeat(e.impact)}</span>${e.tags.map(x => `<span class="chip">#${esc(x)}</span>`).join('')}</div>
    ${e.metric ? `<h4>Result</h4><p class="bold" style="color:#4ade80">${esc(e.metric)}</p>` : ''}
    ${e.details ? `<h4>Details</h4><p>${esc(e.details)}</p>` : ''}
    ${st ? `<div class="star-grid"><h4>Situation</h4><p>${esc(st.s)}</p><h4>Task</h4><p>${esc(st.t)}</p><h4>Action</h4><p>${esc(st.a)}</p><h4>Result</h4><p>${esc(st.r)}</p></div>` : ''}
    <div class="row wrap" style="margin-top:16px"><button type="button" class="btn sm" data-edit>✏️ Edit</button><button type="button" class="btn sm" data-bullet>📋 Copy as resume bullet</button>${st ? '<button type="button" class="btn sm" data-star>📋 Copy STAR</button>' : ''}</div>
  </div>`);
  $('[data-edit]', sh).onclick = () => entryForm(e);
  $('[data-bullet]', sh).onclick = () => copy(bullet(e));
  if (st) $('[data-star]', sh).onclick = () => copy(starText(e));
}

/* ---------- generators ---------- */
function bullet(e) {
  const t = TYPES[e.type] || TYPES.shipped;
  let title = e.title.replace(/\.$/, '');
  const line = PAST_VERBS.test(title) ? title : `${t.verb} ${title.charAt(0).toLowerCase() + title.slice(1)}`;
  const tech = e.tags.length ? ` using ${e.tags.slice(0, 4).join(', ')}` : '';
  return `• ${line}${tech}${e.metric ? ` — ${e.metric}` : ''}.`;
}
function starText(e) {
  const st = e.star || {};
  return `${e.title}\n\nSituation: ${st.s || '-'}\nTask: ${st.t || '-'}\nAction: ${st.a || '-'}\nResult: ${st.r || e.metric || '-'}`;
}
function inRange() {
  const f = $('#gFrom').value, t = $('#gTo').value, hi = $('#gHigh').checked;
  return S.entries.filter(e => (!f || e.date >= f) && (!t || e.date <= t) && (!hi || e.impact >= 2))
    .sort((a, b) => b.impact - a.impact || b.date.localeCompare(a.date));
}
let genMode = 'resume';
function generate() {
  const list = inRange(), range = `${fmtDate($('#gFrom').value) || 'start'} – ${fmtDate($('#gTo').value) || 'today'}`;
  if (!list.length) return $('#genOut').textContent = 'No entries in this range yet. Log a few wins first.';
  let out = '';
  if (genMode === 'resume') {
    out = list.slice(0, 12).map(bullet).join('\n');
  } else if (genMode === 'appraisal') {
    const by = {}; list.forEach(e => (by[e.type] = by[e.type] || []).push(e));
    const metrics = list.filter(e => e.metric);
    out = `PERFORMANCE SUMMARY (${range})\n${list.length} logged contributions · ${list.filter(e => e.impact === 3).length} high-impact\n`;
    if (metrics.length) out += `\nKEY NUMBERS\n${metrics.slice(0, 8).map(e => `• ${e.metric} — ${e.title}`).join('\n')}\n`;
    Object.entries(by).forEach(([k, arr]) => {
      out += `\n${TYPES[k].label.toUpperCase()} (${arr.length})\n${arr.map(e => `• ${e.title}${e.metric ? ` (${e.metric})` : ''}`).join('\n')}\n`;
    });
    const tags = {}; list.forEach(e => e.tags.forEach(t => tags[t] = (tags[t] || 0) + 1));
    const top = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0]);
    if (top.length) out += `\nAREAS OF OWNERSHIP\n${top.join(' · ')}\n`;
  } else if (genMode === 'stories') {
    const st = list.filter(e => e.star);
    out = st.length ? st.map(starText).join('\n\n———\n\n') : 'No STAR stories in this range. Open an entry and fill the STAR section.';
  } else {
    out = `Weekly update (${range})\n\nDone:\n${list.filter(e => e.type !== 'learning').map(e => `• ${e.title}${e.metric ? ` — ${e.metric}` : ''}`).join('\n') || '• —'}\n`;
    const learn = list.filter(e => e.type === 'learning');
    if (learn.length) out += `\nLearned:\n${learn.map(e => `• ${e.title}`).join('\n')}\n`;
    out += `\nNext:\n• \n\nBlockers:\n• None`;
  }
  $('#genOut').textContent = out;
}
function setRange(days) { $('#gTo').value = today(); $('#gFrom').value = addDays(today(), -days + 1); generate(); }

/* ---------- import from Prod Diary (same origin) ---------- */
function importPD() {
  const pd = peek('prodDiary.v1');
  if (!pd || !pd.incidents?.length) return toast('No Prod Diary data found on this site');
  const fresh = pd.incidents.filter(i => i.status === 'Resolved' && !S.importedPD.includes(i.id));
  if (!fresh.length) return toast('Nothing new to import');
  fresh.forEach(i => {
    S.entries.push({
      id: uid(), source: 'prod-diary:' + i.id, type: 'incident', date: i.date || today(),
      title: `Resolved ${i.severity || ''} ${i.title}`.replace(/\s+/g, ' ').trim(),
      impact: i.severity === 'SEV1' || i.severity === 'SEV2' ? 3 : 2,
      metric: i.durationMin ? `restored in ${i.durationMin} min` : '', details: i.rootCause || '',
      tags: i.tags || [],
      star: { s: i.symptoms || '', t: `Restore ${i.service || 'the service'} and find the root cause.`, a: [i.rootCause && 'Root cause: ' + i.rootCause, i.fix && 'Fix: ' + i.fix].filter(Boolean).join('\n'), r: [i.durationMin && `Mitigated in ${i.durationMin} min.`, i.prevention].filter(Boolean).join(' ') },
    });
    S.importedPD.push(i.id);
  });
  save(); toast(`Imported ${fresh.length} incident${fresh.length > 1 ? 's' : ''}`);
}

/* ---------- render ---------- */
function streak() {
  const days = new Set(S.entries.map(e => e.date));
  let d = days.has(today()) ? today() : addDays(today(), -1), n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
function itemHTML(e) {
  const t = TYPES[e.type] || TYPES.shipped;
  return `<div class="item" data-id="${e.id}"><div class="em">${t.em}</div><div class="body">
    <div class="t">${esc(e.title)}</div>${e.metric ? `<div class="d" style="color:#4ade80">${esc(e.metric)}</div>` : e.details ? `<div class="d">${esc(e.details)}</div>` : ''}
    <div class="meta chips"><span class="chip">${fmtShort(e.date)}</span><span class="chip impact">${'★'.repeat(e.impact)}</span>${e.star ? '<span class="chip acc">STAR</span>' : ''}${e.tags.slice(0, 3).map(x => `<span class="chip">#${esc(x)}</span>`).join('')}</div>
  </div></div>`;
}
const sorted = () => [...S.entries].sort((a, b) => b.date.localeCompare(a.date));
let typeF = 'all';
function render() {
  const n = streak();
  $('#streak').textContent = n + (n === 1 ? ' day' : ' days');
  $('#streakMsg').textContent = n ? (S.entries.some(e => e.date === today()) ? 'Logged today. Keep the chain going 🔗' : 'Log something today to keep your streak alive.') : 'Start today: one line is enough.';
  $('#monthCount').textContent = S.entries.filter(e => monthKey(e.date) === monthKey()).length;
  const di = Math.floor((Date.now() / 864e5)) % PROMPTS.length; $('#prompt').textContent = PROMPTS[di];
  // heatmap: 16 weeks ending this week
  const counts = {}; S.entries.forEach(e => counts[e.date] = (counts[e.date] || 0) + 1);
  const end = new Date(); const start = new Date(); start.setDate(end.getDate() - (16 * 7 - 1) - end.getDay());
  let cells = ''; for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) { const k = isoDate(d), c = counts[k] || 0; cells += `<i class="${c >= 3 ? 'l3' : c === 2 ? 'l2' : c ? 'l1' : ''}" title="${k}: ${c}"></i>`; }
  $('#heat').innerHTML = cells;
  const tc = {}; S.entries.forEach(e => tc[e.type] = (tc[e.type] || 0) + 1);
  $('#typeStats').innerHTML = ['shipped', 'incident', 'design', 'optimize'].map(k => `<div class="card stat" style="padding:12px"><div class="k">${TYPES[k].em} ${TYPES[k].label}</div><div class="v">${tc[k] || 0}</div></div>`).join('');
  const s = sorted();
  $('#recent').innerHTML = s.slice(0, 5).map(itemHTML).join('') || `<div class="empty"><div class="e">📒</div>No entries yet.<br>Tap <b>+</b> and log your first win.</div>`;
  // journal
  $('#typeFilter').innerHTML = [['all', 'All']].concat(Object.entries(TYPES).map(([k, v]) => [k, v.em + ' ' + v.label])).map(([k, l]) => `<button class="chip ${typeF === k ? 'acc' : ''}" data-f="${k}">${l}</button>`).join('');
  const q = $('#q').value.trim().toLowerCase();
  const fl = s.filter(e => (typeF === 'all' || e.type === typeF) && (!q || JSON.stringify(e).toLowerCase().includes(q)));
  $('#list').innerHTML = fl.map(itemHTML).join('') || `<div class="empty"><div class="e">🔍</div>Nothing matches.</div>`;
  const st = s.filter(e => e.star);
  $('#stories').innerHTML = st.map(itemHTML).join('') || `<div class="empty"><div class="e">⭐</div>No STAR stories yet.<br>Open any entry → Edit → fill the STAR section.</div>`;
  if ($('#view-generate').classList.contains('on')) generate();
}

/* ---------- wire up ---------- */
document.addEventListener('click', ev => {
  const it = ev.target.closest('.item[data-id]'); if (it) { const e = S.entries.find(x => x.id === it.dataset.id); if (e) viewEntry(e); }
  const f = ev.target.closest('[data-f]'); if (f) { typeF = f.dataset.f; render(); }
  const r = ev.target.closest('[data-range]'); if (r) setRange(+r.dataset.range);
  const g = ev.target.closest('[data-goto]'); if (g) go(g.dataset.goto);
});
$('#q').oninput = render;
$('#fab').onclick = () => entryForm();
$('#btnQuick').onclick = () => entryForm();
$('#btnImportPD').onclick = importPD;
$('#btnCopy').onclick = () => copy($('#genOut').textContent);
$$('#genMode button').forEach(b => b.onclick = () => { genMode = b.dataset.m; $$('#genMode button').forEach(x => x.classList.toggle('on', x === b)); generate(); });
['#gFrom', '#gTo', '#gHigh'].forEach(s => $(s).onchange = generate);
$('#btnBackup').onclick = () => backupSheet('ledger', store, () => S, d => { S = d; save(); });
addEventListener('focus', () => { S = store.load(); render(); });
const go = tabs(t => t === 'generate' && generate());
$('#gTo').value = today(); $('#gFrom').value = addDays(today(), -89);
render();
registerSW();
