/* Wealth OS — private personal finance */
const store = makeStore('wealth.v1', { assets: [], liabilities: [], txns: [], budgets: {}, goals: [], ipos: [], bills: [], paid: {}, snapshots: {}, settings: { hide: false } });
let S = store.load();
let tab = 'home', curMonth = monthKey();

const ASSET_TYPES = { 'Mutual Fund': '📊', 'Stock': '📈', 'EPF / PPF': '🏛️', 'FD / RD': '🏦', 'NPS': '🧓', 'Gold': '🪙', 'Crypto': '₿', 'Real Estate': '🏠', 'Cash / Savings': '💵', 'Other': '📦' };
const EXP_CATS = { 'Rent / EMI': '🏠', 'Food & Dining': '🍜', 'Groceries': '🛒', 'Transport': '🚕', 'Shopping': '🛍️', 'Bills & Utilities': '💡', 'Health': '💊', 'Family': '👨‍👩‍👧', 'Entertainment': '🎬', 'Travel': '✈️', 'Education': '📚', 'Insurance': '🛡️', 'Other': '🧾' };
const INC_CATS = { 'Salary': '💼', 'Bonus': '🎁', 'Freelance': '🧑‍💻', 'Interest / Dividend': '🏦', 'Refund': '↩️', 'Other': '💰' };
const A = n => `<span class="amt">${inr(n)}</span>`;

/* ---------- derived ---------- */
const sum = (arr, f) => arr.reduce((s, x) => s + (+f(x) || 0), 0);
const assetsTotal = () => sum(S.assets, a => a.current);
const investedTotal = () => sum(S.assets, a => a.invested);
const liabTotal = () => sum(S.liabilities, l => l.outstanding);
const netWorth = () => assetsTotal() - liabTotal();
const monthTx = m => S.txns.filter(t => monthKey(t.date) === m);
function snapshot() { S.snapshots[monthKey()] = Math.round(netWorth()); }
const save = () => { snapshot(); store.save(S); render(); };

/* ---------- forms ---------- */
function txnForm(t = {}) {
  const kind = t.kind || 'expense';
  const sh = sheet(t.id ? 'Edit transaction' : 'Add transaction', `
    <div class="seg" id="kseg"><button type="button" data-k="expense" class="${kind === 'expense' ? 'on' : ''}">Expense</button><button type="button" data-k="income" class="${kind === 'income' ? 'on' : ''}">Income</button></div>
    <input type="hidden" name="kind" value="${kind}">
    <label class="f"><span>Amount (₹) *</span><input name="amount" type="number" inputmode="decimal" min="0" step="0.01" required value="${t.amount ?? ''}" style="font-size:22px;font-weight:800"></label>
    <div class="frow">
      <label class="f"><span>Category</span><select name="category" id="catSel"></select></label>
      <label class="f"><span>Date</span><input type="date" name="date" value="${t.date || today()}"></label>
    </div>
    <label class="f"><span>Note</span><input name="note" value="${esc(t.note)}" placeholder="Swiggy, electricity, Dec salary…"></label>`, {
    onSubmit: d => {
      const o = { id: t.id || uid(), kind: d.kind, amount: +d.amount, category: d.category, date: d.date || today(), note: d.note.trim() };
      if (!(o.amount > 0)) { toast('Enter an amount'); return false; }
      if (t.id) S.txns = S.txns.map(x => x.id === t.id ? o : x); else S.txns.push(o);
      save(); toast('Saved');
    },
    onDelete: t.id ? () => { S.txns = S.txns.filter(x => x.id !== t.id); save(); } : null,
  });
  const fill = k => { $('#catSel', sh).innerHTML = opts(Object.keys(k === 'income' ? INC_CATS : EXP_CATS), t.category); };
  fill(kind);
  $$('#kseg button', sh).forEach(b => b.onclick = () => { $$('#kseg button', sh).forEach(x => x.classList.toggle('on', x === b)); sh.querySelector('[name=kind]').value = b.dataset.k; fill(b.dataset.k); });
}
function assetForm(a = {}) {
  sheet(a.id ? 'Edit holding' : 'Add holding', `
    <label class="f"><span>Name *</span><input name="name" required value="${esc(a.name)}" placeholder="Parag Parikh Flexi Cap / TCS / SBI FD"></label>
    <label class="f"><span>Type</span><select name="type">${opts(Object.keys(ASSET_TYPES), a.type || 'Mutual Fund')}</select></label>
    <div class="frow">
      <label class="f"><span>Invested (₹)</span><input name="invested" type="number" min="0" value="${a.invested ?? ''}"></label>
      <label class="f"><span>Current value (₹) *</span><input name="current" type="number" min="0" required value="${a.current ?? ''}"></label>
    </div>
    <label class="f"><span>Monthly SIP (₹, optional)</span><input name="sip" type="number" min="0" value="${a.sip ?? ''}"></label>
    <label class="f"><span>Note</span><input name="note" value="${esc(a.note)}"></label>`, {
    onSubmit: d => {
      const o = { id: a.id || uid(), name: d.name.trim(), type: d.type, invested: +d.invested || 0, current: +d.current || 0, sip: +d.sip || 0, note: d.note.trim(), updated: today() };
      if (a.id) S.assets = S.assets.map(x => x.id === a.id ? o : x); else S.assets.push(o);
      save(); toast('Holding saved');
    },
    onDelete: a.id ? () => { S.assets = S.assets.filter(x => x.id !== a.id); save(); } : null,
  });
}
function liabForm(l = {}) {
  sheet(l.id ? 'Edit liability' : 'Add liability', `
    <label class="f"><span>Name *</span><input name="name" required value="${esc(l.name)}" placeholder="Education loan, credit card"></label>
    <div class="frow">
      <label class="f"><span>Outstanding (₹) *</span><input name="outstanding" type="number" min="0" required value="${l.outstanding ?? ''}"></label>
      <label class="f"><span>EMI (₹/month)</span><input name="emi" type="number" min="0" value="${l.emi ?? ''}"></label>
    </div>
    <label class="f"><span>Interest rate (% p.a.)</span><input name="rate" type="number" step="0.01" min="0" value="${l.rate ?? ''}"></label>`, {
    onSubmit: d => {
      const o = { id: l.id || uid(), name: d.name.trim(), outstanding: +d.outstanding || 0, emi: +d.emi || 0, rate: +d.rate || 0 };
      if (l.id) S.liabilities = S.liabilities.map(x => x.id === l.id ? o : x); else S.liabilities.push(o);
      save();
    },
    onDelete: l.id ? () => { S.liabilities = S.liabilities.filter(x => x.id !== l.id); save(); } : null,
  });
}
function ipoForm(p = {}) {
  sheet(p.id ? 'Edit IPO' : 'Track an IPO application', `
    <label class="f"><span>IPO name *</span><input name="name" required value="${esc(p.name)}"></label>
    <div class="frow">
      <label class="f"><span>Applied on</span><input type="date" name="date" value="${p.date || today()}"></label>
      <label class="f"><span>Lots</span><input type="number" min="1" name="lots" value="${p.lots ?? 1}"></label>
    </div>
    <div class="frow">
      <label class="f"><span>Amount blocked (₹)</span><input type="number" min="0" name="amount" value="${p.amount ?? ''}"></label>
      <label class="f"><span>Status</span><select name="status">${opts(['Applied', 'Allotted', 'Not allotted', 'Sold'], p.status || 'Applied')}</select></label>
    </div>
    <label class="f"><span>Profit / loss on sale (₹)</span><input type="number" name="gain" value="${p.gain ?? ''}" placeholder="fill after selling"></label>`, {
    onSubmit: d => {
      const o = { id: p.id || uid(), name: d.name.trim(), date: d.date, lots: +d.lots || 1, amount: +d.amount || 0, status: d.status, gain: d.gain === '' ? null : +d.gain };
      if (p.id) S.ipos = S.ipos.map(x => x.id === p.id ? o : x); else S.ipos.push(o);
      save();
    },
    onDelete: p.id ? () => { S.ipos = S.ipos.filter(x => x.id !== p.id); save(); } : null,
  });
}
function goalForm(g = {}) {
  sheet(g.id ? 'Edit goal' : 'New goal', `
    <label class="f"><span>Goal *</span><input name="name" required value="${esc(g.name)}" placeholder="Emergency fund (6 months)"></label>
    <div class="frow">
      <label class="f"><span>Target (₹) *</span><input type="number" min="1" name="target" required value="${g.target ?? ''}"></label>
      <label class="f"><span>Saved so far (₹)</span><input type="number" min="0" name="saved" value="${g.saved ?? 0}"></label>
    </div>
    <div class="frow">
      <label class="f"><span>Target date</span><input type="date" name="deadline" value="${g.deadline || ''}"></label>
      <label class="f"><span>Icon</span><input name="emoji" value="${esc(g.emoji || '🎯')}" maxlength="4"></label>
    </div>`, {
    onSubmit: d => {
      const o = { id: g.id || uid(), name: d.name.trim(), target: +d.target, saved: +d.saved || 0, deadline: d.deadline, emoji: d.emoji || '🎯' };
      if (g.id) S.goals = S.goals.map(x => x.id === g.id ? o : x); else S.goals.push(o);
      save();
    },
    onDelete: g.id ? () => { S.goals = S.goals.filter(x => x.id !== g.id); save(); } : null,
  });
}
function billForm(b = {}) {
  sheet(b.id ? 'Edit bill' : 'Recurring bill', `
    <label class="f"><span>Name *</span><input name="name" required value="${esc(b.name)}" placeholder="Rent, Airtel, SIP mandate, LIC"></label>
    <div class="frow">
      <label class="f"><span>Amount (₹)</span><input type="number" min="0" name="amount" value="${b.amount ?? ''}"></label>
      <label class="f"><span>Due day of month</span><input type="number" min="1" max="31" name="day" value="${b.day ?? 1}"></label>
    </div>
    <label class="f"><span>Category</span><select name="category">${opts(Object.keys(EXP_CATS), b.category || 'Bills & Utilities')}</select></label>`, {
    onSubmit: d => {
      const o = { id: b.id || uid(), name: d.name.trim(), amount: +d.amount || 0, day: Math.min(31, Math.max(1, +d.day || 1)), category: d.category };
      if (b.id) S.bills = S.bills.map(x => x.id === b.id ? o : x); else S.bills.push(o);
      save();
    },
    onDelete: b.id ? () => { S.bills = S.bills.filter(x => x.id !== b.id); save(); } : null,
  });
}
function budgetForm() {
  sheet('Monthly budgets', `<p class="muted small" style="margin-bottom:12px">Leave blank for no limit.</p>` +
    Object.entries(EXP_CATS).map(([c, e]) => `<label class="f"><span>${e} ${esc(c)}</span><input type="number" min="0" name="${esc(c)}" value="${S.budgets[c] ?? ''}"></label>`).join(''), {
    onSubmit: d => { S.budgets = {}; Object.entries(d).forEach(([k, v]) => { if (+v > 0) S.budgets[k] = +v; }); save(); toast('Budgets saved'); },
  });
}
function payBill(b) {
  const key = monthKey() + ':' + b.id;
  if (S.paid[key]) { delete S.paid[key]; S.txns = S.txns.filter(t => t.billKey !== key); toast('Marked unpaid'); }
  else { S.paid[key] = true; S.txns.push({ id: uid(), kind: 'expense', amount: b.amount, category: b.category, date: today(), note: b.name, billKey: key }); toast(`${b.name} paid ✓`); }
  save();
}

/* ---------- render ---------- */
function upcomingBills(days = 10) {
  const now = new Date(), d0 = now.getDate(), dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return S.bills.filter(b => !S.paid[monthKey() + ':' + b.id]).map(b => ({ ...b, inDays: Math.min(b.day, dim) - d0 })).filter(b => b.inDays <= days).sort((a, b) => a.inDays - b.inDays);
}
function goalStatus(g) {
  const left = Math.max(0, g.target - g.saved);
  if (!g.deadline) return { left, perMonth: null };
  const months = Math.max(1, Math.round((new Date(g.deadline) - new Date()) / (30.44 * 864e5)));
  return { left, perMonth: left / months, months };
}
function render() {
  document.body.classList.toggle('hide-amt', !!S.settings.hide);
  const nw = netWorth(); $('#nw').textContent = inr(nw);
  const snaps = Object.entries(S.snapshots).sort((a, b) => a[0].localeCompare(b[0]));
  const prev = snaps.filter(([k]) => k < monthKey()).at(-1);
  $('#nwDelta').innerHTML = prev ? `<span class="${nw >= prev[1] ? 'ok-t' : 'bad-t'}">${nw >= prev[1] ? '▲' : '▼'} <span class="amt">${inr(Math.abs(nw - prev[1]))}</span></span> <span class="muted">since ${monthLabel(prev[0])}</span>` : '<span class="muted">Assets − liabilities. History builds monthly.</span>';
  $('#nwChart').innerHTML = `<div class="amt">${lineChart(snaps.slice(-12).map(([k, v]) => ({ label: monthLabel(k).split(' ')[0], value: v })), 110, '#34d399')}</div>`;
  const mt = monthTx(monthKey()), inc = sum(mt.filter(t => t.kind === 'income'), t => t.amount), exp = sum(mt.filter(t => t.kind === 'expense'), t => t.amount);
  $('#mInc').textContent = inrShort(inc); $('#mExp').textContent = inrShort(exp);
  $('#mRate').textContent = inc ? Math.round((inc - exp) / inc * 100) + '%' : '—';
  const byCat = {}; mt.filter(t => t.kind === 'expense').forEach(t => byCat[t.category] = (byCat[t.category] || 0) + t.amount);
  const parts = Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([l, v], i) => ({ label: l, value: v, color: PALETTE[i % PALETTE.length] }));
  $('#spendDonut').innerHTML = parts.length ? `<div class="amt">${donut(parts, 140, 20, inrShort(exp))}</div><div class="legend" style="flex:1;min-width:150px">${parts.slice(0, 7).map(p => `<div class="row between"><span><i class="sw" style="background:${p.color}"></i>${EXP_CATS[p.label] || ''} ${esc(p.label)}</span>${A(p.value)}</div>`).join('')}</div>` : '<div class="muted small">No expenses this month yet. Tap + to add one.</div>';
  const up = upcomingBills();
  $('#upcoming').innerHTML = up.length ? up.map(b => `<div class="row between" style="padding:6px 0"><span>${EXP_CATS[b.category] || '🧾'} <b>${esc(b.name)}</b> <span class="chip ${b.inDays < 0 ? 'bad' : b.inDays <= 2 ? 'warn' : ''}">${b.inDays < 0 ? Math.abs(b.inDays) + 'd overdue' : b.inDays === 0 ? 'today' : 'in ' + b.inDays + 'd'}</span></span><span class="row">${A(b.amount)}<button class="btn sm" data-pay="${b.id}">Paid</button></span></div>`).join('') : '<div class="muted small">Nothing due in the next 10 days 🎉</div>';
  $('#sip').textContent = inr(sum(S.assets, a => a.sip));
  const gs = S.goals.map(g => ({ g, s: goalStatus(g) }));
  $('#goalsOk').textContent = S.goals.length ? `${S.goals.filter(g => g.saved >= g.target).length}/${S.goals.length} done` : '—';

  // money
  $('#mLabel').textContent = monthLabel(curMonth);
  const cm = monthTx(curMonth), ci = sum(cm.filter(t => t.kind === 'income'), t => t.amount), ce = sum(cm.filter(t => t.kind === 'expense'), t => t.amount);
  $('#mmInc').textContent = inrShort(ci); $('#mmExp').textContent = inrShort(ce); $('#mmSav').textContent = inrShort(ci - ce);
  const cc = {}; cm.filter(t => t.kind === 'expense').forEach(t => cc[t.category] = (cc[t.category] || 0) + t.amount);
  const bk = Object.keys(S.budgets);
  $('#budgets').innerHTML = bk.length ? bk.map(c => { const spent = cc[c] || 0, lim = S.budgets[c], p = Math.min(100, spent / lim * 100); return `<div class="bud"><div class="row between"><span>${EXP_CATS[c] || ''} ${esc(c)}</span><span class="${spent > lim ? 'bad-t' : 'muted'}">${A(spent)} / ${A(lim)}</span></div><div class="bar ${spent > lim ? 'over' : ''}"><i style="width:${p}%"></i></div></div>`; }).join('') : '<div class="muted small">No budgets yet. Set limits per category to see progress here.</div>';
  $('#bills').innerHTML = S.bills.length ? [...S.bills].sort((a, b) => a.day - b.day).map(b => { const paid = S.paid[monthKey() + ':' + b.id]; return `<div class="row between" style="padding:7px 0"><span data-bill="${b.id}" style="cursor:pointer">${EXP_CATS[b.category] || '🧾'} <b>${esc(b.name)}</b> <span class="muted small">· day ${b.day}</span></span><span class="row">${A(b.amount)}<button class="btn sm ${paid ? '' : 'primary'}" data-pay="${b.id}">${paid ? '✓ Paid' : 'Pay'}</button></span></div>`; }).join('') : '<div class="muted small">Add rent, phone, SIP mandates, insurance… and tick them off monthly.</div>';
  const days = {}; [...cm].sort((a, b) => b.date.localeCompare(a.date)).forEach(t => (days[t.date] = days[t.date] || []).push(t));
  $('#txns').innerHTML = Object.keys(days).length ? Object.entries(days).map(([d, ts]) => `<div class="dayh">${fmtDate(d)}</div>` + ts.map(t => `<div class="txn" data-tx="${t.id}"><div class="em">${(t.kind === 'income' ? INC_CATS : EXP_CATS)[t.category] || '🧾'}</div><div class="body"><div class="bold">${esc(t.note || t.category)}</div><div class="muted small">${esc(t.category)}</div></div><div class="bold amt ${t.kind === 'income' ? 'ok-t' : ''}">${t.kind === 'income' ? '+' : '−'}${inr(t.amount)}</div></div>`).join('')).join('') : '<div class="empty" style="border:0">No transactions this month.</div>';

  // invest
  const at = assetsTotal(), it = investedTotal(), pl = at - it;
  $('#pv').textContent = inr(at);
  $('#ppl').innerHTML = it ? `<span class="${pl >= 0 ? 'ok-t' : 'bad-t'}">${pl >= 0 ? '+' : '−'}${inrShort(Math.abs(pl))} (${(pl / it * 100).toFixed(1)}%)</span>` : '—';
  $('#pinv').textContent = it ? `Invested ${inr(it)}` : '';
  const byType = {}; S.assets.forEach(a => byType[a.type] = (byType[a.type] || 0) + (+a.current || 0));
  const ap = Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([l, v], i) => ({ label: l, value: v, color: PALETTE[i % PALETTE.length] }));
  $('#alloc').innerHTML = ap.length ? `${donut(ap, 130, 18, 'Mix')}<div class="legend" style="flex:1;min-width:150px">${ap.map(p => `<div class="row between"><span><i class="sw" style="background:${p.color}"></i>${ASSET_TYPES[p.label]} ${esc(p.label)}</span><b>${(p.value / (at || 1) * 100).toFixed(0)}%</b></div>`).join('')}</div>` : '<div class="muted small">Add holdings to see your asset allocation.</div>';
  $('#assets').innerHTML = S.assets.length ? [...S.assets].sort((a, b) => b.current - a.current).map(a => { const p = a.current - a.invested, pc = a.invested ? p / a.invested * 100 : 0; return `<div class="item" data-asset="${a.id}"><div class="em">${ASSET_TYPES[a.type] || '📦'}</div><div class="body"><div class="row between"><div class="t">${esc(a.name)}</div><b class="amt">${inr(a.current)}</b></div><div class="row between small"><span class="muted">${esc(a.type)}${a.sip ? ` · SIP <span class="amt">${inr(a.sip)}</span>/mo` : ''}</span>${a.invested ? `<span class="pl ${p >= 0 ? 'ok-t' : 'bad-t'}">${p >= 0 ? '+' : ''}${pc.toFixed(1)}%</span>` : ''}</div></div></div>`; }).join('') : '<div class="empty"><div class="e">📈</div>No holdings yet.</div>';
  $('#liabs').innerHTML = S.liabilities.length ? S.liabilities.map(l => `<div class="item" data-liab="${l.id}"><div class="em">🏷️</div><div class="body"><div class="row between"><div class="t">${esc(l.name)}</div><b class="amt bad-t">${inr(l.outstanding)}</b></div><div class="muted small">${l.emi ? `EMI <span class="amt">${inr(l.emi)}</span>/mo` : ''}${l.rate ? ` · ${l.rate}%` : ''}</div></div></div>`).join('') : '<div class="muted small" style="padding:0 4px">No liabilities. 🙌</div>';
  const applied = S.ipos.length, allotted = S.ipos.filter(p => p.status === 'Allotted' || p.status === 'Sold').length, gains = sum(S.ipos, p => p.gain);
  $('#ipoStats').innerHTML = `<div class="card stat" style="padding:12px"><div class="k">Applied</div><div class="v" style="font-size:18px">${applied}</div></div><div class="card stat" style="padding:12px"><div class="k">Allotment</div><div class="v" style="font-size:18px">${applied ? Math.round(allotted / applied * 100) + '%' : '—'}</div></div><div class="card stat" style="padding:12px"><div class="k">Net gain</div><div class="v amt ${gains >= 0 ? 'ok-t' : 'bad-t'}" style="font-size:18px">${inrShort(gains)}</div></div>`;
  $('#ipos').innerHTML = [...S.ipos].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(p => `<div class="item" data-ipo="${p.id}"><div class="em">🔔</div><div class="body"><div class="row between"><div class="t">${esc(p.name)}</div><span class="chip ${p.status === 'Allotted' ? 'ok' : p.status === 'Not allotted' ? 'bad' : p.status === 'Sold' ? 'acc' : 'warn'}">${p.status}</span></div><div class="muted small">${fmtShort(p.date)} · ${p.lots} lot${p.lots > 1 ? 's' : ''} · <span class="amt">${inr(p.amount)}</span>${p.gain != null ? ` · <span class="amt ${p.gain >= 0 ? 'ok-t' : 'bad-t'}">${p.gain >= 0 ? '+' : ''}${inr(p.gain)}</span>` : ''}</div></div></div>`).join('');

  // goals
  $('#goals').innerHTML = gs.length ? gs.map(({ g, s }) => { const p = Math.min(100, g.saved / g.target * 100); return `<div class="card" data-goal="${g.id}" style="cursor:pointer"><div class="row between"><div class="row"><span style="font-size:26px">${esc(g.emoji)}</span><div><div class="bold">${esc(g.name)}</div><div class="muted small">${g.deadline ? 'by ' + fmtDate(g.deadline) : 'no deadline'}</div></div></div><b style="font-size:20px">${p.toFixed(0)}%</b></div><div class="bar" style="margin:12px 0 8px;height:10px"><i style="width:${p}%"></i></div><div class="row between small"><span class="muted">${A(g.saved)} of ${A(g.target)}</span>${s.left <= 0 ? '<span class="ok-t bold">Achieved 🎉</span>' : s.perMonth ? `<span>Need <b class="amt">${inr(s.perMonth)}</b>/mo · ${s.months} mo</span>` : ''}</div><div class="row" style="margin-top:10px"><button class="btn sm" data-addg="${g.id}">+ Add money</button></div></div>`; }).join('') : `<div class="empty"><div class="e">🎯</div>No goals yet.<br>Emergency fund, house down payment, a trip — tap <b>+</b>.</div>`;
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const d = e.target.closest('[data-pay],[data-tx],[data-asset],[data-liab],[data-ipo],[data-goal],[data-addg],[data-bill],[data-goto]');
  if (!d) return;
  const ds = d.dataset;
  if (ds.pay) { e.stopPropagation(); return payBill(S.bills.find(b => b.id === ds.pay)); }
  if (ds.addg) {
    e.stopPropagation(); const g = S.goals.find(x => x.id === ds.addg);
    return sheet('Add to ' + g.name, `<label class="f"><span>Amount (₹)</span><input type="number" name="amt" min="1" required></label>`, { submitText: 'Add', onSubmit: v => { g.saved = (+g.saved || 0) + (+v.amt || 0); save(); toast('Nice! 💪'); } });
  }
  if (ds.tx) txnForm(S.txns.find(x => x.id === ds.tx));
  if (ds.asset) assetForm(S.assets.find(x => x.id === ds.asset));
  if (ds.liab) liabForm(S.liabilities.find(x => x.id === ds.liab));
  if (ds.ipo) ipoForm(S.ipos.find(x => x.id === ds.ipo));
  if (ds.goal) goalForm(S.goals.find(x => x.id === ds.goal));
  if (ds.bill) billForm(S.bills.find(x => x.id === ds.bill));
  if (ds.goto) go(ds.goto);
});
$('#fab').onclick = () => ({ invest: assetForm, goals: goalForm }[tab] || txnForm)();
$('#btnAsset').onclick = () => assetForm(); $('#btnLiab').onclick = () => liabForm(); $('#btnIpo').onclick = () => ipoForm();
$('#btnBill').onclick = () => billForm(); $('#btnBudget').onclick = budgetForm;
const shiftMonth = n => { const d = new Date(curMonth + '-01T00:00'); d.setMonth(d.getMonth() + n); curMonth = isoDate(d).slice(0, 7); render(); };
$('#mPrev').onclick = () => shiftMonth(-1); $('#mNext').onclick = () => shiftMonth(1);
$('#btnHide').onclick = () => { S.settings.hide = !S.settings.hide; store.save(S); render(); };
$('#btnBackup').onclick = () => backupSheet('wealth-os', store, () => S, d => { S = d; save(); },
  '<button type="button" class="btn" id="csvExp">📄 Export transactions (.csv)</button>');
document.addEventListener('click', e => {
  if (e.target.id === 'csvExp') download(`transactions-${today()}.csv`, 'date,kind,category,amount,note\n' + S.txns.map(t => [t.date, t.kind, t.category, t.amount, '"' + String(t.note || '').replace(/"/g, '""') + '"'].join(',')).join('\n'), 'text/csv');
});
const go = tabs(t => tab = t);
snapshot(); store.save(S); render();
registerSW();
