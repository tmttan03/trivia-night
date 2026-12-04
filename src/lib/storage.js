/**
 * Storage adapter
 * ───────────────
 * Two backends with the same API:
 *   • Firebase Firestore (shared, real-time) — enabled when VITE_FIREBASE_* keys are set
 *     in `.env.local` (see `.env.example` at the project root).
 *   • LocalStorage (demo) — works out of the box; syncs across tabs of the same browser.
 *
 * Data layout (Firestore):
 *   games/{GAME_ID}                      → { config: {...} }   (teams, question bank, rounds, settings)
 *   games/{GAME_ID}/submissions/{id}     → one teammate entry (includes compressed base64 photo)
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
  const { fs, db } = await fb();
  return (await fs.getDoc(fs.doc(db, 'games', cleanCode(code)))).exists();
}
export const HOST_PIN = env.VITE_HOST_PIN || '1234';
const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};
export const isShared = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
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
    try { write(LS_SUBS, subs); } catch (e) { throw new Error('Browser storage is full — delete some entries or connect Firebase.'); }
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
  async remove(col, id) { const key = `${GAME_ID}:${col}`; write(key, read(key, []).filter((d) => d.id !== id)); },
  async put(col, doc) {
    const key = `${GAME_ID}:${col}`;
    const list = read(key, []).filter((d) => d.id !== doc.id);
    write(key, [...list, doc]);
  },
};

/* ---------------- Firebase backend (lazy-loaded) ---------------- */
let fbPromise;
const fb = () => (fbPromise ??= (async () => {
  const { initializeApp } = await import('firebase/app');
  const fs = await import('firebase/firestore');
  const app = initializeApp(firebaseConfig);
  const db = fs.getFirestore(app);
  return { fs, db, gameRef: fs.doc(db, 'games', GAME_ID), subsCol: fs.collection(db, 'games', GAME_ID, 'submissions') };
})());

const firebase = {
  subscribe(onSubs, onConfig) {
    let unsubs = [];
    let cancelled = false;
    fb().then(({ fs, gameRef, subsCol }) => {
      if (cancelled) return;
      unsubs.push(fs.onSnapshot(subsCol, (snap) => onSubs(snap.docs.map((d) => ({ ...d.data(), id: d.id })).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)))));
      unsubs.push(fs.onSnapshot(gameRef, (snap) => onConfig(snap.exists() ? snap.data().config : null)));
    });
    return () => { cancelled = true; unsubs.forEach((u) => u()); };
  },
  async saveSubmission(entry) { const { fs, db } = await fb(); await fs.setDoc(fs.doc(db, 'games', GAME_ID, 'submissions', entry.id), entry); },
  async deleteSubmission(id) { const { fs, db } = await fb(); await fs.deleteDoc(fs.doc(db, 'games', GAME_ID, 'submissions', id)); },
  async replaceSubmissions(list) {
    const { fs, db, subsCol } = await fb();
    const existing = await fs.getDocs(subsCol);
    const batch = fs.writeBatch(db);
    existing.forEach((d) => batch.delete(d.ref));
    list.forEach((s) => batch.set(fs.doc(db, 'games', GAME_ID, 'submissions', s.id), s));
    await batch.commit();
  },
  async saveConfig(config) { const { fs, gameRef } = await fb(); await fs.setDoc(gameRef, { config }); },
  subscribeList(col, cb) {
    let un = () => {}; let cancelled = false;
    fb().then(({ fs, db }) => { if (!cancelled) un = fs.onSnapshot(fs.collection(db, 'games', GAME_ID, col), (snap) => cb(snap.docs.map((d) => ({ ...d.data(), id: d.id })))); });
    return () => { cancelled = true; un(); };
  },
  async remove(col, id) { const { fs, db } = await fb(); await fs.deleteDoc(fs.doc(db, 'games', GAME_ID, col, id)); },
  async put(col, doc) { const { fs, db } = await fb(); await fs.setDoc(fs.doc(db, 'games', GAME_ID, col, doc.id), doc); },
};

export const store = isShared ? firebase : local;

/** Live phone-play collections */
export const LIVE = { players: 'players', captions: 'captions', votes: 'votes' };
export const currentQuestion = (config) => {
  const qs = (config?.rounds || []).filter((q) => q.enabled !== false);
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
  await Promise.all(bots.map((b, i) => {
    let text = mode === 'oneword' ? BOT_WORDS[(i + qid.length) % BOT_WORDS.length] : BOT_CAPTIONS[(i + qid.length) % BOT_CAPTIONS.length];
    if (imp) text = imp.impostorId === b.id ? ['Hmm, important', 'We use it daily', 'Kinda stressful', 'Team thing'][i % 4] : `${imp.word.split(' ')[0].slice(0, 3)}… ${['daily', 'yes!', 'classic', 'always'][i % 4]}`;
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
