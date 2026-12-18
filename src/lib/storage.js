/**
 * Storage adapter
 * ───────────────
 * Two backends with the same API:
 *   • Supabase (shared, real-time): enabled when the Supabase URL + anon key are set
 *     (VITE_SUPABASE_* in .env.local, or NEXT_PUBLIC_SUPABASE_* from Vercel's Supabase integration).
 *   • LocalStorage (demo): works out of the box, but only inside one browser.
 * Data layout: table trivia_docs(game_id, col, id, data jsonb); col = config | submissions | players | captions | votes.
 */
const env = import.meta.env;
/* ---------------- Sessions ----------------
 * Each group plays in its own session (code like "HALO42"). The code comes from the URL (?s=CODE),
 * otherwise from the last session used on this device. All data lives under games/{CODE}.
 */
const SESSION_KEY = 'trivia-session';
const cleanCode = (c) => (c || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
const urlCode = cleanCode(new URLSearchParams(location.search).get('s'));
if (urlCode) localStorage.setItem(SESSION_KEY, urlCode);
export const GAME_ID = urlCode || cleanCode(localStorage.getItem(SESSION_KEY)) || '';
export const hasSession = Boolean(GAME_ID);
export const newCode = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
/** Switch to a session (full reload so every listener re-binds to the new code). */
export function openSession(code, extra = {}) {
  const c = cleanCode(code);
  if (!c) return;
  localStorage.setItem(SESSION_KEY, c);
  const qs = new URLSearchParams({ s: c, ...extra });
  location.href = `${location.pathname}?${qs}${location.hash || '#how'}`;
}
export function leaveSession() { localStorage.removeItem(SESSION_KEY); location.href = location.pathname; }
/** Build a shareable link into this session. */
export const sessionUrl = (view, query = '') => `${location.origin}${location.pathname}?s=${GAME_ID}#${view}${query}`;
/** Sessions this device has hosted (for the "My sessions" list). */
export const mySessions = () => { try { return JSON.parse(localStorage.getItem('trivia-my-sessions')) || []; } catch { return []; } };
export const rememberSession = (s) => localStorage.setItem('trivia-my-sessions', JSON.stringify([s, ...mySessions().filter((x) => x.code !== s.code)].slice(0, 20)));
export async function sessionExists(code) {
  if (!isSharedCfg()) return localStorage.getItem(`${cleanCode(code)}:config`) !== null;
  const c = await sb();
  const { count } = await c.from(T).select('id', { count: 'exact', head: true }).eq('game_id', cleanCode(code)).eq('col', 'config');
  return (count || 0) > 0;
}
export const HOST_PIN = env.VITE_HOST_PIN || '1234';
// Supabase keys: VITE_* (manual) or NEXT_PUBLIC_* (added automatically by Vercel's Supabase integration)
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL; // filled in by vite.config.js
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const isShared = Boolean(SUPABASE_URL && SUPABASE_KEY);
function isSharedCfg() { return isShared; }

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/* ---------------- LocalStorage backend ---------------- */
const LS_SUBS = `${GAME_ID}:submissions`;
const LS_CONF = `${GAME_ID}:config`;
const listeners = new Set();
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { localStorage.setItem(k, JSON.stringify(v)); listeners.forEach((fn) => fn()); };
window.addEventListener('storage', (e) => { if (e.key === LS_SUBS || e.key === LS_CONF) listeners.forEach((fn) => fn()); });

const local = {
  subscribe(onSubs, onConfig) {
    const fire = () => { onSubs(read(LS_SUBS, [])); onConfig(read(LS_CONF, null)); };
    listeners.add(fire); fire();
    return () => listeners.delete(fire);
  },
  async saveSubmission(entry) {
    const subs = read(LS_SUBS, []);
    const i = subs.findIndex((s) => s.id === entry.id);
    if (i >= 0) subs[i] = entry; else subs.push(entry);
    try { write(LS_SUBS, subs); } catch (e) { throw new Error('Browser storage is full — delete some entries or connect Supabase.'); }
  },
  async deleteSubmission(id) { write(LS_SUBS, read(LS_SUBS, []).filter((s) => s.id !== id)); },
  async replaceSubmissions(list) { write(LS_SUBS, list); },
  async saveConfig(config) { write(LS_CONF, config); },
  subscribeList(col, cb) {
    const key = `${GAME_ID}:${col}`;
    const fire = () => cb(read(key, []));
    listeners.add(fire); fire();
    const onStorage = (e) => { if (e.key === key) fire(); };
    window.addEventListener('storage', onStorage);
    return () => { listeners.delete(fire); window.removeEventListener('storage', onStorage); };
  },
  async clear(col) { write(`${GAME_ID}:${col}`, []); },
  async remove(col, id) { const key = `${GAME_ID}:${col}`; write(key, read(key, []).filter((d) => d.id !== id)); },
  async put(col, doc) {
    const key = `${GAME_ID}:${col}`;
    const list = read(key, []).filter((d) => d.id !== doc.id);
    write(key, [...list, doc]);
  },
};

/* ---------------- Supabase backend (lazy-loaded) ----------------
 * One table, `trivia_docs` (see supabase.sql): every row is a JSON document keyed by
 * (game_id, col, id). Realtime pushes changes; we refetch the affected collection.
 */
const T = 'trivia_docs';
let sbPromise;
const sb = () => (sbPromise ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_KEY)));
const watchers = new Map(); // col -> Set<cb>
const timers = {};
let channelPromise;
/** Database problems are broadcast so the app can show a clear banner instead of failing silently. */
export const DB_ERROR_EVENT = 'trivia-db-error';
const reportDbError = (msg) => { console.error('[supabase]', msg); window.dispatchEvent(new CustomEvent(DB_ERROR_EVENT, { detail: msg })); };
async function fetchCol(col) {
  const c = await sb();
  const { data, error } = await c.from(T).select('id,data').eq('game_id', GAME_ID).eq('col', col);
  if (error) { reportDbError(error.message); return null; }
  return data.map((r) => ({ ...r.data, id: r.id }));
}
function refresh(col) {
  if (!watchers.has(col)) return;
  clearTimeout(timers[col]);
  timers[col] = setTimeout(async () => { const rows = await fetchCol(col); if (rows) watchers.get(col)?.forEach((cb) => cb(rows)); }, 120);
}
function ensureChannel() {
  // One channel per page; the promise is cached synchronously so concurrent callers can't add callbacks after subscribe()
  return (channelPromise ??= openChannel());
}
async function openChannel() {
  const c = await sb();
  const onChange = (p) => { const row = p.new && Object.keys(p.new).length ? p.new : p.old; if (row?.game_id === GAME_ID) refresh(row.col); else if (!row?.game_id) watchers.forEach((_, col) => refresh(col)); };
  return c.channel(`trivia_${GAME_ID}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: T, filter: `game_id=eq.${GAME_ID}` }, onChange)
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: T }, onChange)
    .subscribe((status) => { if (status === 'SUBSCRIBED') watchers.forEach((_, col) => refresh(col)); });
}
let pollTimer;
function startPolling() {
  // Safety net if Realtime isn't enabled on the table: re-read watched collections every few seconds
  pollTimer ??= setInterval(() => watchers.forEach((_, col) => refresh(col)), 4000);
}
function watch(col, cb) {
  startPolling();
  if (!watchers.has(col)) watchers.set(col, new Set());
  watchers.get(col).add(cb);
  ensureChannel();
  fetchCol(col).then((rows) => rows && cb(rows));
  return () => watchers.get(col)?.delete(cb);
}
async function upsert(col, id, data) {
  const c = await sb();
  const { error } = await c.from(T).upsert({ game_id: GAME_ID, col, id, data, updated_at: new Date().toISOString() });
  if (error) { reportDbError(error.message); throw new Error(error.message); }
  refresh(col);
}
async function del(col, id) {
  const c = await sb();
  const { error } = await c.from(T).delete().eq('game_id', GAME_ID).eq('col', col).eq('id', id);
  if (error) throw new Error(error.message);
  refresh(col);
}

let configChain = Promise.resolve();
let pendingConfig = null;
const supabase = {
  subscribe(onSubs, onConfig) {
    const a = watch('submissions', (rows) => onSubs(rows.sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0))));
    const b = watch('config', (rows) => { if (!rows.length) return onConfig(null); const { id, ...cfg } = rows[0]; onConfig(cfg); });
    return () => { a(); b(); };
  },
  saveSubmission: (entry) => upsert('submissions', entry.id, entry),
  deleteSubmission: (id) => del('submissions', id),
  async replaceSubmissions(list) {
    const c = await sb();
    await c.from(T).delete().eq('game_id', GAME_ID).eq('col', 'submissions');
    for (const s of list) await upsert('submissions', s.id, s);
    refresh('submissions');
  },
  // Config saves go out one at a time, newest last: two quick saves (e.g. a phase change then the timer)
  // could otherwise land out of order and the older one would overwrite the newer one.
  saveConfig(config) {
    pendingConfig = config;
    configChain = configChain.then(async () => {
      if (!pendingConfig) return;
      const c = pendingConfig; pendingConfig = null;
      await upsert('config', 'main', c).catch(() => {});
    });
    return configChain;
  },
  subscribeList: (col, cb) => watch(col, cb),
  remove: (col, id) => del(col, id),
  async clear(col) { const c = await sb(); await c.from(T).delete().eq('game_id', GAME_ID).eq('col', col); refresh(col); },
  put: (col, doc) => upsert(col, doc.id, doc),
};

export const store = isShared ? supabase : local;

/** Live phone-play collections */
export const LIVE = { players: 'players', captions: 'captions', votes: 'votes' };
import { normalizeQ } from './generator.js';
export const currentQuestion = (config) => {
  const qs = (config?.rounds || []).filter((q) => q.enabled !== false).map(normalizeQ);
  const i = Math.min(config?.stage?.index || 0, Math.max(0, qs.length - 1));
  return qs[i];
};

/** Test bots — fake phone players so the host can rehearse party games solo. */
export const BOT_NAMES = ['Bot Migs', 'Bot Bea', 'Bot Pao', 'Bot Kim', 'Bot Rina', 'Bot Jojo', 'Bot Joy', 'Bot Caloy'];
const BOT_CAPTIONS = ['When the PR has 47 comments', 'Me reading “quick question” on Slack', 'Prod is fine. Prod is fine. Prod is fine.', 'Matt seeing a 13-pointer', 'POV: you said “it works on my machine”', 'Friday 5:59 PM deploy energy', 'When UAT becomes you-at', 'The face of a man who just saw the Jira board'];
const BOT_WORDS = ['Chaos', 'Iconic', 'Legendary', 'Sabaw', 'Unbothered', 'Kilig', 'Petmalu', 'Vibes'];
export async function addBots(teams) {
  await Promise.all(BOT_NAMES.map((name, i) => store.put(LIVE.players, { id: `bot${i}`, name, teamId: teams[i % teams.length].id, joinedAt: Date.now(), bot: true })));
}
export async function removeBots() { await Promise.all(BOT_NAMES.map((_, i) => store.remove(LIVE.players, `bot${i}`))); }
export async function botsWrite(qid, mode, players, existing, imp) {
  const bots = players.filter((p) => p.bot && (!imp || imp.players.includes(p.id)) && !existing.some((c) => c.playerId === p.id));
  // Bots never repeat a caption someone already wrote for this meme
  const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const taken = new Set(existing.map((c) => norm(c.text)));
  const bank = (mode === 'oneword' ? BOT_WORDS : BOT_CAPTIONS);
  const free = [...bank.slice(qid.length % bank.length), ...bank.slice(0, qid.length % bank.length)].filter((t) => !taken.has(norm(t)));
  await Promise.all(bots.map((b, i) => {
    let text = free[i] || `${bank[i % bank.length]} (${b.name})`;
    // Bot clues are generic for everyone (impostor included) so they never give the word or the impostor away
    if (imp) text = ['Hmm, important', 'We use it daily', 'Kinda stressful', 'Team thing', 'So Pinoy', 'Love it', 'Classic', 'Every week'][(i + qid.length) % 8];
    return store.put(LIVE.captions, { id: `${qid}_${b.id}`, qid, playerId: b.id, playerName: b.name, teamId: b.teamId, text, order: Math.random() });
  }));
}
export async function botsVote(qid, players, entries, byPlayer) {
  const bots = players.filter((p) => p.bot);
  await Promise.all(bots.map((b) => {
    const opts = entries.filter((c) => c.playerId !== b.id);
    if (!opts.length) return null;
    const pick = opts[Math.floor(Math.random() * opts.length)];
    return store.put(LIVE.votes, { id: `${qid}_${b.id}`, qid, playerId: b.id, captionId: byPlayer ? pick.playerId : pick.id });
  }));
}

/** Restart the show: back to question 1, scores to 0, live answers wiped. Optionally kick all phone players. */
export async function resetGame(config, saveConfig, { players = false } = {}) {
  await Promise.all([store.clear(LIVE.captions), store.clear(LIVE.votes), players ? store.clear(LIVE.players) : null]);
  await saveConfig({ ...config, scores: {}, catScores: {}, teams: config.teams.map((t) => ({ ...t, score: 0 })), stage: { index: 0, revealed: false, phase: 'idle', awarded: {}, started: false, finished: false } });
}

/** Permanently delete a whole session (questions, submissions, photos, players, votes). */
export async function deleteSession(code) {
  const c = cleanCode(code);
  if (isShared) {
    const client = await sb();
    const { error } = await client.from(T).delete().eq('game_id', c);
    if (error) throw new Error(error.message);
  } else {
    Object.keys(localStorage).filter((k) => k.startsWith(`${c}:`)).forEach((k) => localStorage.removeItem(k));
  }
  localStorage.setItem('trivia-my-sessions', JSON.stringify(mySessions().filter((x) => x.code !== c)));
  if (localStorage.getItem(SESSION_KEY) === c) localStorage.removeItem(SESSION_KEY);
}

/** Bots answer a regular question: multiple choice, matching board or Story Awards vote (about half right). */
export async function botsAnswer(q, players) {
  const bots = players.filter((p) => p.bot);
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  const qid = `mc_${q.id}`;
  await Promise.all(bots.map((b) => {
    const base = { id: `${qid}_${b.id}`, qid, playerId: b.id };
    if (q.mode === 'storyvote') {
      const mine = (it) => it.answer?.trim().toLowerCase() === b.name.replace(/^bot\s+/i, '').trim().toLowerCase();
      const opts = (q.items || []).map((it, i) => (mine(it) ? null : String(i))).filter((x) => x != null);
      return opts.length ? store.put(LIVE.votes, { ...base, captionId: rnd(opts) }) : null;
    }
    if (q.type === 'match') {
      const picks = {};
      const left = [...(q.options || [])];
      (q.items || []).forEach((it, i) => {
        const pool = q.reuse ? q.options : left;
        if (!pool.length) return;
        const pick = Math.random() < 0.5 && pool.includes(it.answer) ? it.answer : rnd(pool);
        picks[i] = pick;
        if (!q.reuse) left.splice(left.indexOf(pick), 1);
      });
      return store.put(LIVE.votes, { ...base, picks });
    }
    if (!q.options?.length) return null;
    return store.put(LIVE.votes, { ...base, captionId: Math.random() < 0.5 && q.options.includes(q.answer) ? q.answer : rnd(q.options) });
  }));
}

/** Bots in Story Showdown: predict the champion, or vote in the current battle. */
export async function botsShowdown(q, sd, phase, players) {
  const bots = players.filter((p) => p.bot);
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  if (phase === 'predict') {
    const qid = `${sd.gid}_pred`;
    await Promise.all(bots.map((b) => store.put(LIVE.votes, { id: `${qid}_${b.id}`, qid, playerId: b.id, captionId: String(rnd(sd.entrants)) })));
  } else if (phase === 'match') {
    const qid = `${sd.gid}_r${sd.roundNo}m${sd.m}`;
    const cur = sd.queue[sd.m] || [];
    if (cur.length === 2) await Promise.all(bots.map((b) => store.put(LIVE.votes, { id: `${qid}_${b.id}`, qid, playerId: b.id, captionId: String(rnd(cur)) })));
  }
}
