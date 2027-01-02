import { html, paragraphs, percent, plural, dateText, toast, paint, ask } from './html.js';
import { icon, swan, pad, water, lineChart } from './art.js';
import { content } from '../data/content.js';
import { store } from '../data/store.js';
import { api, cleanUrl } from '../data/api.js';
import { SKILLS, SUBS, DIFFICULTY, DOMAINS, SYSTEM_SUBS, subsOf } from '../core/taxonomy.js';
import { DAILY_SLOTS, dailyChallenge } from '../core/scheduler.js';
import { calibration, topics, streak, report, accuracy, MIN_ATTEMPTS } from '../core/scoring.js';
import { FLAG_NAMES, SIGNAL_NAMES, analyse } from '../core/reasoning.js';
import { roadmapState, PASS } from '../core/roadmap.js';
import { dayKey, addDays, groupBy, mean } from '../core/util.js';
import { queueModel, stockModel, fishModel } from '../core/models.js';
import { countEnds } from '../core/sims.js';
import { MODES, startMode, startTopics, startDaily, startAssessment, startAssignment, startLink, overview } from './sessions.js';
import { dimBars } from './player.js';

const back = (href, text) => html`<a class="crumb" href="${href}">${icon('back')}${text}</a>`;
const row = (href, title, text, tag = icon('next')) => html`<li><a class="item" href="${href}"><strong>${title}</strong><span>${text}</span>${tag}</a></li>`;
const doneTag = id => { const a = store.attempts.filter(x => x.item === id || x.item.startsWith(`${id}.`)); return a.length ? html`<span class="tag ok">${percent(accuracy(a.slice(-8)))}</span>` : undefined; };
const missing = () => ({ title: 'Not found', body: html`<h1>This page does not exist</h1><p class="intro">The link may be old.</p><a class="btn" href="#/">Go to today</a>` });

/* ---------- today ---------- */
const SPOTS = [[24, 90, 9, 32], [72, 166, 22, 62], [27, 252, 36, 32], [72, 336, 50, 64], [27, 418, 64, 32], [72, 500, 78, 62], [27, 574, 91, 32]];
export function todayView() {
  if (!store.settings.startLevel) return welcomeView();
  const plan = store.daily(content.pack), now = DAILY_SLOTS.findIndex(s => plan.done[s.id] == null), all = now < 0;
  const st = streak(store.attempts), here = SPOTS[all ? 6 : now], weak = topics(store.attempts)[0], ch = dailyChallenge(content.pack, dayKey()), chDone = store.attempts.some(a => a.item === ch.id && dayKey(new Date(a.at)) === dayKey());
  const road = roadmapState(content.pack.roadmap, learned()).find(l => l.state === 'current');
  const left = DAILY_SLOTS.length - Object.keys(plan.done).length;
  return {
    title: 'Today', tab: 'today',
    body: html`<h1>${all ? 'You crossed the lake' : left === 7 ? 'Seven thoughts for today' : `${left} to go today`}</h1>
      <div class="lake">${water()}${DAILY_SLOTS.map((s, i) => { const [x, y, dx, dy] = SPOTS[i], state = plan.done[s.id] != null ? 'done' : i === now ? 'now' : 'wait'; return html`<button class="stop ${x < 50 ? 'r' : 'l'} ${state}" style="--x:${x}%;--y:${y}px;--dx:${dx}%;--dy:${dy}%" data-act="daily" data-slot="${s.id}">${pad(state)}<b>${s.name}<span class="sr">${state === 'done' ? ', done' : ''}</span></b></button>`; })}
        <div class="swan" style="--x:${here[0]}%;--y:${here[1]}px;--dx:${here[2]}%;--dy:${here[3]}%">${swan()}</div></div>
      <div class="under"><p>${st.current ? `${plural(st.current, 'day')} in a row${st.today ? '' : '. One exercise today keeps it going'}.` : 'Complete one exercise to begin a streak.'}</p>${all ? html`<a class="btn" href="#/train">Keep practising</a>` : html`<button class="btn" data-act="daily" data-slot="${DAILY_SLOTS[now].id}">${now === 0 && left === 7 ? 'Begin' : 'Continue'}: ${DAILY_SLOTS[now].name}</button>`}</div>
      <section><h2>Next for you</h2><ul class="list">
        ${road ? row(`#/level/${road.level.id}`, `Level ${content.pack.roadmap.indexOf(road.level) + 1}: ${road.level.name}`, road.read < road.level.lessons.length ? `Next lesson: ${road.level.lessons.find(l => !store.learning.lessons[l.id]).title}` : road.tested ? 'Your assignment is open.' : 'You are ready for the assessment.') : row('#/progress', 'You completed the roadmap', 'Keep your skills in shape with daily practice.')}
        <li><button class="item" data-act="mode" data-id="challenge"><strong>Daily challenge: ${ch.title}</strong><span>${SUBS[ch.sub].name}, ${DIFFICULTY[ch.level]}</span>${chDone ? html`<span class="tag ok">Done</span>` : icon('next')}</button></li>
        ${weak && weak.accuracy < .7 ? html`<li><button class="item" data-act="topic" data-sub="${weak.sub}"><strong>Strengthen: ${weak.name}</strong><span>${percent(weak.accuracy)} in your last ${weak.n} exercises. This is your weakest topic.</span>${icon('next')}</button></li>` : ''}
        ${row('#/coach', 'Think something through with the coach', 'Bring a belief or a decision. It asks, you think.')}</ul></section>`,
    act: { daily: el => startDaily(el.dataset.slot), mode: el => startMode(el.dataset.id), topic: el => startTopics([el.dataset.sub], SUBS[el.dataset.sub].name, '#/') },
  };
}
function welcomeView() {
  return {
    title: 'Welcome', focus: true,
    body: html`<div style="padding-top:28px">${swan('hero')}<h1>Learn how to think, not what to think</h1><p class="intro">In old Indian poetry, a swan can drink the milk out of milk mixed with water. The word for this is <em>viveka</em>: telling apart what is true from what only looks true. That can be practised, a few minutes a day.</p>
      <h2>Where would you like to begin?</h2><p class="small">The difficulty adapts to your answers from then on.</p><div class="list" style="margin-top:14px">${[[1, 'With the basics', 'I am new to this or a little out of practice.'], [2, 'With some experience', 'I know what a hidden assumption is.'], [3, 'With a challenge', 'I use structured reasoning at work or in my studies.']].map(([l, t, x]) => html`<button class="item" style="border-bottom:1px solid var(--line)" data-act="begin" data-l="${l}"><strong>${t}</strong><span>${x}</span>${icon('next')}</button>`)}</div>
      <p class="small" style="margin-top:20px">No account is needed. Your answers stay on this device. Scores show how you do in these exercises. They do not measure IQ.</p></div>`,
    act: { async begin(el) { scrollTo(0, 0); await store.setSettings({ startLevel: +el.dataset.l }); dispatchEvent(new Event('hashchange')); scrollTo(0, 0); } },
  };
}
const learned = () => ({ passed: store.learning.passed, lessons: store.learning.lessons, assignments: new Set(store.journal.filter(e => e.type === 'assignment').map(e => e.item)) });

/* ---------- train ---------- */
export function trainView() {
  const mod = (href, name, text, big) => html`<a class="module ${big ? 'big' : ''}" href="${href}"><strong>${name}</strong><span>${text}</span></a>`;
  return {
    title: 'Practise', tab: 'train',
    body: html`<h1>Practise</h1><p class="intro">Choose a way of practising, or go to a subject.</p>
      <ul class="list">${MODES.map(m => html`<li><button class="item" data-act="mode" data-id="${m.id}"><strong>${m.name}</strong><span>${m.text}</span>${icon('next')}</button></li>`)}</ul>
      <section><h2>Subjects</h2><div class="modules">${mod('#/m/critical', 'Critical thinking lab', 'Take real arguments apart: claims, assumptions, evidence, gaps', true)}${mod('#/m/logic', 'Logic', 'From if-then to liars')}${mod('#/biases', 'Biases', 'Twelve traps, and ways out')}${mod('#/methods', 'Problem solving', 'Twelve methods on real problems')}${mod('#/decide', 'Decisions', 'Choices with consequences')}${mod('#/arena', 'Debate', 'Argue both sides')}${mod('#/m/analysis', 'Reading evidence', 'Sources, numbers, charts')}${mod('#/creative', 'Creativity', 'More ideas, stranger ideas')}${mod('#/systems', 'Systems', 'Loops, delays, limits')}${mod('#/scenarios', 'Scenarios', 'Work, science, money, life')}</div></section>
      <section><h2>Read</h2><ul class="list">${row('#/library', 'Library', `${content.pack.library.length} articles on thinking, deciding and staying curious`)}${row('#/fallacies', 'Fallacy guide', `${content.pack.fallacies.length} common errors, each with the question that reveals it`)}${row('#/saved', 'Saved exercises', plural(store.savedIds.length, 'exercise'))}</ul></section>`,
    act: { mode: el => startMode(el.dataset.id) },
  };
}
const MODULES = {
  logic: ['Logic', 'Work out what really follows. Number sequences, syllogisms, orderings and liar puzzles are generated fresh, so you never run out.', () => subsOf('logic')],
  critical: ['Critical thinking lab', 'Each case is a short text full of claims. You find the point, the assumptions and the gaps, and then reach your own conclusion.', () => subsOf('critical').filter(s => s.id !== 'case')],
  analysis: ['Reading evidence', 'Judge sources, numbers, charts and studies, and notice when somebody is steering you.', () => subsOf('analysis').filter(s => !SYSTEM_SUBS.includes(s.id))],
};
let levelChoice = 0;
const levelPicker = () => html`<div class="chips" role="group" aria-label="Difficulty">${['Adapts to you', ...DIFFICULTY.slice(1)].map((d, i) => html`<button class="chip" aria-pressed="${levelChoice === i}" data-act="lvl" data-l="${i}">${d}</button>`)}</div>`;
const topicRows = subs => { const known = new Map(topics(store.attempts, { min: 1 }).map(t => [t.sub, t])); return subs.map(s => html`<li><button class="item" data-act="topic" data-sub="${s.id}"><strong>${s.name}</strong><span>${known.has(s.id) ? `${percent(known.get(s.id).accuracy)} in your last ${plural(known.get(s.id).n, 'exercise')}` : 'Not tried yet'}</span>${icon('next')}</button></li>`); };
const pickLevel = el => { levelChoice = +el.dataset.l; for (const c of el.parentElement.children) c.setAttribute('aria-pressed', c === el); };
export function moduleView(id) {
  const m = MODULES[id]; if (!m) return missing();
  const [name, text, subs] = m, here = `#/m/${id}`;
  return {
    title: name, tab: 'train',
    body: html`${back('#/train', 'Practise')}<h1>${name}</h1><p class="intro">${text}</p>
      ${id === 'critical' ? html`<section style="margin-top:0"><h2>Cases</h2><ul class="list">${content.pack.labs.map(l => row(`#/play/lab/${l.id}`, l.title, `${DIFFICULTY[l.level]}, ${l.topic}, ${l.steps.length} steps`, doneTag(l.id)))}</ul></section>` : ''}
      <section><h2>${id === 'critical' ? 'Single skills' : 'Topics'}</h2>${levelPicker()}<button class="btn" data-act="mix">Practise a mix</button><ul class="list" style="margin-top:20px">${topicRows(subs())}</ul></section>`,
    act: { lvl: pickLevel, mix: () => startTopics(subs().map(s => s.id), name, here, levelChoice), topic: el => startTopics([el.dataset.sub], SUBS[el.dataset.sub].name, here, levelChoice) },
  };
}

/* ---------- biases and methods ---------- */
export const biasesView = () => ({
  title: 'Biases', tab: 'train', body: html`${back('#/train', 'Practise')}<h1>Biases</h1><p class="intro">Everyone has these. Knowing their names helps little. Changing how you work helps a lot, so every page ends with something to do.</p><button class="btn" data-act="mix">Spot the bias: mixed</button><ul class="list" style="margin-top:24px">${content.pack.biases.map(b => row(`#/bias/${b.id}`, b.name, b.summary, biasTag(b.id)))}</ul>`,
  act: { mix: () => startTopics(subsOf('bias').map(s => s.id), 'Spot the bias', '#/biases', 0) },
});
const biasTag = sub => { const a = store.attempts.filter(x => x.sub === sub); return a.length ? html`<span class="tag ok">${percent(accuracy(a.slice(-6)))}</span>` : undefined; };
export function biasView(id) {
  const b = content.pack.biases.find(x => x.id === id); if (!b) return missing();
  return {
    title: b.name, tab: 'train',
    body: html`${back('#/biases', 'Biases')}<article class="read"><h1>${b.name}</h1><p class="intro">${b.summary}</p><p>${b.what}</p><h2>In everyday life</h2><p>${b.everyday}</p><h2>At work</h2><p>${b.work}</p><h2>In a decision</h2><p>${b.decision}</p><h2>How to work against it</h2><ol>${b.overcome.map(o => html`<li>${o}</li>`)}</ol><div class="do"><h3>Do this</h3><p>${b.exercise}</p></div></article>
      <div class="row"><button class="btn" data-act="go">Practise with 3 scenarios</button><button class="btn quiet" data-act="write">Write about your own case</button></div>`,
    act: { go: () => startTopics([id], b.name, `#/bias/${id}`, 0, 3), write: () => openNote(`${b.name}: my own case`, b.exercise) },
  };
}
export const methodsView = () => ({
  title: 'Problem solving', tab: 'train', body: html`${back('#/train', 'Practise')}<h1>Problem solving</h1><p class="intro">A method is a list of good questions. Learn one, then use it on the problem at the end of its page.</p><button class="btn" data-act="mix">Mixed questions</button><ul class="list" style="margin-top:24px">${content.pack.frameworks.map(f => row(`#/method/${f.id}`, f.name, f.summary, doneTag(`fw-${f.id}`)))}</ul>`,
  act: { mix: () => startTopics(subsOf('problem').map(s => s.id), 'Problem solving', '#/methods', 0) },
});
export function methodView(id) {
  const f = content.pack.frameworks.find(x => x.id === id); if (!f) return missing();
  return {
    title: f.name, tab: 'train',
    body: html`${back('#/methods', 'Methods')}<article class="read"><h1>${f.name}</h1><p class="intro">${f.summary}</p><h2>When to use it</h2><p>${f.when}</p><h2>How it goes</h2><ol>${f.steps.map(s => html`<li>${s}</li>`)}</ol><h2>Example</h2><p>${f.example}</p><h2>Its limits</h2><p>${f.limits}</p><div class="do"><h3>Your turn</h3><p>${f.problem}</p></div></article>
      <div class="row"><a class="btn" href="#/play/item/fw-${f.id}">Work on this problem</a>${content.pack.questions.some(q => q.sub === id) ? html`<button class="btn quiet" data-act="go">Short questions</button>` : ''}</div>`,
    act: { go: () => startTopics([id], f.name, `#/method/${id}`, 0, content.pack.questions.filter(q => q.sub === id).length) },
  };
}

/* ---------- decisions, scenarios, creativity ---------- */
export const decideView = () => ({
  title: 'Decisions', tab: 'train',
  body: html`${back('#/train', 'Practise')}<h1>Decisions</h1><p class="intro">Make a choice, see where it leads, and go back to try another. You are scored on how you decided, not on how it ended.</p><ul class="list">${content.pack.sims.map(s => row(`#/play/sim/${s.id}`, s.title, `${DIFFICULTY[s.level]}, ${s.topic}, ${countEnds(s)} endings`, doneTag(s.id)))}</ul>
    <section><h2>Short decisions</h2>${levelPicker()}<button class="btn" data-act="mix">Practise a mix</button><ul class="list" style="margin-top:20px">${topicRows(subsOf('decision').filter(s => s.id !== 'simulation'))}</ul></section>`,
  act: { lvl: pickLevel, mix: () => startTopics(subsOf('decision').map(s => s.id), 'Decisions', '#/decide', levelChoice), topic: el => startTopics([el.dataset.sub], SUBS[el.dataset.sub].name, '#/decide', levelChoice) },
});
export const scenariosView = domain => ({
  title: 'Scenarios', tab: 'train',
  body: html`${back('#/train', 'Practise')}<h1>Scenarios</h1><p class="intro">Real situations with no single right answer. You write, then compare your reasoning with the points that matter.</p><div class="chips"><a class="chip" style="text-decoration:none;color:inherit" href="#/scenarios">All</a>${Object.entries(DOMAINS).map(([id, name]) => html`<a class="chip" aria-pressed="${id === domain}" style="text-decoration:none;${id === domain ? '' : 'color:inherit'}" href="#/scenarios/${id}">${name}</a>`)}</div>
    ${Object.entries(DOMAINS).filter(([id]) => !domain || id === domain).map(([id, name]) => html`<section><h2>${name}</h2><ul class="list">${content.pack.scenarios.filter(s => s.domain === id).map(s => row(`#/play/item/${s.id}`, s.title, s.text, doneTag(s.id) ?? html`<span class="tag">${DIFFICULTY[s.level]}</span>`))}</ul></section>`)}`,
});
export const creativeView = () => ({
  title: 'Creativity', tab: 'train',
  body: html`${back('#/train', 'Practise')}<h1>Creativity</h1><p class="intro">First ideas are usually everyone's ideas. Keep going until it gets strange, and use the nudges when you are stuck.</p>${subsOf('creative').map(s => html`<section><h2>${s.name.replace(/…$/, '')}</h2><ul class="list">${content.pack.creative.filter(c => c.sub === s.id).map(c => row(`#/play/item/${c.id}`, c.title, c.text, doneTag(c.id) ?? html`<span class="tag">${DIFFICULTY[c.level]}</span>`))}</ul></section>`)}`,
});

/* ---------- systems ---------- */
const MODELS = {
  queue: {
    name: 'The slowest desk', text: 'Requests pass through three desks. Find out which change helps and which does nothing.', subs: [['arrivals', 'Requests per day', 5, 60, 30], ['a', 'Desk 1 can handle', 5, 60, 50], ['b', 'Desk 2 can handle', 5, 60, 20], ['c', 'Desk 3 can handle', 5, 60, 40]],
    run(v) { const r = queueModel(v); return { values: r.waiting, label: 'Requests waiting over 30 days', say: r.limit == null ? `Nothing waits. All ${v.arrivals} requests are completed each day, and extra capacity would change nothing.` : `${r.perDay} a day are completed. Desk ${r.limit + 1} sets the pace, and after 30 days ${r.waiting.at(-1)} requests are waiting. Speed up another desk and see what happens.` }; },
    ask: 'Before you move a slider, predict what the line will do. When are two desks the limit at the same time?',
  },
  stock: {
    name: 'The late delivery', text: 'A shop reorders to keep 100 items in stock. Demand rises once, on day 5. See what delay and eagerness do.', subs: [['delay', 'Days until a delivery arrives', 0, 8, 4], ['reaction', 'How strongly it corrects (%)', 5, 80, 40]],
    run(v) { const r = stockModel(v); return { values: r.stock, label: 'Stock over 60 days (below zero: customers are waiting)', say: r.steady ? 'The stock settles. With this delay, the correction is gentle enough.' : `The stock keeps swinging by ${Math.round(r.swing)} items, although demand changed only once. The shop causes the swings itself: it orders again before the last order arrives.` }; },
    ask: 'With a delay of 6 days, which reaction keeps the stock calm? What is the price of being calm?',
  },
  fish: {
    name: 'The shared lake', text: 'Fish grow back fastest when the lake is about half full. How much can be caught each year?', subs: [['harvest', 'Catch per year', 0, 30, 10]],
    run(v) { const r = fishModel(v); return { values: r.fish, label: 'Fish in the lake over 40 years', say: r.collapsed < 0 ? `The lake survives. Total catch in 40 years: ${r.total}.` : `The fish are gone in year ${r.collapsed + 1}. Total catch: ${r.total}. The first years looked excellent.` }; },
    ask: 'Find the highest catch that lasts. How many years pass before a catch that is slightly too high looks like a problem?',
  },
};
export const systemsView = () => ({
  title: 'Systems', tab: 'train',
  body: html`${back('#/train', 'Practise')}<h1>Systems</h1><p class="intro">Some problems live in the connections and not in the parts. Move the sliders, map the loops, and then test yourself.</p>
    <h2>Try it out</h2><ul class="list" style="margin-top:12px">${Object.entries(MODELS).map(([id, m]) => row(`#/model/${id}`, m.name, m.text))}</ul><section><h2>Map the causes</h2><ul class="list">${content.pack.loops.map(l => row(`#/play/item/${l.id}`, l.title, `${DIFFICULTY[l.level]}, ${l.topic}`, doneTag(l.id)))}</ul></section>
    <section><h2>Questions</h2>${levelPicker()}<button class="btn" data-act="mix">Practise a mix</button><ul class="list" style="margin-top:20px">${topicRows(SYSTEM_SUBS.filter(s => s !== 'mapping').map(s => SUBS[s]))}</ul></section>`,
  act: { lvl: pickLevel, mix: () => startTopics(SYSTEM_SUBS, 'Systems', '#/systems', levelChoice), topic: el => startTopics([el.dataset.sub], SUBS[el.dataset.sub].name, '#/systems', levelChoice) },
});
export function modelView(id) {
  const m = MODELS[id]; if (!m) return missing();
  const v = Object.fromEntries(m.subs.map(s => [s[0], s[4]]));
  const out = () => { const r = m.run(v), lo = Math.min(0, ...r.values), hi = Math.max(10, ...r.values); return html`${lineChart(r.values, { min: lo, max: hi, labels: ['Start', 'End'], format: x => String(Math.round(x)), height: 240, name: r.label })}<p class="small">${r.label}</p><p class="field" role="status">${r.say}</p>`; };
  return {
    title: m.name, tab: 'train', body: html`${back('#/systems', 'Systems')}<h1>${m.name}</h1><p class="intro">${m.text}</p><div id="out">${out()}</div>${m.subs.map(([key, name, min, max, value]) => html`<div class="slider"><label for="${key}">${name}<output id="o-${key}">${value}</output></label><input type="range" id="${key}" data-input="${key}" min="${min}" max="${max}" value="${value}"></div>`)}<div class="do"><h3>Find out</h3><p>${m.ask}</p></div>`,
    input(el, root) { v[el.dataset.input] = +el.value; root.querySelector(`#o-${el.dataset.input}`).textContent = el.value; paint(root.querySelector('#out'), out()); },
  };
}

/* ---------- reading ---------- */
export const libraryView = () => ({ title: 'Library', tab: 'train', body: html`${back('#/train', 'Practise')}<h1>Library</h1><p class="intro">Short articles. Each one ends with something to try.</p><ul class="list">${content.pack.library.map(a => row(`#/article/${a.id}`, a.title, `${a.minutes} minutes`))}</ul>` });
export function articleView(id) {
  const a = content.pack.library.find(x => x.id === id); if (!a) return missing();
  return { title: a.title, tab: 'train', body: html`${back('#/library', 'Library')}<article class="read"><h1>${a.title}</h1>${a.blocks.map(([k, t]) => k === 'h' ? html`<h2>${t}</h2>` : k === 'try' ? html`<div class="do"><h3>Try it</h3><p>${t}</p></div>` : html`<p>${t}</p>`)}${a.refs.length ? html`<h2>Sources</h2><ul class="refs" style="padding-left:1.1em">${a.refs.map(r => html`<li>${r}</li>`)}</ul>` : ''}</article>` };
}
export const fallaciesView = () => ({ title: 'Fallacy guide', tab: 'train', body: html`${back('#/train', 'Practise')}<h1>Fallacy guide</h1><p class="intro">Use these to see where the gap is, not to win. An argument with a fallacy can still have a true conclusion.</p><button class="btn" data-act="go">Practise spotting them</button><div class="read" style="margin-top:12px">${content.pack.fallacies.map(f => html`<h2>${f.name}</h2><p>${f.what}</p><p><em>${f.example}</em></p><p><strong>Ask:</strong> ${f.ask}</p>`)}</div>`, act: { go: () => startTopics(['fallacy'], 'Fallacies', '#/fallacies', 0) } });
export const savedView = () => { const items = store.savedIds.map(id => content.item(id)).filter(Boolean); return { title: 'Saved', tab: 'train', body: html`${back('#/train', 'Practise')}<h1>Saved exercises</h1>${items.length ? html`<ul class="list" style="margin-top:18px">${items.map(i => row(`#/play/item/${i.id}`, i.title, SUBS[i.sub]?.name ?? ''))}</ul>` : html`<p class="intro">Save an exercise after you have answered it, and it will wait here.</p>`}` }; };
export function searchView() {
  const results = q => { const r = content.search(q); return q.trim().length < 2 ? html`<p class="intro">Try "sunk cost", "average" or "deadline".</p>` : r.length ? html`<ul class="list" style="margin-top:14px">${r.map(x => row(x.href, x.title, x.text.length > 130 ? `${x.text.slice(0, 127)}…` : x.text, html`<span class="tag">${x.type}</span>`))}</ul>` : html`<p class="intro">Nothing matches "${q}". Try a shorter or more common word.</p>`; };
  let last = ''; try { last = sessionStorage.getItem('viveka.q') ?? ''; } catch { /* private mode */ }
  return { title: 'Search', body: html`<h1>Search</h1><div class="field"><label class="sr" for="q">Search</label><input id="q" type="search" data-input="q" value="${last}" placeholder="A bias, method, case or word"></div><div id="hits">${results(last)}</div>`, mounted: root => root.querySelector('#q').focus(), input(el, root) { try { sessionStorage.setItem('viveka.q', el.value); } catch { /* private mode */ } paint(root.querySelector('#hits'), results(el.value)); } };
}

/* ---------- roadmap ---------- */
export function pathView() {
  const levels = roadmapState(content.pack.roadmap, learned());
  return { title: 'Path', tab: 'path', body: html`<h1>Your path</h1><p class="intro">Eight levels. You move on by showing what you can do: pass the assessment and hand in the assignment. If you already know a level, go straight to its assessment.</p>${levels.map((l, i) => html`<div class="level ${l.state}"><i>${l.state === 'done' ? icon('check') : i + 1}</i><a class="item" href="#/level/${l.level.id}"><strong>${l.level.name}</strong><span>${l.level.summary}</span><span>${l.state === 'done' ? `Completed with ${percent(l.score)}` : `${l.read} of ${plural(l.level.lessons.length, 'lesson')}${l.tested ? ', assessment passed' : ''}${l.assigned ? ', assignment handed in' : ''}`}</span></a></div>`)}` };
}
export function levelView(id) {
  const levels = roadmapState(content.pack.roadmap, learned()), i = levels.findIndex(l => l.level.id === id); if (i < 0) return missing();
  const { level: d, tested, assigned, score } = levels[i], known = new Map(topics(store.attempts, { min: 1 }).map(t => [t.sub, t]));
  return {
    title: d.name, tab: 'path',
    body: html`${back('#/path', 'Your path')}<h1>${d.name}</h1><p class="intro">${d.summary}</p><h2>You will be able to</h2><ul style="padding-left:1.1em;margin-top:8px">${d.objectives.map(o => html`<li>${o}</li>`)}</ul>
      <section><h2>Lessons</h2><ul class="list">${d.lessons.map(l => row(`#/lesson/${l.id}`, l.title, 'About 2 minutes', store.learning.lessons[l.id] ? html`<span class="tag ok">Read</span>` : undefined))}</ul></section>
      <section><h2>Exercises</h2><button class="btn" data-act="mix">Practise this level</button><ul class="list" style="margin-top:18px">${d.subs.map(s => html`<li><button class="item" data-act="topic" data-sub="${s}"><strong>${SUBS[s].name}</strong><span>${known.has(s) ? `${percent(known.get(s).accuracy)} in your last ${known.get(s).n}` : 'Not tried yet'}</span>${icon('next')}</button></li>`)}</ul></section>
      <section><h2>Assignment</h2><p>${d.assignment}</p><div class="row"><button class="btn ${assigned ? 'quiet' : ''}" data-act="assign">${assigned ? 'Write it again' : 'Write the assignment'}</button>${assigned ? html`<span class="tag ok">Handed in</span>` : ''}</div></section>
      <section><h2>Assessment</h2><p>Ten questions from this level, without hints. You need ${percent(PASS)}. There is no time limit, and you may repeat it with new questions.</p><div class="row"><button class="btn ${tested ? 'quiet' : ''}" data-act="test">${tested ? 'Take it again' : 'Start the assessment'}</button>${tested ? html`<span class="tag ok">Passed with ${percent(score)}</span>` : ''}</div></section>
      <section><h2>To complete this level</h2><ul class="moves"><li class="${tested ? 'yes' : 'no'}">${icon(tested ? 'check' : 'next')}<span>Pass the assessment</span></li><li class="${assigned ? 'yes' : 'no'}">${icon(assigned ? 'check' : 'next')}<span>Hand in the assignment</span></li></ul></section>`,
    act: { mix: () => startTopics(d.subs, d.name, `#/level/${id}`, 0, 8), topic: el => startTopics([el.dataset.sub], SUBS[el.dataset.sub].name, `#/level/${id}`, 0), test: () => startAssessment(d), assign: () => startAssignment(d) },
  };
}
export function lessonView(id) {
  const level = content.pack.roadmap.find(l => l.lessons.some(x => x.id === id)); if (!level) return missing();
  const i = level.lessons.findIndex(x => x.id === id), l = level.lessons[i], next = level.lessons[i + 1];
  return { title: l.title, tab: 'path', body: html`${back(`#/level/${level.id}`, level.name)}<article class="read"><h1>${l.title}</h1>${l.body.map(p => html`<p style="margin-top:1em">${p}</p>`)}</article><div class="row"><button class="btn" data-act="read">${next ? `Next: ${next.title}` : 'Back to the level'}</button></div>`, act: { async read() { await store.updateLearning(x => { x.lessons[id] ??= dayKey(); }); location.hash = next ? `#/lesson/${next.id}` : `#/level/${level.id}`; } } };
}

/* ---------- progress ---------- */
const sections = now => html`<div class="chips">${[['progress', 'Overview'], ['reports', 'Reports'], ['patterns', 'Patterns'], ['journal', 'Journal']].map(([id, name]) => html`<a class="chip" style="text-decoration:none;${id === now ? '' : 'color:inherit'}" ${id === now ? html`aria-current="page"` : ''} aria-pressed="${id === now}" href="#/${id}">${name}</a>`)}</div>`;
const rolling = (n = 30) => { const from = addDays(dayKey(), 1 - n), by = groupBy(store.attempts.filter(a => a.kind === 'choice'), a => dayKey(new Date(a.at))); return Array.from({ length: n }, (_, i) => { const xs = by.get(addDays(from, i)); return xs ? accuracy(xs) : null; }); };
function weekDots(st) { const t = dayKey(); return html`<div class="week" role="img" aria-label="Days practised in the last 7">${Array.from({ length: 7 }, (_, i) => { const d = addDays(t, i - 6); return html`<i class="${st.days.has(d) ? 'on' : ''} ${d === t ? 'today' : ''}">${dateText(d, { weekday: 'narrow' })}</i>`; })}</div>`; }
export function progressView() {
  const b = overview(), st = streak(store.attempts), open = store.attempts.filter(a => a.kind === 'open'), trend = rolling();
  return {
    title: 'Progress', tab: 'progress',
    body: html`<h1>Progress</h1>${sections('progress')}
      ${b.overall != null ? html`<div class="total"><b>${b.overall}</b><span>of 100 across ${plural(b.skills.filter(s => s.score != null).length, 'skill')}</span></div>` : html`<p class="intro">Your overall score appears once ${b.needSkills === 1 ? 'one more skill has' : `${b.needSkills} skills have`} at least ${MIN_ATTEMPTS} exercises. A number based on less would mean little.</p>`}
      <p class="small">It describes your results in these exercises, weighted by difficulty. It is not an IQ and says nothing about how intelligent you are.</p>
      <div class="dims">${b.skills.map(s => html`<div class="dim"><b>${s.name}</b><span>${s.score ?? (s.n ? `${plural(s.missing, 'exercise')} more` : 'Not started')}</span><span class="track"><i style="width:${s.score ?? 0}%"></i></span></div>`)}</div>
      <dl class="facts"><div><dt>Streak</dt><dd>${plural(st.current, 'day')}</dd></div><div><dt>Longest streak</dt><dd>${plural(st.best, 'day')}</dd></div><div><dt>Exercises</dt><dd>${store.attempts.length}</dd></div><div><dt>Reasoning in written answers</dt><dd>${open.length ? percent(accuracy(open.slice(-10))) : 'None yet'}</dd></div>${b.strongest && b.weakest ? html`<div><dt>Strongest</dt><dd>${b.strongest.name}</dd></div><div><dt>Weakest</dt><dd>${b.weakest.name}</dd></div>` : ''}</dl>${weekDots(st)}
      <section><h2>Accuracy in the last 30 days</h2>${trend.filter(x => x != null).length > 1 ? lineChart(trend, { format: percent, labels: [dateText(addDays(dayKey(), -29), { day: 'numeric', month: 'short' }), 'Today'], height: 200, name: 'Share of questions right per day' }) : html`<p>The line appears after two days of practice. It may fall when you improve, because the questions get harder.</p>`}</section>
      <section><h2>Topics</h2>${topicList()}</section>`,
    act: { topic: el => startTopics([el.dataset.sub], SUBS[el.dataset.sub].name, '#/progress') },
  };
}
function topicList() { const t = topics(store.attempts); if (!t.length) return html`<p>Topics appear here after three exercises each, weakest first.</p>`; return html`<ul class="list">${t.slice(0, 8).map(x => html`<li><button class="item" data-act="topic" data-sub="${x.sub}"><strong>${x.name}</strong><span>${percent(x.accuracy)} in your last ${x.n}</span>${icon('next')}</button></li>`)}</ul>`; }
let period = 7;
export function reportsView() {
  const r = report(store.attempts, period), word = period === 7 ? 'week' : 'month';
  const change = (now, before, format = String) => before == null || now == null ? 'no comparison yet' : now === before ? `same as the ${word} before` : `${format(before)} the ${word} before`;
  const practised = r.perSkill.filter(s => s.n).sort((a, b) => b.accuracy - a.accuracy);
  const weak = r.topics[0], next = [weak && weak.accuracy < .75 && `Practise ${weak.name.toLowerCase()}: ${percent(weak.accuracy)} in ${plural(weak.n, 'exercise')}.`, r.untouched.length && `Not practised this ${word}: ${r.untouched.join(', ').toLowerCase()}.`, r.calibration.verdict === 'over' && 'You were surer than your results justify. Before you press "Certain", name one way in which you could be wrong.', r.calibration.verdict === 'under' && 'You know more than you think. Notice when a "guess" had good reasons behind it.', !r.now.reasoning && 'Write at least one longer answer. That is where you learn the most.'].filter(Boolean);
  return {
    title: 'Reports', tab: 'progress',
    body: html`<h1>Reports</h1>${sections('reports')}<div class="chips" role="group" aria-label="Period"><button class="chip" aria-pressed="${period === 7}" data-act="period" data-n="7">Last 7 days</button><button class="chip" aria-pressed="${period === 30}" data-act="period" data-n="30">Last 30 days</button></div>
      <p class="small">${dateText(r.from)} to ${dateText(r.to)}</p>${r.now.exercises ? html`<dl class="facts"><div><dt>Exercises</dt><dd>${r.now.exercises}</dd><span class="small">${change(r.now.exercises, r.before.exercises || null)}</span></div><div><dt>Time</dt><dd>${r.now.minutes} min</dd><span class="small">${change(r.now.minutes, r.before.exercises ? r.before.minutes : null, x => `${x} min`)}</span></div><div><dt>Days practised</dt><dd>${r.now.days} of ${period}</dd></div><div><dt>Questions right</dt><dd>${percent(r.now.accuracy)}</dd><span class="small">${change(r.now.accuracy, r.before.accuracy, percent)}</span></div><div><dt>Written reasoning</dt><dd>${percent(r.now.reasoning)}</dd><span class="small">${change(r.now.reasoning, r.before.reasoning, percent)}</span></div></dl>
      <section><h2>By skill</h2>${dimBars(practised.map(s => ({ name: `${s.name} (${s.n})`, value: s.accuracy })))}</section><section><h2>What to do next</h2>${next.length ? html`<ul style="padding-left:1.1em">${next.map(x => html`<li>${x}</li>`)}</ul>` : html`<p>A balanced ${word}. Raise the difficulty, or try the expert challenge.</p>`}</section><div class="row"><button class="btn quiet" data-act="print">Print or save as PDF</button></div>` : html`<p class="intro">Nothing in this period yet. One short set is enough to begin a report.</p><a class="btn" href="#/">Go to today</a>`}`,
    act: { period(el) { period = +el.dataset.n; dispatchEvent(new Event('hashchange')); }, print: () => window.print() },
  };
}
export function patternsView() {
  const c = calibration(store.attempts), flagged = [...groupBy(store.journal.flatMap(e => e.data?.flags ?? []), x => x)].map(([f, xs]) => [f, xs.length]).filter(x => FLAG_NAMES[x[0]]).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const written = store.journal.filter(e => ['answer', 'assignment', 'reasoning', 'debate'].includes(e.type)), gaps = written.length >= 3 ? Object.keys(SIGNAL_NAMES).map(id => [SIGNAL_NAMES[id], mean(written.map(e => analyse(e.text).signals.find(s => s.id === id).found ? 1 : 0))]).sort((a, b) => a[1] - b[1]) : [];
  const sure = store.attempts.filter(a => a.conf === 3 && a.score < 1).slice(-5).reverse(), t = content.pack.reflections[Math.floor(Date.now() / 864e5) % content.pack.reflections.length];
  return {
    title: 'Patterns', tab: 'progress',
    body: html`<h1>Your patterns</h1>${sections('patterns')}<section><h2>Do you know what you know?</h2>${c.n ? html`<table class="calib"><thead><tr><th>You said</th><th>Times</th><th>You were right</th><th>It should be about</th></tr></thead><tbody>${c.rows.map(r => html`<tr><td>${r.name}</td><td>${r.n}</td><td>${percent(r.right)}</td><td>${percent(r.claim)}</td></tr>`)}</tbody></table>` : ''}<p>${{ over: 'You tend to be too sure. Your "certain" answers are wrong more often than that word allows.', under: 'You tend to be too modest. You are right more often than you claim.', good: 'Your confidence matches your results. That is rarer than high accuracy.' }[c.verdict] ?? `After ${10 - c.n} more answers with a confidence rating, you will see here whether your confidence matches your results.`}</p></section>
      ${sure.length ? html`<section><h2>Certain, and wrong</h2><ul class="list">${sure.map(a => { const i = content.item(a.item); return i ? row(`#/play/item/${i.id}`, i.title, `${SUBS[a.sub]?.name}, ${dateText(a.at, { day: 'numeric', month: 'short' })}`) : ''; })}</ul></section>` : ''}
      <section><h2>In your writing</h2>${flagged.length ? html`<p>These came up most often:</p><ul style="padding-left:1.1em">${flagged.map(([f, n]) => html`<li>${FLAG_NAMES[f]} (${n === 1 ? 'once' : `${n} times`})</li>`)}</ul>` : ''}${gaps.length ? html`<p class="field">How often each move appears in ${plural(written.length, 'text')}:</p>${dimBars(gaps.map(([name, value]) => ({ name, value })))}` : html`<p>After three written answers, you will see which reasoning moves you use and which you leave out.</p>`}</section>
      <section><h2>Topics to work on</h2>${topicList()}</section><section><h2>A question for today</h2><p>${t.text}</p><div class="row"><a class="btn" href="#/play/item/${t.id}">Write a reflection</a></div></section>`,
    act: { topic: el => startTopics([el.dataset.sub], SUBS[el.dataset.sub].name, '#/patterns') },
  };
}
const TYPES = { answer: 'Answer', assignment: 'Assignment', reasoning: 'Reasoning', reflection: 'Reflection', ideas: 'Ideas', coach: 'Coach', debate: 'Debate', decision: 'Decision', note: 'Note' };
let filter = '';
export function journalView() {
  const all = store.journal, kinds = [...new Set(all.map(e => e.type))], list = all.filter(e => !filter || e.type === filter);
  return {
    title: 'Journal', tab: 'progress',
    body: html`<h1>Journal</h1>${sections('journal')}<p class="intro">Everything you have written. Predictions and decisions are especially worth reading again.</p><button class="btn" data-act="new">New note</button>${kinds.length > 1 ? html`<div class="chips" role="group" aria-label="Show"><button class="chip" aria-pressed="${!filter}" data-act="filter" data-t="">All</button>${kinds.map(k => html`<button class="chip" aria-pressed="${filter === k}" data-act="filter" data-t="${k}">${TYPES[k] ?? k}</button>`)}</div>` : ''}
      <ul class="list" style="margin-top:18px">${list.slice(0, 200).map(e => row(`#/entry/${e.id}`, e.title || 'Untitled', e.text.length > 120 ? `${e.text.slice(0, 117)}…` : e.text, html`<span class="tag">${dateText(e.at, { day: 'numeric', month: 'short' })}</span>`))}</ul>${list.length ? '' : html`<p>Nothing here yet.</p>`}`,
    act: { filter(el) { filter = el.dataset.t; dispatchEvent(new Event('hashchange')); }, new: () => openNote('', '') },
  };
}
let draft = null;
function openNote(title, prompt) { draft = { title, prompt }; location.hash = '#/note'; }
export function noteView(id) {
  const e = id && store.journal.find(x => x.id === id), d = e ? { title: e.title, prompt: '' } : draft ?? { title: '', prompt: '' };
  return { title: 'Note', focus: true, body: html`<div class="bar"><a class="iconbtn" href="#/journal" aria-label="Close without saving">${icon('close')}</a></div><h1>${e ? 'Edit note' : 'New note'}</h1>${d.prompt ? html`<p class="intro">${d.prompt}</p>` : html`<p class="intro">For a decision, write what you expect, how sure you are, and when you will check.</p>`}<div class="field"><label for="nt">Title</label><input id="nt" type="text" maxlength="160" value="${d.title}"></div><div class="field"><label for="nb">Text</label><textarea id="nb">${e?.text ?? ''}</textarea></div><div class="row"><button class="btn" data-act="save">Save note</button></div>`, act: { async save(_, root) { const title = root.querySelector('#nt').value.trim(), text = root.querySelector('#nb').value.trim(); if (!text) return toast('Write something first.'); const r = await store.saveEntry({ ...(e ? { id: e.id } : { type: 'note', item: null, data: null }), title: title || text.slice(0, 50), text }); draft = null; location.hash = `#/entry/${r.id}`; } } };
}
export function entryView(id) {
  const e = store.journal.find(x => x.id === id); if (!e) return missing();
  const d = e.data ?? {};
  return {
    title: e.title, tab: 'progress',
    body: html`${back('#/journal', 'Journal')}<p class="small">${TYPES[e.type] ?? 'Entry'}, ${dateText(e.at)}${d.score != null ? `, ${percent(d.score)}` : ''}</p><h1>${e.title}</h1>${d.task ? html`<p class="intro">${d.task}</p>` : ''}${d.notes ? html`<dl class="mapnotes">${d.notes.map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>` : html`<div class="passage">${paragraphs(e.text)}</div>`}${d.best ? html`<p><strong>Your choice:</strong> ${d.best}</p>` : ''}${d.end ? html`<p class="outcome">${d.end}</p>` : ''}${d.missed?.length ? html`<h3 class="field">Worth adding</h3><ul style="padding-left:1.1em">${d.missed.map(m => html`<li>${m}</li>`)}</ul>` : ''}${d.ai ? html`<div class="do"><h3>From the AI coach</h3><p>${d.ai.summary}</p><p class="field">${d.ai.question}</p></div>` : ''}${d.log ? html`<section><h2>Conversation</h2><div class="chat">${d.log.map(m => html`<p class="msg ${m.who === 'you' ? 'you' : ''}">${m.text}</p>`)}</div></section>` : ''}
      <div class="row">${['note', 'reflection'].includes(e.type) ? html`<a class="btn quiet" href="#/note/${e.id}">Edit</a>` : ''}<button class="btn bad" data-act="del">Delete</button></div>`,
    act: { async del() { if (!await ask('Delete this entry? It will also disappear from your other devices.', 'Delete')) return; await store.deleteEntry(id); location.hash = '#/journal'; } },
  };
}

/* ---------- settings ---------- */
export function setTheme(t) { const r = document.documentElement; if (t === 'auto') delete r.dataset.theme; else r.dataset.theme = t; try { if (t === 'auto') localStorage.removeItem('viveka.theme'); else localStorage.setItem('viveka.theme', t); } catch { /* private mode */ } document.querySelector('meta[name="theme-color"]').content = getComputedStyle(r).getPropertyValue('--mist').trim(); }
async function download(name, text) {
  const cap = globalThis.Capacitor;
  if (cap?.isNativePlatform?.()) { const { Filesystem, Share } = cap.Plugins; const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' }); await Share.share({ title: name, files: [uri] }); return; }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = Object.assign(document.createElement('a'), { href: url, download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function settingsView() {
  const s = store.settings, a = store.account, on = api.signedIn();
  const busy = async (el, work) => { el.disabled = true; try { await work(); } catch (e) { toast(e.message); } finally { el.disabled = false; } };
  const refresh = () => dispatchEvent(new Event('hashchange'));
  return {
    title: 'Settings',
    body: html`<h1>Settings</h1><section><h2>Appearance</h2><div class="chips" role="group" aria-label="Theme">${[['auto', 'Like the device'], ['light', 'Light'], ['dark', 'Dark']].map(([v, n]) => html`<button class="chip" aria-pressed="${s.theme === v}" data-act="theme" data-v="${v}">${n}</button>`)}</div></section>
      <section><h2>Starting level</h2><p class="small">Used for skills with fewer than three exercises. After that, your answers decide.</p><div class="chips" role="group" aria-label="Starting level">${[1, 2, 3, 4].map(l => html`<button class="chip" aria-pressed="${s.startLevel === l}" data-act="level" data-l="${l}">${DIFFICULTY[l]}</button>`)}</div></section>
      <section><h2>Account and AI coach</h2>${on ? html`<p>Signed in as <strong>${a.email}</strong> at ${a.url}.</p><p class="small">${a.last ? `Last synced ${new Date(a.last).toLocaleString('en-IN')}.` : 'Not synced yet.'} ${a.ai ? 'The AI coach is on.' : 'This server has no AI key, so the built-in coach is used.'}</p><div class="row"><button class="btn" data-act="sync">Sync now</button><button class="btn quiet" data-act="out">Sign out</button><button class="btn bad" data-act="delacc">Delete account</button></div><div id="confirm-del"></div>` : html`<p>Optional. With your own Viveka server you can sync between devices and use the AI coach. Without one, everything else works on this device.</p>
        <form data-form="sign"><div class="field"><label for="url">Server address</label><input id="url" name="url" type="text" inputmode="url" autocomplete="url" placeholder="https://viveka.example.com" value="${a?.url ?? ''}" required></div><div class="field"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="username" value="${a?.email ?? ''}" required></div><div class="field"><label for="pw">Password</label><input id="pw" name="password" type="password" autocomplete="current-password" minlength="10" required></div><p class="small">At least 10 characters.</p><div class="row"><button class="btn" value="login">Sign in</button><button class="btn quiet" value="register">Create account</button></div></form>`}</section>
      <section><h2>Your data</h2><p class="small">A backup holds your results and everything you have written. Keep it somewhere private.</p><div class="row"><button class="btn quiet" data-act="export">Export backup</button><label class="btn quiet" for="file">Import backup</label><input class="sr" id="file" type="file" accept=".json,application/json" data-file><button class="btn bad" data-act="erase">Erase this device</button></div></section>
      <section><h2>About the scores</h2><p>Each skill moves up and down like a chess rating: a right answer to a hard question counts more, and repeated questions hardly count. Written answers count half, since you mark part of them yourself.</p><p class="field">Nothing here measures intelligence. Research on brain training shows that people improve at what they practise, so the app keeps asking you to use these skills outside it.</p></section>`,
    act: {
      async theme(el) { setTheme(el.dataset.v); await store.setSettings({ theme: el.dataset.v }); refresh(); }, async level(el) { await store.setSettings({ startLevel: +el.dataset.l }); refresh(); },
      sync: el => busy(el, async () => { await api.sync(); toast('Synced.'); refresh(); }), async out() { await api.signOut(); refresh(); },
      delacc(el, root) { paint(root.querySelector('#confirm-del'), html`<form data-form="delete"><p class="note">This deletes your account and everything stored on the server. The data on this device stays.</p><div class="field"><label for="dpw">Password</label><input id="dpw" name="password" type="password" autocomplete="current-password" required></div><div class="row"><button class="btn bad">Delete my account</button></div></form>`); root.querySelector('#dpw').focus(); },
      export: el => busy(el, () => download(`viveka-backup-${dayKey()}.json`, JSON.stringify(store.export()))),
      async erase() { if (!await ask('Erase all results and texts from this device? Export a backup first if you want to keep them.', 'Erase')) return; await store.erase(); toast('Erased.'); location.hash = '#/'; },
    },
    async file(el) { try { const r = await store.import(JSON.parse(await el.files[0].text())); if (store.account) await store.setAccount({ ...store.account, sent: null }); toast(`Imported ${plural(r.attempts, 'result')} and ${plural(r.entries, 'text')}.`); refresh(); } catch (e) { toast(e instanceof SyntaxError ? 'This is not a Viveka backup file.' : e.message); } },
    submit(form, event) {
      const f = new FormData(form);
      if (form.dataset.form === 'delete') return busy(form.querySelector('button'), async () => { await api.deleteAccount(f.get('password')); await api.signOut(); toast('Your account was deleted.'); refresh(); });
      const kind = event.submitter?.value === 'register' ? 'register' : 'login';
      return busy(event.submitter ?? form.querySelector('button'), async () => { let url; try { url = cleanUrl(f.get('url')); } catch (e) { throw e instanceof TypeError ? new Error('This is not a valid address.') : e; } await api.sign(kind, url, f.get('email').trim(), f.get('password')); await api.sync(); await content.loadExtra().catch(() => 0); toast(kind === 'login' ? 'Signed in.' : 'Account created.'); refresh(); });
    },
  };
}
export function playLink(kind, id) { return startLink(kind, id) ? { title: 'Loading', focus: true, body: html`` } : missing(); }
