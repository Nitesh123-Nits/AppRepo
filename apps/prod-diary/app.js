/* Prod Diary — incident & runbook vault */
const store = makeStore('prodDiary.v1', { incidents: [], runbooks: [] });
let S = store.load();
const save = () => { store.save(S); render(); };

const SEVS = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];
const STATUSES = ['Open', 'Mitigated', 'Resolved'];
const CATS = ['Kafka / Messaging', 'Database', 'Memory / GC', 'CPU / Threads', 'Latency', 'Network / DNS', 'Deployment', 'Config / Secrets', 'Third-party API', 'Cache / Redis', 'Kubernetes / Infra', 'Data issue', 'Security', 'Other'];
let tab = 'home', sevF = 'all';

/* ---------- incidents ---------- */
function incForm(i = {}) {
  sheet(i.id ? 'Edit incident' : 'Log incident', `
    <label class="f"><span>Title *</span><input name="title" required value="${esc(i.title)}" placeholder="e.g. Order consumer lag spiked to 2M"></label>
    <div class="frow">
      <label class="f"><span>Date</span><input type="date" name="date" value="${i.date || today()}"></label>
      <label class="f"><span>Service</span><input name="service" value="${esc(i.service)}" placeholder="order-service"></label>
    </div>
    <div class="frow">
      <label class="f"><span>Severity</span><select name="severity">${opts(SEVS, i.severity || 'SEV3')}</select></label>
      <label class="f"><span>Status</span><select name="status">${opts(STATUSES, i.status || 'Open')}</select></label>
    </div>
    <div class="frow">
      <label class="f"><span>Category</span><select name="category">${opts(CATS, i.category || 'Other')}</select></label>
      <label class="f"><span>Minutes to restore</span><input type="number" min="0" name="durationMin" value="${i.durationMin ?? ''}" placeholder="45"></label>
    </div>
    <label class="f"><span>Symptoms (what alerted / what users saw)</span><textarea name="symptoms">${esc(i.symptoms)}</textarea></label>
    <label class="f"><span>Root cause</span><textarea name="rootCause">${esc(i.rootCause)}</textarea></label>
    <label class="f"><span>Fix / mitigation</span><textarea name="fix">${esc(i.fix)}</textarea></label>
    <label class="f"><span>Prevention / follow-ups</span><textarea name="prevention">${esc(i.prevention)}</textarea></label>
    <label class="f"><span>Commands, queries, log lines</span><textarea class="mono" name="snippets" placeholder="kubectl logs …&#10;SELECT …">${esc(i.snippets)}</textarea></label>
    <label class="f"><span>Tags</span><input name="tags" value="${esc((i.tags || []).join(', '))}" placeholder="consumer-lag, rebalance, hikari"></label>`, {
    onSubmit: d => {
      const o = { ...i, ...d, id: i.id || uid(), title: d.title.trim(), durationMin: d.durationMin === '' ? null : +d.durationMin, tags: tagsOf(d.tags) };
      if (i.id) S.incidents = S.incidents.map(x => x.id === i.id ? o : x); else S.incidents.push(o);
      save(); toast(i.id ? 'Updated' : 'Incident logged');
    },
    onDelete: i.id ? () => { S.incidents = S.incidents.filter(x => x.id !== i.id); save(); } : null,
  });
}
function postmortem(i) {
  return `# Postmortem: ${i.title}\n\n| | |\n|---|---|\n| Date | ${fmtDate(i.date)} |\n| Service | ${i.service || '-'} |\n| Severity | ${i.severity} |\n| Status | ${i.status} |\n| Time to restore | ${i.durationMin != null ? i.durationMin + ' min' : '-'} |\n| Category | ${i.category} |\n\n## Impact & symptoms\n${i.symptoms || '-'}\n\n## Root cause\n${i.rootCause || '-'}\n\n## Resolution\n${i.fix || '-'}\n\n## Action items\n${i.prevention || '-'}\n${i.snippets ? `\n## Evidence\n\`\`\`\n${i.snippets}\n\`\`\`\n` : ''}`;
}
function starOf(i) {
  return `Situation: ${i.symptoms || i.title} (${i.severity}, ${i.service || 'production'}).\nTask: Restore service quickly and find the real root cause.\nAction: ${i.rootCause ? 'Traced it to ' + i.rootCause.replace(/\.$/, '') + '. ' : ''}${i.fix || ''}\nResult: ${i.durationMin != null ? `Restored in ${i.durationMin} minutes. ` : ''}${i.prevention || ''}`;
}
function viewInc(i) {
  const sh = sheet(i.title, `<div class="detail">
    <div class="chips"><span class="sev ${i.severity}">${i.severity}</span><span class="chip ${i.status === 'Resolved' ? 'ok' : i.status === 'Open' ? 'bad' : 'warn'}">${i.status}</span><span class="chip">${fmtDate(i.date)}</span>${i.service ? `<span class="chip">${esc(i.service)}</span>` : ''}<span class="chip">${esc(i.category)}</span>${i.durationMin != null ? `<span class="chip">⏱ ${i.durationMin} min</span>` : ''}</div>
    ${i.symptoms ? `<h4>Symptoms</h4><p>${esc(i.symptoms)}</p>` : ''}
    ${i.rootCause ? `<h4>Root cause</h4><p>${esc(i.rootCause)}</p>` : ''}
    ${i.fix ? `<h4>Fix</h4><p>${esc(i.fix)}</p>` : ''}
    ${i.prevention ? `<h4>Prevention</h4><p>${esc(i.prevention)}</p>` : ''}
    ${i.snippets ? `<h4>Commands & evidence</h4><div class="cmd"><pre class="code">${esc(i.snippets)}</pre><button type="button" class="btn sm cp" data-cp>Copy</button></div>` : ''}
    ${i.tags.length ? `<div class="chips" style="margin-top:12px">${i.tags.map(t => `<span class="chip">#${esc(t)}</span>`).join('')}</div>` : ''}
    <div class="row wrap" style="margin-top:16px">
      <button type="button" class="btn sm" data-edit>✏️ Edit</button>
      <button type="button" class="btn sm" data-pm>📝 Copy postmortem (Markdown)</button>
      <button type="button" class="btn sm" data-star>⭐ Copy as STAR story</button>
    </div>
    <p class="muted tiny" style="margin-top:10px">Resolved incidents can be pulled into Ledger (Stories → Import) when both apps are deployed on the same GitHub Pages site.</p>
  </div>`);
  $('[data-edit]', sh).onclick = () => incForm(i);
  $('[data-pm]', sh).onclick = () => copy(postmortem(i));
  $('[data-star]', sh).onclick = () => copy(starOf(i));
  const cp = $('[data-cp]', sh); if (cp) cp.onclick = () => copy(i.snippets);
}

/* ---------- runbooks ---------- */
function rbForm(r = {}) {
  sheet(r.id ? 'Edit runbook' : 'New runbook', `
    <label class="f"><span>Title *</span><input name="title" required value="${esc(r.title)}" placeholder="Kafka consumer lag"></label>
    <div class="frow">
      <label class="f"><span>Service / area</span><input name="service" value="${esc(r.service)}"></label>
      <label class="f"><span>Tags</span><input name="tags" value="${esc((r.tags || []).join(', '))}"></label>
    </div>
    <label class="f"><span>When to use (trigger / alert)</span><textarea name="trigger">${esc(r.trigger)}</textarea></label>
    <label class="f"><span>Steps (one per line)</span><textarea name="steps" style="min-height:130px">${esc(r.steps)}</textarea></label>
    <label class="f"><span>Commands</span><textarea class="mono" name="commands" style="min-height:120px">${esc(r.commands)}</textarea></label>`, {
    onSubmit: d => {
      const o = { ...d, id: r.id || uid(), title: d.title.trim(), tags: tagsOf(d.tags), updated: today() };
      if (r.id) S.runbooks = S.runbooks.map(x => x.id === r.id ? o : x); else S.runbooks.push(o);
      save(); toast('Runbook saved');
    },
    onDelete: r.id ? () => { S.runbooks = S.runbooks.filter(x => x.id !== r.id); save(); } : null,
  });
}
function viewRb(r) {
  const steps = String(r.steps || '').split('\n').filter(s => s.trim());
  const sh = sheet('📘 ' + r.title, `<div class="detail">
    <div class="chips">${r.service ? `<span class="chip acc">${esc(r.service)}</span>` : ''}${(r.tags || []).map(t => `<span class="chip">#${esc(t)}</span>`).join('')}</div>
    ${r.trigger ? `<h4>When to use</h4><p>${esc(r.trigger)}</p>` : ''}
    ${steps.length ? `<h4>Steps</h4><ol style="padding-left:20px;display:grid;gap:6px">${steps.map(s => `<li>${esc(s.replace(/^\d+[.)]\s*/, ''))}</li>`).join('')}</ol>` : ''}
    ${r.commands ? `<h4>Commands</h4><div class="cmd"><pre class="code">${esc(r.commands)}</pre><button type="button" class="btn sm cp" data-cp>Copy</button></div>` : ''}
    <div class="row" style="margin-top:16px"><button type="button" class="btn sm" data-edit>✏️ Edit</button></div>
  </div>`);
  $('[data-edit]', sh).onclick = () => rbForm(r);
  const cp = $('[data-cp]', sh); if (cp) cp.onclick = () => copy(r.commands);
}
const STARTERS = [
  { title: 'High CPU on a JVM pod', service: 'any java service', tags: ['cpu', 'jvm', 'threads'], trigger: 'CPU > 85% sustained, latency rising, no traffic spike.',
    steps: 'Confirm it is one pod or all pods (kubectl top pods)\nTake 3 thread dumps ~10s apart\nFind the hottest threads (top -H inside the container) and convert TID to hex\nMatch hex TID to nid= in the thread dump\nCheck for tight loops, regex backtracking, GC threads, or lock spinning\nIf GC threads are hot → switch to the Memory / GC runbook',
    commands: 'kubectl top pods -n <ns> | sort -k2 -h\nkubectl exec -it <pod> -- sh\ntop -H -p 1\nprintf "%x\\n" <tid>\njcmd 1 Thread.print > /tmp/td1.txt\nkubectl cp <ns>/<pod>:/tmp/td1.txt ./td1.txt' },
  { title: 'Memory leak / OOMKilled', service: 'any java service', tags: ['memory', 'gc', 'oom'], trigger: 'Pod restarts with OOMKilled, heap climbs and never returns after GC.',
    steps: 'Check whether it is heap OOM or container (native) OOM\nCompare heap max (-Xmx / MaxRAMPercentage) with the container memory limit\nTake a heap dump before the pod dies\nOpen it in Eclipse MAT → Leak Suspects → dominator tree\nLook for unbounded caches, static maps, ThreadLocals, large result sets',
    commands: 'kubectl describe pod <pod> | grep -A3 "Last State"\njcmd 1 GC.heap_info\njcmd 1 GC.heap_dump /tmp/heap.hprof\njstat -gcutil 1 2000 10\n# JVM flag to add for next time:\n-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/tmp' },
  { title: 'Kafka consumer lag growing', service: 'kafka consumers', tags: ['kafka', 'consumer-lag', 'rebalance'], trigger: 'Consumer group lag keeps increasing; downstream data is stale.',
    steps: 'Describe the group: is lag on all partitions or a few (hot partition / skewed key)?\nCheck for rebalance storms in logs (max.poll.interval.ms exceeded)\nCheck consumer processing time per record and downstream dependency latency\nScale consumers only up to the partition count\nIf a poison message is blocking, route it to the DLT and move on',
    commands: 'kafka-consumer-groups.sh --bootstrap-server <broker> --describe --group <group>\nkafka-topics.sh --bootstrap-server <broker> --describe --topic <topic>\n# Spring Kafka hints\nspring.kafka.consumer.max-poll-records=100\nspring.kafka.consumer.properties.max.poll.interval.ms=300000' },
  { title: 'DB connection pool exhausted', service: 'spring boot + hikari', tags: ['database', 'hikari', 'pool'], trigger: '"Connection is not available, request timed out" in logs; threads blocked on getConnection.',
    steps: 'Check Hikari metrics: active vs max, pending threads\nFind slow queries / long transactions holding connections\nLook for missing @Transactional boundaries or remote calls inside transactions\nTurn on leak detection temporarily\nOnly raise maximum-pool-size after fixing the slow path (DB has limits too)',
    commands: 'curl -s localhost:8080/actuator/metrics/hikaricp.connections.active\ncurl -s localhost:8080/actuator/metrics/hikaricp.connections.pending\n# MySQL\nSHOW FULL PROCESSLIST;\nSELECT * FROM information_schema.innodb_trx ORDER BY trx_started;\n# application.yml\nspring.datasource.hikari.leak-detection-threshold: 20000' },
  { title: 'Pod in CrashLoopBackOff', service: 'kubernetes', tags: ['k8s', 'deploy'], trigger: 'New deployment pods keep restarting.',
    steps: 'Read the previous container logs (the current one may be empty)\nCheck events for probe failures, image pull, OOM\nVerify config maps / secrets / env vars changed in this release\nCheck liveness probe timing vs app startup time\nRoll back if customer impact: kubectl rollout undo',
    commands: 'kubectl get pods -n <ns>\nkubectl logs <pod> -n <ns> --previous\nkubectl describe pod <pod> -n <ns>\nkubectl get events -n <ns> --sort-by=.lastTimestamp | tail -20\nkubectl rollout undo deployment/<name> -n <ns>' },
];

/* ---------- render ---------- */
function incHTML(i) {
  return `<div class="item" data-inc="${i.id}"><div class="body">
    <div class="row between" style="align-items:flex-start"><div class="t">${esc(i.title)}</div><span class="sev ${i.severity}">${i.severity}</span></div>
    <div class="d">${esc(i.rootCause || i.symptoms || 'No root cause yet')}</div>
    <div class="meta chips"><span class="chip ${i.status === 'Resolved' ? 'ok' : i.status === 'Open' ? 'bad' : 'warn'}">${i.status}</span><span class="chip">${fmtShort(i.date)}</span>${i.service ? `<span class="chip">${esc(i.service)}</span>` : ''}${i.durationMin != null ? `<span class="chip">⏱ ${i.durationMin}m</span>` : ''}</div>
  </div></div>`;
}
function render() {
  const inc = [...S.incidents].sort((a, b) => b.date.localeCompare(a.date));
  $('#sTotal').textContent = inc.length;
  $('#sMonth').textContent = `${inc.filter(i => monthKey(i.date) === monthKey()).length} this month`;
  const open = inc.filter(i => i.status !== 'Resolved');
  $('#sOpen').textContent = open.length;
  const durs = inc.filter(i => i.durationMin != null).map(i => i.durationMin);
  $('#sMttr').textContent = durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) + ' min' : '—';
  $('#sRb').textContent = S.runbooks.length;
  // trend: last 6 months
  const months = []; for (let k = 5; k >= 0; k--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - k); months.push(isoDate(d).slice(0, 7)); }
  $('#trend').innerHTML = lineChart(months.map(m => ({ label: monthLabel(m).split(' ')[0], value: inc.filter(i => monthKey(i.date) === m).length })));
  const cc = {}; inc.forEach(i => cc[i.category] = (cc[i.category] || 0) + 1);
  const cats = Object.entries(cc).sort((a, b) => b[1] - a[1]), mx = cats[0]?.[1] || 1;
  $('#byCat').innerHTML = cats.map(([c, n]) => `<div class="hbar"><span class="muted">${esc(c)}</span><div class="bar"><i style="width:${n / mx * 100}%"></i></div><b style="text-align:right">${n}</b></div>`).join('') || '<div class="muted small">Log incidents to see patterns.</div>';
  const tc = {}; inc.forEach(i => i.tags.forEach(t => tc[t] = (tc[t] || 0) + 1));
  $('#topTags').innerHTML = Object.entries(tc).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([t, n]) => `<span class="chip ${n > 1 ? 'acc' : ''}">#${esc(t)} ×${n}</span>`).join('') || '<span class="muted small">No tags yet.</span>';
  $('#openList').innerHTML = open.map(incHTML).join('') || `<div class="empty"><div class="e">✅</div>Nothing open. Calm seas.</div>`;
  $('#filters').innerHTML = ['all', ...SEVS, ...STATUSES].map(f => `<button class="chip ${sevF === f ? 'acc' : ''}" data-f="${f}">${f === 'all' ? 'All' : f}</button>`).join('');
  const q = $('#q').value.trim().toLowerCase();
  const fl = inc.filter(i => (sevF === 'all' || i.severity === sevF || i.status === sevF) && (!q || JSON.stringify(i).toLowerCase().includes(q)));
  $('#incList').innerHTML = fl.map(incHTML).join('') || `<div class="empty"><div class="e">🔥</div>${inc.length ? 'Nothing matches.' : 'No incidents logged yet.<br>Tap <b>+</b> after your next alert.'}</div>`;
  const qr = $('#qr').value.trim().toLowerCase();
  const rbs = S.runbooks.filter(r => !qr || JSON.stringify(r).toLowerCase().includes(qr)).sort((a, b) => a.title.localeCompare(b.title));
  $('#rbList').innerHTML = rbs.map(r => `<div class="item" data-rb="${r.id}"><div class="em">📘</div><div class="body"><div class="t">${esc(r.title)}</div><div class="d">${esc(r.trigger || r.service || '')}</div><div class="meta chips">${(r.tags || []).slice(0, 4).map(t => `<span class="chip">#${esc(t)}</span>`).join('')}</div></div></div>`).join('') || `<div class="empty"><div class="e">📘</div>No runbooks yet.</div>`;
  $('#btnStarter').style.display = S.runbooks.some(r => r.starter) ? 'none' : '';
}

document.addEventListener('click', e => {
  const a = e.target.closest('[data-inc]'); if (a) viewInc(S.incidents.find(x => x.id === a.dataset.inc));
  const b = e.target.closest('[data-rb]'); if (b) viewRb(S.runbooks.find(x => x.id === b.dataset.rb));
  const f = e.target.closest('[data-f]'); if (f) { sevF = f.dataset.f; render(); }
});
$('#q').oninput = render; $('#qr').oninput = render;
$('#fab').onclick = () => tab === 'runbooks' ? rbForm() : incForm();
$('#btnStarter').onclick = () => { STARTERS.forEach(r => S.runbooks.push({ ...r, id: uid(), starter: true, updated: today() })); save(); toast('5 starter runbooks added'); };
$('#btnBackup').onclick = () => backupSheet('prod-diary', store, () => S, d => { S = d; save(); });
addEventListener('focus', () => { S = store.load(); render(); });
tabs(t => tab = t);
render();
registerSW();
