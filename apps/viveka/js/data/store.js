import { db } from './db.js';
import { uuid, dayKey } from '../core/util.js';
import { mergeRecords, mergeLearning } from '../core/merge.js';
import { dailyPlan } from '../core/scheduler.js';

/** Everything the person has done, in memory for the views and written to the device after each change. */
const MAX_TEXT = 20000;   // the server refuses more (EntryDto.java)
const blankLearning = () => ({ lessons: {}, passed: {}, daily: {}, saved: {} });
export const store = {
  attempts: [], entries: [], learning: blankLearning(), settings: { theme: 'auto', startLevel: 0 }, account: null, error: null,
  listeners: new Set(),

  async load() {
    try {
      const { attempts, entries, kv } = await db.load();
      this.attempts = attempts; this.entries = entries;
      this.learning = { ...blankLearning(), ...kv.learning }; this.settings = { ...this.settings, ...kv.settings }; this.account = kv.account ?? null;
    } catch (e) { this.error = 'This browser does not allow storage, so your progress will be lost when you close the page.'; console.warn(e); }
  },
  async save(work) { try { await work(); } catch (e) { this.error = 'Your last change could not be stored on this device. Is its storage full?'; console.warn(e); } for (const l of this.listeners) l(); },

  addAttempt(a) { const row = { id: uuid(), at: new Date().toISOString(), ...a }; this.attempts.push(row); return this.save(() => db.put('attempts', row)).then(() => row); },
  saveEntry(e) {
    const now = new Date().toISOString(), old = this.entries.find(x => x.id === e.id);
    const row = { id: uuid(), at: now, ...old, ...e, updated: now };
    row.title = (row.title ?? '').slice(0, 300); row.text = (row.text ?? '').slice(0, MAX_TEXT);
    this.entries = this.entries.filter(x => x.id !== row.id).concat(row);
    return this.save(() => db.put('entries', row)).then(() => row);
  },
  deleteEntry(id) { const e = this.entries.find(x => x.id === id); return this.saveEntry({ id, type: e.type, deleted: true, title: '', item: null, text: '', data: null }); },
  get journal() { return this.entries.filter(e => !e.deleted).sort((a, b) => a.at < b.at ? 1 : -1); },

  setSettings(s) { this.settings = { ...this.settings, ...s }; return this.save(() => db.set('settings', this.settings)); },
  setAccount(a) { this.account = a; return this.save(() => db.set('account', a)); },
  updateLearning(change) { change(this.learning); return this.save(() => db.set('learning', this.learning)); },
  isSaved(id) { return Boolean(this.learning.saved[id]?.on); },
  get savedIds() { return Object.keys(this.learning.saved).filter(id => this.isSaved(id)); },
  /** A removed bookmark stays as { on: false }, so that other devices remove it too. */
  toggleSaved(id) { const on = !this.isSaved(id); return this.updateLearning(l => { l.saved[id] = { on, at: new Date().toISOString() }; }); },

  daily(pack, day = dayKey()) {
    if (!this.learning.daily[day]) { const ids = dailyPlan(pack, this.attempts, day, this.settings.startLevel || 1); this.updateLearning(l => { l.daily[day] = { ids, done: {} }; }); }
    return this.learning.daily[day];
  },
  finishDaily(slot, score, day) { return this.updateLearning(l => { if (l.daily[day]) l.daily[day].done[slot] = score; }); },

  export() { return { app: 'viveka', version: 1, exported: new Date().toISOString(), attempts: this.attempts, entries: this.entries, learning: this.learning }; },
  async absorb({ attempts = [], entries = [], learning }) {
    this.attempts = mergeRecords(this.attempts, attempts); this.entries = mergeRecords(this.entries, entries); this.learning = mergeLearning(this.learning, learning ?? {});
    await this.save(async () => { await db.put('attempts', ...this.attempts); await db.put('entries', ...this.entries); await db.set('learning', this.learning); });
  },
  async import(data) {
    if (data?.app !== 'viveka' || !Array.isArray(data.attempts) || !Array.isArray(data.entries)) throw new Error('This is not a Viveka backup file.');
    const str = v => typeof v === 'string';
    const attempts = data.attempts.filter(a => str(a.id) && str(a.item) && str(a.skill) && str(a.sub) && a.score >= 0 && a.score <= 1 && [1, 2, 3, 4].includes(a.level) && !Number.isNaN(Date.parse(a.at))).map(a => ({ ...a, ms: Number(a.ms) || 0 }));
    const entries = data.entries.filter(e => str(e.id) && str(e.type) && !Number.isNaN(Date.parse(e.at)));
    await this.absorb({ attempts, entries, learning: data.learning });
    return { attempts: attempts.length, entries: entries.length };
  },
  async erase() { this.attempts = []; this.entries = []; this.learning = blankLearning(); this.account = null; await this.save(() => db.clear()); await this.setSettings({}); },
};
