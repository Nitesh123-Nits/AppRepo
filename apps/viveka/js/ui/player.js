import { html, paint, paragraphs, toast, ask, percent, plural } from './html.js';
import { icon, questionChart, loopMap } from './art.js';
import { store } from '../data/store.js';
import { api } from '../data/api.js';
import { SUBS, DIFFICULTY, CONFIDENCE, SKILLS } from '../core/taxonomy.js';
import { rng, mean } from '../core/util.js';
import { evaluateOpen, evaluateIdeas, analyse, needsHelp, MIN_WORDS } from '../core/reasoning.js';
import { HELP_MESSAGE } from '../core/coach.js';
import { scorePath, countEnds } from '../core/sims.js';

/**
 * Plays a list of exercises. Options:
 *   title, back            where "close" and "finish" lead
 *   seconds                time limit per question (timed mode); no second try then
 *   exam                   no hints or feedback until the end
 *   explain                ask for the reasoning before the answer is shown
 *   clock                  show time used, without a limit
 *   onDone(results)        called once when the last exercise is finished; may return extra content for the summary
 */
let session = null;
export const currentSession = () => session;
export function startSession(items, options) { session = { items: items.filter(Boolean), i: 0, results: [], began: Date.now(), ...options }; location.hash = '#/session'; if (location.hash === '#/session') dispatchEvent(new Event('hashchange')); }

/** "Passage. Question?" is shown as material in one voice and the question in the other. */
export function splitQuestion(text) {
  const lines = text.split('\n'), last = lines.pop(), m = /^(.*[.!?:"”)]\s+)?([^.!?]*(?:\([^)]*\)[^.!?]*)?\?)$/s.exec(last);
  if (!m || (!m[1] && !lines.length)) return { passage: '', ask: text };
  return { passage: [...lines, m[1]?.trim()].filter(Boolean).join('\n'), ask: m[2].trim() };
}

export function playerView() {
  if (!session?.items.length) { location.replace('#/'); return { title: 'Today', body: html`` }; }
  const s = session;
  let root, timer, state;
  const item = () => s.items[s.i];
  const stop = () => { clearInterval(timer); timer = null; };

  function show() {
    stop();
    const it = item();
    state = { began: Date.now(), phase: 'answer', options: it.options ? (it.generated ? it.options : rng(`${it.id}${s.began}`).shuffle(it.options)) : null, out: [], tries: 0, text: '', ideas: [], lenses: 0, picks: [], signs: (it.links ?? []).map(() => null), rows: (it.rows ?? []).map(() => null), covered: new Set() };
    draw(); scrollTo(0, 0); root.querySelector('h1,h2')?.focus?.();
    if (s.seconds || s.clock) { tick(); timer = setInterval(tick, 500); }
  }
  function tick() {
    const el = root.querySelector('.clock'); if (!el) return;
    const used = (Date.now() - state.began) / 1000, left = s.seconds ? Math.max(0, Math.ceil(s.seconds - used)) : Math.floor(used);
    el.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (s.seconds && state.phase === 'answer') { el.classList.toggle('low', left <= 10); if (left === 0) { state.late = true; finishChoice(null); } }
  }
  const head = () => html`<div class="bar"><button class="iconbtn" data-act="close" aria-label="Close and leave">${icon('close')}</button><div class="steps" role="img" aria-label="Exercise ${s.i + 1} of ${s.items.length}">${s.items.map((_, i) => html`<i class="${i < s.i ? 'on' : i === s.i ? 'now' : ''}"></i>`)}</div>${s.seconds || s.clock ? html`<span class="clock" role="timer"></span>` : ''}</div>`;
  const meta = it => html`<p class="meta">${[it.sub === 'case' ? it.title : SUBS[it.sub]?.name, DIFFICULTY[it.level]].filter(Boolean).join(', ')}</p>`;
  const draw = () => paint(root, html`<div class="play">${head()}${({ choice, sort, open, ideas, reflect, loop, sim })[item().kind]()}</div>`);
  const redraw = () => { const y = scrollY; draw(); scrollTo(0, y); if (s.seconds || s.clock) tick(); };

  async function record(score, extra = {}) {
    const it = item();
    const ms = Date.now() - state.began;
    s.results.push({ item: it, score, ...extra });
    await store.addAttempt({ item: it.id, kind: it.kind, skill: it.skill ?? 'reflection', sub: it.sub ?? 'reflection', level: it.level, score, conf: extra.conf ?? null, ms, mode: s.mode ?? 'practice' });
  }
  const nextButton = (label) => html`<div class="dock"><button class="btn wide" data-act="next">${label ?? (s.i + 1 < s.items.length ? 'Next exercise' : 'Finish')}</button></div>`;
  const saveLink = it => s.exam || it.id.startsWith('gen:') ? '' : html`<button class="btn quiet" data-act="save">${store.isSaved(it.id) ? 'Saved' : 'Save this exercise'}</button>`;

  /* ----- choice ----- */
  function choice() {
    const it = item(), { passage, ask } = splitQuestion(it.text), done = state.phase === 'done';
    const body = it.passage ? paragraphs(it.passage) : passage ? paragraphs(passage) : null;
    return html`${meta(it)}<h1 class="sr" tabindex="-1">${it.title}</h1>
      ${it.passage ? html`<div class="passage">${body}</div><h2 class="ask">${it.text}</h2>` : html`${body ? html`<div class="passage">${body}</div>` : ''}${it.chart ? questionChart(it.chart, false) : ''}<h2 class="ask">${ask}</h2>`}
      <div class="opts" role="radiogroup" aria-label="Answers">${state.options.map((o, i) => {
        if (!done) return state.out.includes(i) ? html`<button class="opt out" disabled><span class="mark"></span><span>${o.t}</span></button>` : html`<button class="opt" role="radio" aria-checked="${state.sel === i}" data-act="pick" data-i="${i}"><span class="mark"></span><span>${o.t}</span></button>`;
        const mine = state.sel === i || state.out.includes(i);
        return html`<div class="opt shown ${o.ok ? 'good' : mine ? 'miss' : ''}"><span class="mark">${o.ok ? icon('check') : mine ? icon('close') : ''}</span><span>${o.t}</span><span class="why">${o.why}</span></div>`;
      })}</div>
      ${!done && state.hint ? html`<p class="note" role="status"><strong>Not yet.</strong> ${state.hint}</p>` : ''}
      ${s.explain && !done ? html`<div class="field"><label for="why">Why? Explain your choice before you see the answer.</label><textarea maxlength="2000" id="why" class="short" data-input="reason" placeholder="I think so because…">${state.reason ?? ''}</textarea></div>` : ''}
      ${done ? feedback(it) : state.sel == null ? '' : html`<div class="dock">${s.seconds || state.tries ? html`<button class="btn wide" data-act="submit" data-c="">Check</button>` : html`<p id="sure">How sure are you?</p><div class="sure" aria-labelledby="sure">${Object.entries(CONFIDENCE).map(([c, v]) => html`<button class="btn" data-act="submit" data-c="${c}">${v.name}</button>`)}</div>`}</div>`}`;
  }
  function feedback(it) {
    const r = s.results.at(-1);
    const line = state.late ? 'Out of time' : r.score === 1 ? 'Right' : r.score > 0 ? 'Right on the second try' : 'Not this time';
    const sure = r.conf === 3 && r.score < 1 ? 'You were certain. Mistakes like this one teach you the most.' : r.conf === 1 && r.score === 1 ? 'You called it a guess. Which part of your reasoning did you not trust?' : '';
    return html`<p class="verdict ${r.score > 0 ? 'y' : 'n'}" role="status">${line}</p>${sure ? html`<p>${sure}</p>` : ''}
      ${it.chart ? html`<h3>${it.chart.type === 'bar' ? 'The same figures with the axis starting at zero' : 'The full series'}</h3>${questionChart(it.chart, true)}` : ''}
      <div class="take">${it.approach ? html`<div><h3>How to think about it</h3><p>${it.approach}</p></div>` : ''}${it.use ? html`<div><h3>Where it helps</h3><p>${it.use}</p></div>` : ''}${it.goal ? html`<div><h3>What this trains</h3><p>${it.goal}</p></div>` : ''}
      ${state.reason ? html`<div><h3>Your reasoning</h3><p class="passage">${state.reason}</p><p class="small">Compare it with "How to think about it". Did you reach the answer by the same route?</p></div>` : ''}</div>
      <div class="row">${saveLink(it)}<a class="btn quiet" href="#/coach">Ask the coach about it</a></div>${nextButton()}`;
  }
  async function finishChoice(conf) {
    const it = item(), ok = state.sel != null && state.options[state.sel].ok === true && !state.late;
    const twice = !s.seconds && !s.exam && state.options.length > 2;
    if (!ok && twice && state.tries === 0) { state.firstConf = conf; state.tries = 1; state.out.push(state.sel); state.sel = null; state.hint = SUBS[it.sub]?.hint; return redraw(); }
    state.phase = 'done'; clearInterval(timer);
    await record(ok ? (state.tries ? 0.5 : 1) : 0, { conf: state.tries ? state.firstConf : conf });
    if (state.reason?.trim()) await store.saveEntry({ type: 'reasoning', item: it.id, title: it.title, text: state.reason.trim(), data: { score: s.results.at(-1).score } });
    if (s.exam) return next();
    redraw(); root.querySelector('.verdict')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  /* ----- sort ----- */
  function sort() {
    const it = item(), done = state.phase === 'done';
    return html`${meta(it)}${it.passage ? html`<div class="passage">${paragraphs(it.passage)}</div>` : ''}<h2 class="ask">${it.text}</h2>
      ${it.rows.map((r, i) => html`<div class="sortrow"><p>${r.t}</p><div class="seg" role="group" aria-label="${r.t}">${it.bins.map((b, j) => html`<button class="chip ${done ? j === r.bin ? 'good' : state.rows[i] === j ? 'miss' : '' : ''}" aria-pressed="${state.rows[i] === j}" ${done ? 'disabled' : ''} data-act="bin" data-i="${i}" data-j="${j}">${b}</button>`)}</div></div>`)}
      ${done ? html`<p class="verdict ${s.results.at(-1).score > .5 ? 'y' : 'n'}" role="status">${it.rows.filter((r, i) => r.bin === state.rows[i]).length} of ${it.rows.length} right</p><p>A fact can be checked, even if it turns out to be false. An assumption is something that the text needs but never says.</p>${nextButton()}`
        : html`<div class="dock"><button class="btn wide" data-act="checksort" ${state.rows.includes(null) ? 'disabled' : ''}>Check</button></div>`}`;
  }

  /* ----- cause-and-effect map ----- */
  function loop() {
    const it = item(), done = state.phase === 'done', ready = !state.signs.includes(null) && state.type;
    return html`${meta(it)}<h1 class="ask">${it.title}</h1><div class="passage">${paragraphs(it.text)}</div>${loopMap(it.links, done ? it.links.map(l => l.sign) : state.signs, done ? it.loop : null)}
      <h2 class="ask">If the first one goes up, what happens to the second?</h2>
      ${it.links.map((l, i) => html`<div class="sortrow"><p>${l.from} → ${l.to}</p><div class="seg" role="group" aria-label="${l.from} to ${l.to}">${[['+', 'Goes up too'], ['-', 'Goes down']].map(([v, name]) => html`<button class="chip ${done ? v === l.sign ? 'good' : state.signs[i] === v ? 'miss' : '' : ''}" aria-pressed="${state.signs[i] === v}" ${done ? 'disabled' : ''} data-act="sign" data-i="${i}" data-v="${v}">${name}</button>`)}</div>${done ? html`<p class="small">${l.why}</p>` : ''}</div>`)}
      <div class="sortrow"><p>And the loop as a whole?</p><div class="seg">${[['R', 'Reinforces itself'], ['B', 'Balances itself']].map(([v, name]) => html`<button class="chip ${done ? v === it.loop ? 'good' : state.type === v ? 'miss' : '' : ''}" aria-pressed="${state.type === v}" ${done ? 'disabled' : ''} data-act="looptype" data-v="${v}">${name}</button>`)}</div></div>
      ${done ? html`<p class="verdict ${s.results.at(-1).score > .7 ? 'y' : 'n'}" role="status">${percent(s.results.at(-1).score)} right</p><p>${it.insight}</p>${nextButton()}` : html`<div class="dock"><button class="btn wide" data-act="checkloop" ${ready ? '' : 'disabled'}>Check the map</button></div>`}`;
  }

  /* ----- written answers ----- */
  const wordCount = () => state.text.trim().split(/\s+/).filter(Boolean).length;
  function open() {
    const it = item();
    const material = html`${meta(it)}${it.passage ? html`<div class="passage">${paragraphs(it.passage)}</div><h2 class="ask">${it.text}</h2>` : html`<h1 class="ask">${it.title}</h1><div class="passage">${paragraphs(it.text)}</div>`}
      ${it.steps ? html`<details><summary>Steps of this method</summary><ol>${it.steps.map(x => html`<li>${x}</li>`)}</ol></details>` : ''}`;
    if (state.phase === 'answer') return html`${material}<div class="field"><label for="answer">Your reasoning</label><textarea maxlength="20000" id="answer" data-input="text">${state.text}</textarea><p class="small" id="count">${countLine()}</p></div>
      ${state.nudge ? html`<p class="note" role="status"><strong>Before you compare:</strong> ${state.nudge}</p>` : ''}
      <div class="dock"><button class="btn wide" data-act="${state.nudge ? 'compare' : 'nudge'}" ${wordCount() < MIN_WORDS ? 'disabled' : ''}>${state.nudge ? 'Compare my answer' : 'I have thought it through'}</button></div>`;
    if (state.phase === 'compare') return html`${material}<div class="passage">${paragraphs(state.text)}</div><h2>Which of these did you consider?</h2><p class="small">Good answers can differ. Tick only what your text really says.</p>
      <div class="checks">${it.points.map((p, i) => html`<label><input type="checkbox" data-act="cover" data-i="${i}" ${state.covered.has(i) ? 'checked' : ''}><span>${p}</span></label>`)}</div><div class="dock"><button class="btn wide" data-act="finishopen">See my evaluation</button></div>`;
    const e = state.result;
    return html`${material}<h2 class="verdict y" role="status">Reasoning: ${percent(e.score)}</h2><p>You covered ${e.covered} of ${it.points.length} considerations. ${e.missed.length ? 'Worth adding:' : 'You missed none of them.'}</p>
      ${e.missed.length ? html`<ul>${e.missed.map(m => html`<li>${m}</li>`)}</ul>` : ''}<h3 class="field">Reasoning moves in your text</h3><ul class="moves">${e.signals.map(x => html`<li class="${x.found ? 'yes' : 'no'}">${icon(x.found ? 'check' : 'next')}<span>${x.name}${x.found ? '' : html`<br><small>${x.ask}</small>`}</span></li>`)}</ul>
      ${e.flags.length ? html`<h3 class="field">Worth a second look</h3><ul class="moves">${e.flags.slice(0, 3).map(f => html`<li class="no">${icon('next')}<span>${f.name}<br><small>${f.ask}</small></span></li>`)}</ul>` : ''}
      <p class="small">This check finds patterns in your words. It cannot judge whether your argument is right.</p>
      ${state.ai ? html`<div class="do"><h3>From the AI coach</h3><p>${state.ai.summary}</p>${state.ai.strengths.length ? html`<h3 class="field">Strong</h3><ul>${state.ai.strengths.map(x => html`<li>${x}</li>`)}</ul>` : ''}${state.ai.gaps.length ? html`<h3 class="field">Gaps</h3><ul>${state.ai.gaps.map(x => html`<li>${x}</li>`)}</ul>` : ''}<h3 class="field">A question for you</h3><p>${state.ai.question}</p></div>` : store.account?.ai && api.signedIn() ? html`<button class="btn quiet" data-act="ai" ${state.waiting ? 'disabled' : ''}>${state.waiting ? 'Reading your answer…' : 'Ask the AI coach for a review'}</button>` : ''}
      <p class="small field">Your answer is in your journal.</p>${nextButton()}`;
  }
  const countLine = () => { const n = wordCount(); return n < MIN_WORDS ? `${MIN_WORDS - n} more words until you can continue. Write as you would to a colleague.` : plural(n, 'word'); };
  async function finishOpen() {
    const it = item(), covered = [...state.covered], e = evaluateOpen(state.text, it.points, covered);
    state.result = { ...e, covered: covered.length, missed: it.points.filter((_, i) => !state.covered.has(i)) };
    state.phase = 'done';
    await record(e.score);
    const entry = await store.saveEntry({ type: s.assignment ? 'assignment' : 'answer', item: s.assignment ?? it.id, title: it.title, text: state.text.trim(), data: { score: e.score, task: it.text, missed: state.result.missed, flags: e.flags.map(f => f.type) } });
    state.entry = entry.id; redraw(); scrollTo(0, 0);
  }

  /* ----- ideas ----- */
  function ideas() {
    const it = item(), done = state.phase === 'done';
    const list = html`<ul class="ideas">${state.ideas.map((x, i) => html`<li><span>${x}</span>${done ? html`<button class="iconbtn" aria-pressed="${state.best === i}" data-act="best" data-i="${i}" aria-label="Choose this idea: ${x}">${icon('save')}</button>` : html`<button class="iconbtn" data-act="drop" data-i="${i}" aria-label="Remove: ${x}">${icon('close')}</button>`}</li>`)}</ul>`;
    if (done) { const e = state.result; return html`${meta(it)}<h1 class="ask">${it.title}</h1><p class="verdict y" role="status">${plural(e.count, 'idea')}</p><p>${e.count >= it.target ? 'You passed the target.' : `The target was ${it.target}.`} ${e.variety < .7 ? 'Several ideas begin in the same way. Next time, jump to a completely different area after each one.' : 'They go in different directions, which matters more than the number.'} Ideas that come late in the list are often the more original ones.</p><h2 class="ask">Which one would you really try? Mark it.</h2>${list}${nextButton()}`; }
    return html`${meta(it)}<h1 class="ask">${it.title}</h1><div class="passage">${paragraphs(it.text)}</div><p>Aim for ${it.target} ideas. Do not judge them yet.</p>${list}
      <form class="add" data-form="idea"><label class="sr" for="idea">New idea</label><input id="idea" type="text" maxlength="200" autocomplete="off" placeholder="An idea"><button class="btn">Add</button></form>
      ${it.lenses.slice(0, state.lenses).map(l => html`<p class="lens">${l}</p>`)}
      <div class="row">${state.lenses < it.lenses.length ? html`<button class="btn quiet" data-act="lens">Push me in a new direction</button>` : ''}</div><div class="dock"><button class="btn wide" data-act="finishideas" ${state.ideas.length < 3 ? 'disabled' : ''}>${state.ideas.length < 3 ? `${3 - state.ideas.length} more to finish` : `Finish with ${plural(state.ideas.length, 'idea')}`}</button></div>`;
  }

  /* ----- reflection ----- */
  function reflect() {
    const it = item();
    if (state.phase === 'done') return html`<p class="meta">Reflection</p><h1 class="ask">${it.text}</h1><div class="passage">${paragraphs(state.text)}</div>${state.help ? html`<p class="note" role="status">${HELP_MESSAGE}</p>` : html`<p>Saved in your journal. Reading it again in a month is part of the exercise.</p>`}${nextButton()}`;
    return html`<p class="meta">Reflection</p><h1 class="ask">${it.text}</h1><div class="field"><label class="sr" for="answer">Your reflection</label><textarea maxlength="20000" id="answer" data-input="text">${state.text}</textarea><p class="small">Nobody scores this. Two honest sentences are enough.</p></div><div class="dock"><button class="btn wide" data-act="finishreflect" ${wordCount() < 5 ? 'disabled' : ''}>Save my reflection</button></div>`;
  }

  /* ----- decision simulation ----- */
  function sim() {
    const it = item(), path = scorePath(it, state.picks);
    const last = path.steps.at(-1);
    if (path.end && state.phase === 'done') return html`<p class="meta">${it.title}</p><h1 class="ask">How it turned out</h1><p class="outcome">${path.end}</p><h2 class="ask">How you decided: ${percent(path.score)}</h2><p class="small">Compared with the best choice you had at each step. A good process can end badly, and a poor one can be lucky.</p>${dimBars(path.dims)}
      <h2 class="ask">Your path</h2><ul class="list">${path.steps.map(x => html`<li><div class="item"><strong>${x.choice.t}</strong><span>${x.choice.note}</span></div></li>`)}</ul><div class="row"><button class="btn quiet" data-act="again">Try another path (${countEnds(it)} endings)</button></div>${nextButton()}`;
    if (state.note) return html`<p class="meta">${it.title}</p><div class="passage">${last.choice.t}</div><p class="ask">${last.choice.note}</p><div class="dock"><button class="btn wide" data-act="goon">${path.end ? 'See what happens' : 'Continue'}</button></div>`;
    const node = it.nodes[path.at];
    return html`<p class="meta">${it.title}</p>${state.picks.length ? '' : html`<h1 class="sr">${it.title}</h1><div class="passage">${paragraphs(it.intro)}</div>`}<h2 class="ask">${node.text}</h2><div class="opts">${node.choices.map((c, i) => html`<button class="opt" data-act="decide" data-i="${i}"><span class="mark"></span><span>${c.t}</span></button>`)}</div>`;
  }

  /* ----- end ----- */
  async function next() {
    if (s.i + 1 < s.items.length) { s.i++; return show(); }
    stop();
    const extra = await s.onDone?.(s.results, s);
    const scored = s.results.filter(r => r.item.kind !== 'reflect'), score = scored.length ? mean(scored.map(r => r.score)) : null;
    if (s.items.length === 1 && !extra) { const back = s.back ?? '#/'; session = null; location.hash = back; return; }
    const missed = scored.filter(r => r.score < .6), certain = scored.filter(r => r.conf === 3 && r.score < 1).length;
    paint(root, html`<div class="play"><p class="meta" style="margin-top:28px">${s.title}</p><h1>${score == null ? 'Done' : `${percent(score)} overall`}</h1><p class="intro">${plural(s.items.length, 'exercise')} in ${plural(Math.max(1, Math.round((Date.now() - s.began) / 60000)), 'minute')}.${certain ? ` You were certain and wrong ${certain === 1 ? 'once' : `${certain} times`}: start there.` : ''}</p>${extra ?? ''}
      ${s.exam ? '' : missed.length ? html`<h2>Look at these again</h2>` : scored.length ? html`<p>You solved all of them well. The next set will be harder.</p>` : ''}
      <ul class="list">${(s.exam ? scored : missed).map(r => html`<li><details class="item"><summary><strong>${r.item.title}</strong> <span class="tag ${r.score >= .6 ? 'ok' : ''}">${SUBS[r.item.sub]?.name ?? SKILLS[r.item.skill] ?? ''}, ${percent(r.score)}</span></summary>${r.item.options ? html`<p>${r.item.text}</p><p><strong>${r.item.options.find(o => o.ok).t}</strong></p><p>${r.item.options.find(o => o.ok).why}</p>` : ''}${r.item.approach ? html`<p class="small">${r.item.approach}</p>` : ''}</details></li>`)}</ul>
      <div class="row"><a class="btn" href="${s.back ?? '#/'}">Done</a>${s.again ? html`<button class="btn quiet" data-act="restart">Another set</button>` : ''}</div></div>`);
    scrollTo(0, 0); s.finished = true;
  }

  const act = {
    async close() { if (!s.finished && s.i > 0 && !await ask('Leave this set? The exercises you have finished are saved.', 'Leave')) return; const back = s.back ?? '#/'; session = null; location.hash = back; },
    next, restart: () => s.again(),
    pick(el) { state.sel = +el.dataset.i; redraw(); root.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true }); },
    submit(el) {
      if (s.explain && (state.reason ?? '').trim().split(/\s+/).filter(Boolean).length < 5) { toast('Write at least a few words about why.'); return root.querySelector('#why')?.focus(); }
      if (s.seconds || state.tries) return finishChoice(state.firstConf ?? null);
      return finishChoice(+el.dataset.c);
    },
    save: async el => { await store.toggleSaved(item().id); el.textContent = store.isSaved(item().id) ? 'Saved' : 'Save this exercise'; },
    bin(el) { state.rows[el.dataset.i] = +el.dataset.j; redraw(); },
    async checksort() { const it = item(); state.phase = 'done'; await record(it.rows.filter((r, i) => r.bin === state.rows[i]).length / it.rows.length); redraw(); },
    sign(el) { state.signs[el.dataset.i] = el.dataset.v; redraw(); }, looptype(el) { state.type = el.dataset.v; redraw(); },
    async checkloop() { const it = item(); state.phase = 'done'; await record((it.links.filter((l, i) => l.sign === state.signs[i]).length + (it.loop === state.type ? 1 : 0)) / (it.links.length + 1)); redraw(); },
    nudge() {
      if (needsHelp(state.text)) { state.nudge = HELP_MESSAGE; return redraw(); }
      const a = analyse(state.text), flag = a.flags.find(f => f.type !== 'vague'), missing = a.signals.find(x => !x.found);
      state.nudge = flag?.ask ?? missing?.ask ?? 'Which sentence of yours is the weakest? Make it stronger or take it out.'; redraw(); root.querySelector('.note').scrollIntoView({ block: 'center' });
    },
    compare() { state.phase = 'compare'; redraw(); scrollTo(0, 0); },
    cover(el) { if (el.checked) state.covered.add(+el.dataset.i); else state.covered.delete(+el.dataset.i); }, finishopen: finishOpen,
    async ai() {
      const it = item(); state.waiting = true; redraw();
      try { state.ai = await api.review(`${it.passage ?? ''}\n${it.text}`.trim(), state.text, it.points); const e = store.entries.find(x => x.id === state.entry); if (e) await store.saveEntry({ ...e, data: { ...e.data, ai: state.ai } }); } catch (e) { toast(e.message); }
      state.waiting = false; redraw();
    },
    drop(el) { state.ideas.splice(+el.dataset.i, 1); redraw(); }, lens() { state.lenses++; redraw(); },
    async finishideas() { const it = item(); state.result = evaluateIdeas(state.ideas, it.target, state.lenses); state.phase = 'done'; await record(state.result.score); state.entry = (await store.saveEntry({ type: 'ideas', item: it.id, title: it.title, text: state.ideas.join('\n'), data: { task: it.text, score: state.result.score } })).id; redraw(); scrollTo(0, 0); },
    async best(el) { state.best = +el.dataset.i; const e = store.entries.find(x => x.id === state.entry); await store.saveEntry({ ...e, data: { ...e.data, best: state.ideas[state.best] } }); redraw(); },
    async finishreflect() { const it = item(); state.help = needsHelp(state.text); state.phase = 'done'; await record(1); await store.saveEntry({ type: 'reflection', item: it.id, title: it.text, text: state.text.trim(), data: null }); redraw(); },
    async decide(el) { state.picks.push(+el.dataset.i); state.note = true; draw(); scrollTo(0, 0); },
    async goon() {
      state.note = false; const it = item(), path = scorePath(it, state.picks);
      if (path.end) { state.phase = 'done'; if (!state.scored) { state.scored = true; await record(path.score); await store.saveEntry({ type: 'decision', item: it.id, title: it.title, text: path.steps.map(x => x.choice.t).join('\n'), data: { score: path.score, end: path.end, dims: Object.fromEntries(path.dims.map(d => [d.id, d.value])) } }); } }
      draw(); scrollTo(0, 0);
    },
    again() { state.picks = []; state.phase = 'answer'; draw(); scrollTo(0, 0); },
  };
  return {
    title: s.title, focus: true, body: html``, act,
    mounted(el) { root = el; show(); }, leave: stop,
    input(el) {
      if (el.dataset.input === 'reason') state.reason = el.value;
      if (el.dataset.input === 'text') { state.text = el.value; const c = root.querySelector('#count'); if (c) c.textContent = countLine(); const b = root.querySelector('.dock .btn'); if (b) b.disabled = wordCount() < (item().kind === 'reflect' ? 5 : MIN_WORDS); }
    },
    submit(form) { const input = form.querySelector('input'), v = input.value.trim(); if (!v) return; if (state.ideas.some(x => x.toLowerCase() === v.toLowerCase())) return toast('You already have that one.'); state.ideas.push(v); redraw(); root.querySelector('#idea').focus({ preventScroll: true }); },
  };
}
export const dimBars = dims => html`<div class="dims">${dims.map(d => html`<div class="dim"><b>${d.name}</b><span>${d.value == null ? 'not tested' : percent(d.value)}</span><span class="track"><i style="width:${Math.round((d.value ?? 0) * 100)}%"></i></span></div>`)}</div>`;
