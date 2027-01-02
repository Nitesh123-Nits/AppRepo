import { html, paint, percent, toast } from './html.js';
import { icon } from './art.js';
import { content } from '../data/content.js';
import { store } from '../data/store.js';
import { api } from '../data/api.js';
import { start, reply, STAGES, STAGE_NAMES, debateReply, judgeDebate, HELP_MESSAGE } from '../core/coach.js';
import { analyse, needsHelp } from '../core/reasoning.js';
import { DIFFICULTY } from '../core/taxonomy.js';
import { dimBars } from './player.js';

const bubble = m => html`<p class="msg ${m.who === 'you' ? 'you' : ''}">${m.text}</p>`;
const compose = (placeholder, label) => html`<form class="compose" data-form="say"><label class="sr" for="say">${label}</label><textarea id="say" rows="1" maxlength="4000" placeholder="${placeholder}"></textarea><button class="btn" aria-label="Send">${icon('next')}</button></form>`;
const STARTERS = ['I think this business will succeed because the product is good.', 'I should learn a new programming language this year.', 'We should let people work from home every day.', 'I am thinking of leaving my job.'];
const messages = log => log.map(m => ({ role: m.who === 'you' ? 'USER' : 'COACH', text: m.text }));

/* ---------- coach ---------- */
let talk = null;   // kept while the app is open, so that leaving the page does not lose the conversation
export function coachView() {
  const ai = () => store.account?.ai && api.signedIn();
  let root;
  const log = () => talk?.log ?? [];
  const done = () => talk?.stage === 'done' || talk?.closed;
  const draw = () => {
    paint(root, html`<div><h1>Coach</h1><p class="intro">${log().length ? '' : 'Bring a belief, a plan or a decision. The coach asks questions until your argument holds or you change it. It will not tell you what to think.'}</p>
      ${log().length ? html`<div class="chat" aria-live="polite">${log().map(bubble)}${talk.waiting ? html`<p class="msg">…</p>` : ''}</div>` : html`<ul class="list">${STARTERS.map(s => html`<li><button class="item" data-act="starter"><strong>${s}</strong>${icon('next')}</button></li>`)}</ul>`}
      ${talk && !talk.ai && talk.stage === 'done' ? notes() : ''}
      ${done() || talk?.paused ? html`<div class="row"><button class="btn" data-act="new">Start a new conversation</button></div>` : html`${compose(log().length ? 'Your answer' : 'I think that…', 'Your message')}<p class="small">${ai() ? 'AI coach, through your server. It can be wrong.' : 'Built-in coach. It recognises patterns in your words and works offline.'}</p>`}
      ${talk?.ai && log().length > 3 && !done() ? html`<div class="row"><button class="btn quiet" data-act="keep">Finish and save to my journal</button></div>` : ''}</div>`);
  };
  const notes = () => html`<section><h2>Your argument</h2><dl class="mapnotes">${STAGES.filter(s => talk.notes[s]).map(s => html`<dt>${STAGE_NAMES[s]}</dt><dd>${talk.notes[s]}</dd>`)}</dl>${talk.missing?.length ? html`<p class="field small">Hardly visible in what you wrote: ${talk.missing.join(', ').toLowerCase()}.</p>` : ''}<p class="small field">Saved in your journal.</p></section>`;
  const keep = () => store.saveEntry({ type: 'coach', item: null, title: talk.ai ? talk.log[0].text.slice(0, 90) : talk.notes.claim.slice(0, 90), text: talk.log.filter(m => m.who === 'you').map(m => m.text).join('\n'), data: { log: talk.log, flags: talk.ai ? analyse(talk.log.filter(m => m.who === 'you').map(m => m.text).join(' ')).flags.map(f => f.type) : talk.flags, ...(talk.ai ? {} : { notes: STAGES.filter(s => talk.notes[s]).map(s => [STAGE_NAMES[s], talk.notes[s]]) }) } });
  const down = () => root.querySelector('.compose, .row')?.scrollIntoView({ block: 'end' });
  async function say(text) {
    if (ai() && (!talk || talk.ai)) {
      talk ??= { ai: true, log: [] };
      talk.log.push({ who: 'you', text });
      if (needsHelp(text)) { talk.log.push({ who: 'coach', text: HELP_MESSAGE }); talk.paused = true; draw(); return down(); }
      talk.waiting = true; draw(); down();
      const mine = talk;
      try { const r = await api.coach(messages(mine.log).slice(-24)); mine.log.push({ who: 'coach', text: r.reply }); }
      catch (e) { mine.log.pop(); toast(e.message); mine.waiting = false; if (!mine.log.length) talk = null; if (root.isConnected) { draw(); const t = root.querySelector('#say'); if (t) t.value = text; } return; }
      mine.waiting = false; if (root.isConnected && talk === mine) { draw(); down(); } return;
    }
    talk = (talk?.stage ? reply(talk, text) : start(text)).state;
    if (talk.stage === 'done') await keep();
    draw(); if (talk.stage !== 'done') { down(); root.querySelector('#say')?.focus({ preventScroll: true }); } else root.querySelector('section')?.scrollIntoView();
  }
  return {
    title: 'Coach', tab: 'coach', body: html``, mounted(el) { root = el; draw(); if (log().length) down(); },
    act: { starter: el => say(el.querySelector('strong').textContent), new() { talk = null; draw(); scrollTo(0, 0); }, async keep() { await keep(); talk.closed = true; toast('Saved in your journal.'); draw(); } },
    submit(form) { const t = form.querySelector('textarea'), v = t.value.trim(); if (v && !talk?.waiting) return say(v); }, keydown: sendOnEnter,
  };
}
function sendOnEnter(e) { if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'say' && matchMedia('(pointer: fine)').matches) { e.preventDefault(); e.target.form.requestSubmit(); } }

/* ---------- debate ---------- */
export const arenaView = () => ({
  title: 'Debate', tab: 'train',
  body: html`<a class="crumb" href="#/train">${icon('back')}Practise</a><h1>Debate</h1><p class="intro">Take a side and defend it in three rounds against an opponent who won't give in. Then make the best case for the other side. That last part counts most.</p><ul class="list">${content.pack.debates.map(d => html`<li><a class="item" href="#/debate/${d.id}"><strong>${d.title}</strong><span>${DIFFICULTY[d.level]}</span>${icon('next')}</a></li>`)}</ul>`,
});
const ROUNDS = 3;
export function debateView(id) {
  const topic = content.pack.debates.find(d => d.id === id);
  if (!topic) return { title: 'Not found', body: html`<h1>This debate does not exist</h1><a class="btn" href="#/arena">All debates</a>` };
  const g = { side: null, log: [], turns: [], used: [], began: Date.now() };
  let root;
  const ai = () => store.account?.ai && api.signedIn();
  const draw = () => paint(root, html`<div class="bar"><a class="iconbtn" href="#/arena" aria-label="Leave the debate">${icon('close')}</a></div><h1>${topic.title}</h1>
    ${!g.side ? html`<p class="intro">Which side will you defend? For better training, choose the one that you do not hold.</p><div class="row"><button class="btn" data-act="side" data-s="for">For</button><button class="btn" data-act="side" data-s="against">Against</button><button class="btn quiet" data-act="side" data-s="">Choose for me</button></div>`
      : html`<p class="intro">You are arguing <strong>${g.side}</strong>.</p><div class="chat" aria-live="polite">${g.log.map(bubble)}${g.waiting ? html`<p class="msg">…</p>` : ''}</div>
        ${g.help ? html`<a class="btn" href="#/">Go to today</a>` : g.result ? result() : g.turns.length < ROUNDS ? html`<p class="small">Round ${g.turns.length + 1} of ${ROUNDS}</p>${compose(g.turns.length ? 'Your rebuttal' : 'Your opening: a claim, a reason and some evidence', 'Your argument')}`
        : html`<h2>Now change sides</h2><p>Write the strongest honest case <strong>${g.side === 'for' ? 'against' : 'for'}</strong>. Someone who holds that view should nod.</p><form data-form="steel"><div class="field"><label class="sr" for="steel">The other side's best case</label><textarea id="steel" maxlength="4000"></textarea></div><div class="row"><button class="btn">Finish the debate</button></div></form>`}`}`);
  const result = () => html`<h2 class="verdict y">Argument quality: ${percent(g.result.score)}</h2>${dimBars(g.result.parts)}${g.result.flags.filter(f => f.type !== 'vague').length ? html`<h3 class="field">Weak spots</h3><ul class="moves">${g.result.flags.filter(f => f.type !== 'vague').map(f => html`<li class="no">${icon('next')}<span>${f.name}<br><small>${f.ask}</small></span></li>`)}</ul>` : ''}${g.result.missed.length ? html`<h3 class="field">Points for the other side that you did not mention</h3><ul style="padding-left:1.1em">${g.result.missed.map(m => html`<li>${m}</li>`)}</ul>` : ''}<p class="small field">This check looks for reasons, evidence and points that you addressed. It cannot tell who is right.</p><div class="row"><a class="btn" href="#/arena">Another debate</a></div>`;
  return {
    title: topic.title, focus: true, body: html``, mounted(el) { root = el; draw(); }, keydown: sendOnEnter,
    act: { side(el) { g.side = el.dataset.s || (Math.random() < .5 ? 'for' : 'against'); draw(); root.querySelector('#say')?.focus(); } },
    async submit(form) {
      const text = form.querySelector('textarea').value.trim(); if (!text || g.waiting) return;
      if (needsHelp(text)) { g.log.push({ who: 'you', text }, { who: 'coach', text: HELP_MESSAGE }); g.help = true; return draw(); }
      if (form.dataset.form === 'steel') {
        if (text.split(/\s+/).length < 15) return toast('Give the other side at least two or three sentences.');
        g.result = judgeDebate(topic, g.side, g.turns, text);
        await store.addAttempt({ item: topic.id, kind: 'open', skill: 'critical', sub: 'counterargument', level: topic.level, score: g.result.score, conf: null, ms: Date.now() - g.began, mode: 'debate' });
        await store.saveEntry({ type: 'debate', item: topic.id, title: topic.title, text: [...g.turns, `The other side: ${text}`].join('\n'), data: { score: g.result.score, side: g.side, log: g.log, flags: g.result.flags.map(f => f.type), missed: g.result.missed } });
        draw(); return root.querySelector('.verdict').scrollIntoView();
      }
      if (text.split(/\s+/).length < 6) return toast('That is too short to defend. Add a reason.');
      g.turns.push(text); g.log.push({ who: 'you', text });
      const scripted = debateReply(topic, g.side, text, g.used); g.used = scripted.used;
      if (ai()) { g.waiting = true; draw(); try { g.log.push({ who: 'coach', text: (await api.debate(topic.title, g.side === 'for' ? 'FOR' : 'AGAINST', messages(g.log))).reply }); } catch (e) { toast(`${e.message} The built-in opponent takes over.`); g.log.push({ who: 'coach', text: scripted.say.join('\n\n') }); } g.waiting = false; }
      else g.log.push({ who: 'coach', text: scripted.say.join('\n\n') });
      if (!root.isConnected) return;
      draw(); (root.querySelector('.compose') ?? root.querySelector('#steel')).scrollIntoView({ block: 'end' });
    },
  };
}
