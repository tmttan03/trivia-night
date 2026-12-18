import { uiAlert, uiConfirm, uiPrompt } from '../lib/dialog.jsx';
import React, { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Download, Eye, EyeOff, Pencil, Plus, Trash2, Upload, Wand2, RotateCcw, Users, Library, Trophy, ListOrdered, Settings, Tv } from 'lucide-react';
import { CategoryBadge, Modal, QuestionEditor, Spoiler } from '../components/ui.jsx';
import { generateRounds, generateQuickShow, generateCustom, syncSubmissions, segmentAvailability, SEGMENTS, estimateSeconds, ROUNDS } from '../lib/generator.js';
import { compressImage } from '../lib/image.js';
import { store, uid, isShared, addBots, removeBots, resetGame, deleteSession, sessionUrl, GAME_ID, leaveSession } from '../lib/storage.js';
import { DEMO_TEAMMATES } from '../data/seed.js';
import { defaultConfig } from '../data/seed.js';
import { playUrl, qrSrc } from '../components/CaptionBattle.jsx';
import PhotoAdjuster from '../components/PhotoAdjuster.jsx';
import StagePreview from '../components/StagePreview.jsx';

const TABS = [
  ['subs', 'Submissions', Users], ['bank', 'Ice Breakers & Lore', Library], ['custom', 'Custom & Awards', Trophy],
  ['rounds', 'Game Rounds', ListOrdered], ['settings', 'Teams & Backup', Settings],
];

export default function HostView({ subs, config, saveConfig, goStage }) {
  const [tab, setTab] = useState('subs');
  const [edit, setEdit] = useState(null); // { list, item }
  const [editSub, setEditSub] = useState(null);
  const [adjust, setAdjust] = useState(false);
  const [preview, setPreview] = useState(null); // question id shown in the big-screen preview
  const [flash, setFlash] = useState('');
  const fileRef = useRef();
  const toast = (m) => { setFlash(m); setTimeout(() => setFlash(''), 2500); };

  // Spoiler shield: other people's photos and answers stay blurred so the host can play along
  const SHIELD_KEY = `trivia-shield:${GAME_ID}`;
  const [shield, setShield] = useState(() => localStorage.getItem(SHIELD_KEY) !== 'off');
  const toggleShield = () => { localStorage.setItem(SHIELD_KEY, shield ? 'off' : 'on'); setShield(!shield); };
  const myIds = (() => { try { return JSON.parse(localStorage.getItem(`trivia-mysubs:${GAME_ID}`)) || []; } catch { return []; } })();
  const hideSub = (s) => shield && !myIds.includes(s.id);

  // Build My Game
  const [builder, setBuilder] = useState(null);
  const openBuilder = () => {
    const saved = config.settings.builder;
    const picks = saved?.picks || SEGMENTS.map((sg) => ({ key: sg.key, on: ['warmup', 'baby', 'lore', 'ttl', 'caption', 'impostor'].includes(sg.key), count: sg.def }));
    // include any new segment types not in an older saved list
    SEGMENTS.forEach((sg) => { if (!picks.some((p) => p.key === sg.key)) picks.push({ key: sg.key, on: false, count: sg.def }); });
    setBuilder({ picks, shuffleOrder: !!saved?.shuffleOrder, avail: segmentAvailability(config, subs) });
  };
  const buildGame = async () => {
    const chosen = builder.picks.filter((p) => p.on);
    if (!chosen.length) return toast('Pick at least one game.');
    if (config.rounds.length && !(await uiConfirm('Replace the current lineup with your custom game?'))) return;
    const rounds = generateCustom(config, subs, chosen, { shuffleOrder: builder.shuffleOrder });
    await saveConfig({ ...config, rounds, settings: { ...config.settings, builtAt: Date.now(), builder: { picks: builder.picks, shuffleOrder: builder.shuffleOrder } }, stage: { index: 0, revealed: false, phase: 'idle' } });
    setBuilder(null); setTab('rounds');
    toast(`🎛️ Custom game ready: ${rounds.length} items, ~${Math.round(rounds.reduce((t, q) => t + estimateSeconds(q), 0) / 60)} min`);
  };
  const setPick = (i, patch) => setBuilder((b) => ({ ...b, picks: b.picks.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));
  const movePick = (i, d) => setBuilder((b) => { const a = [...b.picks]; const j = i + d; if (j < 0 || j >= a.length) return b; [a[i], a[j]] = [a[j], a[i]]; return { ...b, picks: a }; });

  // Section controls in Game Rounds (by segment when built from the builder/quick show, else by round)
  const sectionOf = (q) => (q.seg ? q.seg.replace(/\d+$/, '') : `r${q.round}`);
  const toggleSection = (key, on) => saveConfig({ ...config, rounds: config.rounds.map((q) => (sectionOf(q) === key ? { ...q, enabled: on } : q)) });
  // A built lineup is a snapshot: find submissions added since, and pull them into the sections already in the game
  const pending = config.rounds.length ? syncSubmissions(config.rounds, subs).added : 0;
  const pullSubmissions = async () => {
    const { rounds, added } = syncSubmissions(config.rounds, subs);
    if (!added) return toast('Everything submitted is already in the game.');
    await saveConfig({ ...config, rounds, settings: { ...config.settings, builtAt: Date.now() } });
    toast(`📥 Added ${added} new submission item${added === 1 ? '' : 's'} to the game`);
  };
  // Story Showdown is a new game: offer to add it to an already-built lineup (at the end, with its how-to-play card)
  const showdownQs = config.rounds.some((q) => q.mode === 'showdown') ? [] : generateRounds({ icebreakers: [], lore: [], custom: [] }, subs, { all: true }).filter((q) => q.mode === 'showdown');
  const addShowdown = async () => {
    await saveConfig({ ...config, rounds: [...config.rounds, ...showdownQs.map((q, i) => ({ ...q, seg: 'showdown', intro: i === 0 }))] });
    toast('🥊 Story Showdown added at the end of the game');
  };
  const removeSection = async (key, label) => { if (await uiConfirm(`Remove the whole “${label}” section from this game?`)) saveConfig({ ...config, rounds: config.rounds.filter((q) => sectionOf(q) !== key) }); };

  const updList = (list, fn) => saveConfig({ ...config, [list]: fn(config[list]) });
  const saveItem = async () => {
    const { list, item, section } = edit;
    if (section && !config.rounds.some((q) => q.id === item.id)) {
      // New host question inside a Game Rounds section: drop it at the end of that section,
      // and keep a copy in the matching bank so it survives "Build My Game" / "Full Game"
      const rounds = [...config.rounds];
      let last = -1; rounds.forEach((q, i) => { if (sectionOf(q) === section) last = i; });
      const ref = rounds[last];
      rounds.splice(last + 1, 0, { ...item, ...(ref?.seg ? { seg: ref.seg } : {}), intro: false });
      const party = ['caption', 'oneword', 'impostor'].includes(item.mode);
      const bank = item.round === 1 ? 'icebreakers' : item.round === 3 && !party ? 'lore' : 'custom';
      const { seg, intro, ...plain } = item;
      await saveConfig({ ...config, rounds, [bank]: [...config[bank], { ...plain, id: uid(), hostAdded: true }] });
      setEdit(null); toast('➕ Question added to this section');
      return;
    }
    updList(list, (arr) => (arr.some((q) => q.id === item.id) ? arr.map((q) => (q.id === item.id ? item : q)) : [...arr, item]));
    setEdit(null);
  };
  // Blank question shaped like the section it goes into (same round, category, game mode and points)
  const newInSection = (key, first) => setEdit({
    list: 'rounds', section: key,
    item: {
      id: uid(), round: first.round, category: first.category, mode: first.mode === 'storyvote' ? undefined : first.mode, type: 'mc', points: first.mode === 'storyvote' ? 100 : first.points ?? 100,
      prompt: first.mode === 'caption' ? '🎤 CAPTION IT! Write the funniest caption for this meme.' : '', options: [], answer: '', note: '',
      ...(first.mode === 'caption' ? { image: '', hideImage: false } : {}), enabled: true,
    },
  });
  const move = (list, i, d) => updList(list, (arr) => { const a = [...arr]; const j = i + d; if (j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j], a[i]]; return a; });
  const toggle = (list, id) => updList(list, (arr) => arr.map((q) => (q.id === id ? { ...q, enabled: q.enabled === false } : q)));
  const remove = async (list, id) => (await uiConfirm('Delete this question?')) && updList(list, (arr) => arr.filter((q) => q.id !== id));

  const generate = async () => {
    if (config.rounds.length && !(await uiConfirm('Regenerate all rounds? This replaces the current round list (scores are kept).'))) return;
    const rounds = generateRounds(config, subs, { all: true });
    saveConfig({ ...config, rounds, settings: { ...config.settings, builtAt: Date.now() }, stage: { index: 0, revealed: false } });
    toast(`⚡ Generated ${rounds.length} questions across ${new Set(rounds.map((r) => r.round)).size} rounds!`);
    setTab('rounds');
  };

  const quickShow = async (min) => {
    if (config.rounds.length && !(await uiConfirm(`Replace the current lineup with a random ${min}-minute Quick Show?`))) return;
    const rounds = generateQuickShow(config, subs, min);
    saveConfig({ ...config, rounds, settings: { ...config.settings, timer: 15, builtAt: Date.now() }, stage: { index: 0, revealed: false, phase: 'idle' } });
    toast(`🎲 Quick Show ready: ${rounds.length} items, ~${Math.round(rounds.reduce((t, q) => t + estimateSeconds(q), 0) / 60)} min. Timer set to 15s.`);
    setTab('rounds');
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), config, submissions: subs }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `halosoft-trivia-backup-${Date.now()}.json`; a.click();
  };
  const importJson = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data.config) throw new Error('Not a trivia backup file');
      if (!(await uiConfirm(`Restore backup with ${data.submissions?.length || 0} submissions? This replaces current data.`))) return;
      await store.replaceSubmissions(data.submissions || []);
      await saveConfig(data.config);
      toast('✅ Backup restored');
    } catch (ex) { (await uiAlert(ex.message)); }
    e.target.value = '';
  };

  const QRow = ({ list, q, i, n }) => (
    <div className={`card p-3 flex items-start gap-3 ${q.enabled === false ? 'opacity-40' : ''}`}>
      <div className="flex flex-col gap-1">
        <button className="btn-ghost p-1" onClick={() => move(list, i, -1)} disabled={i === 0}><ArrowUp size={14} /></button>
        <button className="btn-ghost p-1" onClick={() => move(list, i, 1)} disabled={i === n - 1}><ArrowDown size={14} /></button>
      </div>
      {(q.photo || q.image) && <Spoiler hide={shield && !!q.photo} label="peek"><img src={q.photo || q.image} className="w-14 h-14 rounded-full object-cover" alt="" /></Spoiler>}
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          {list === 'rounds' && <span className="text-xs font-bold text-neon">R{q.round}</span>}
          <CategoryBadge category={q.category} /><span className="text-xs text-white/50">{q.points} pts</span>
        </div>
        <p className="text-sm whitespace-pre-line line-clamp-3">{q.prompt}</p>
        {q.type === 'match'
          ? <Spoiler hide={shield} className="mt-1"><div className="flex flex-wrap gap-1">{q.items.map((it, k) => <span key={k} className="text-[11px] rounded-full bg-white/10 px-2 py-0.5">{it.photo ? <img src={it.photo} className="inline w-4 h-4 rounded-full object-cover mr-1" alt="" /> : `${it.label} → `}{it.answer}</span>)}</div></Spoiler>
          : q.answer ? <Spoiler hide={shield} className="mt-1"><p className="text-xs text-teal-300">✔ {q.answer}</p></Spoiler> : null}
      </div>
      <div className="flex gap-1">
        {list === 'rounds' && <button className="btn-ghost p-2" title="Preview on the big screen" onClick={() => setPreview(q.id)}><Tv size={14} /></button>}
        <button className="btn-ghost p-2" title="Toggle on/off" onClick={() => toggle(list, q.id)}>{q.enabled === false ? <EyeOff size={14} /> : <Eye size={14} />}</button>
        <button className="btn-ghost p-2" onClick={() => setEdit({ list, item: { ...q } })}><Pencil size={14} /></button>
        <button className="btn-ghost p-2" onClick={() => remove(list, q.id)}><Trash2 size={14} /></button>
      </div>
    </div>
  );
  const QList = ({ list }) => <div className="space-y-2">{config[list].map((q, i) => <QRow key={q.id} list={list} q={q} i={i} n={config[list].length} />)}</div>;

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="font-display text-3xl neon-title">Host Question Forge</h2>
          <p className="text-xs text-white/50">Storage: {isShared ? '🟢 Shared (Supabase)' : '🟡 Demo mode (this browser only)'} · {subs.length} submissions · {config.rounds.length} questions ready{config.rounds.length ? ` · ~${Math.round(config.rounds.filter((q) => q.enabled !== false).reduce((t, q) => t + estimateSeconds(q), 0) / 60)} min` : ''}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className="btn-ghost" title="Load 10 demo teammates + 8 bot phone players" onClick={async () => {
            if (!subs.some((s) => s.demo)) for (const t of DEMO_TEAMMATES) await store.saveSubmission({ ...t, id: uid(), createdAt: Date.now(), demo: true });
            await addBots(config.teams);
            toast('🧪 Test feed loaded: 10 demo teammates + 8 bot players. Now pick a Quick Show!');
          }}>🧪 Load Test Feed</button>
          <button className="btn-gold" onClick={openBuilder}>🎛️ Build My Game</button>
          <button className="btn-ghost" onClick={() => setAdjust(true)} title="Crop or zoom baby photos without seeing whose they are">👶 Adjust baby photos</button>
          <button className={`btn ${shield ? 'bg-electric text-white' : 'bg-white/5'}`} onClick={toggleShield} title="Blur other people's photos and answers so you can play too">{shield ? '🙈 Spoiler shield ON' : '👀 Showing answers'}</button>
          <button className="btn-teal" onClick={() => quickShow(5)} title="Random lineup, ~5 minutes">🎲 Quick Show · 5 min</button>
          <button className="btn-teal" onClick={() => quickShow(10)} title="Random lineup, ~10 minutes">🎲 Quick Show · 10 min</button>
          <button className="btn-ghost" onClick={generate}><Wand2 size={18} /> Full Game (all rounds)</button>
          <button className="btn-primary" onClick={goStage} disabled={!config.rounds.length}>Go Live ▶</button>
        </div>
      </div>
      {flash && <div className="mb-4 card p-3 border-neon text-neon animate-pop">{flash}</div>}

      <div className="flex gap-2 overflow-x-auto mb-5 pb-1">
        {TABS.map(([k, l, I]) => (
          <button key={k} onClick={() => setTab(k)} className={`btn whitespace-nowrap ${tab === k ? 'bg-electric text-white' : 'bg-white/5 text-white/70 hover:bg-white/10'}`}><I size={16} />{l}</button>
        ))}
      </div>

      {tab === 'subs' && (
        subs.length === 0 ? <p className="text-white/50 card p-6 text-center">No submissions yet. Share the Submit link, or use “Load Demo Teammates” on the Submit page.</p> : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {subs.map((s) => (
              <div key={s.id} className="card p-4">
                <div className="flex items-center gap-3 mb-2">
                  {s.photo ? <Spoiler hide={hideSub(s)} label="peek"><img src={s.photo} className="w-14 h-14 rounded-full object-cover border-2 border-neon" alt="" /></Spoiler> : <div className="w-14 h-14 rounded-full bg-white/10 grid place-items-center">👶</div>}
                  <div className="min-w-0 flex-1">
                    <p className="font-bold truncate">{s.nickname} {s.demo && <span className="text-[10px] text-teal-300">DEMO</span>}</p>
                    <p className="text-xs text-white/50 truncate">{s.fullName} · {s.team}{s.heightCm ? ` · ${s.heightCm} cm` : ''}{s.birthdate ? ` · 🎂${s.shareAge ? '' : ' (no age)'}` : ''}</p>
                  </div>
                  <button className="btn-ghost p-2" onClick={() => setEditSub({ ...s })}><Pencil size={14} /></button>
                  <button className="btn-ghost p-2" onClick={async () => (await uiConfirm(`Delete ${s.nickname}?`)) && store.deleteSubmission(s.id)}><Trash2 size={14} /></button>
                </div>
                {myIds.includes(s.id) && <p className="text-[10px] text-neon mb-1">⭐ Your submission</p>}
                <Spoiler hide={hideSub(s)} label="Tap to peek at answers">
                <ul className="text-xs text-white/70 space-y-1">
                  <li>😂 {s.weird || '—'}</li><li>💛 {s.memory || '—'}</li><li>🤯 {s.fact || '—'}</li><li className="text-rose-300">🤥 {s.lie || '—'}</li><li>☕ {s.coffee || '—'}</li>{s.emojis && <li>🔮 {s.emojis}</li>}{s.memes?.length > 0 && <li className="flex gap-1 pt-1">{s.memes.map((m, i) => <img key={i} src={m} className="w-10 h-10 rounded object-cover" alt="" />)}</li>}{s.ownQ && <li className="text-electric">🧠 {s.ownQ} → {s.ownA}</li>}
                </ul>
                </Spoiler>
              </div>
            ))}
          </div>
        ))}

      {tab === 'bank' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <section>
            <div className="flex justify-between items-center mb-2"><h3 className="font-display text-lg text-teal-300">Round 1 · Warm-Up Bank</h3>
              <button className="btn-ghost text-sm" onClick={() => setEdit({ list: 'icebreakers', item: { id: uid(), category: 'coffee', type: 'mc', prompt: '', options: [], answer: '', note: '', points: 100, enabled: true } })}><Plus size={14} />Add</button></div>
            <QList list="icebreakers" />
          </section>
          <section>
            <div className="flex justify-between items-center mb-2"><h3 className="font-display text-lg text-neon">🏆 Halosoft Legends & Inside Jokes</h3>
              <button className="btn-ghost text-sm" onClick={() => setEdit({ list: 'lore', item: { id: uid(), category: 'lore', type: 'mc', prompt: '', options: [], answer: '', note: '', points: 200, enabled: true } })}><Plus size={14} />Add</button></div>
            <QList list="lore" />
          </section>
        </div>
      )}

      {tab === 'custom' && (
        <section>
          <div className="flex flex-wrap gap-2 mb-3">
            <button className="btn-primary" onClick={() => setEdit({ list: 'custom', item: { id: uid(), category: 'custom', type: 'mc', round: 3, prompt: '', options: [], answer: '', note: '', points: 100, enabled: true } })}><Plus size={16} />Custom Question</button>
            <button className="btn-gold" onClick={() => setEdit({ list: 'custom', item: { id: uid(), category: 'award', type: 'mc', round: 5, prompt: '🎖️ Halosoft Superlative: “Most Likely to…”', options: [], answer: '', note: '', points: 100, enabled: true } })}><Trophy size={16} />Superlative Award</button>
          </div>
          <p className="text-xs text-white/50 mb-3">Awards with blank choices auto-fill with 3 random teammate names + the winner.</p>
          <QList list="custom" />
        </section>
      )}

      {tab === 'rounds' && (
        config.rounds.length === 0 ? <p className="card p-6 text-center text-white/50">Click <b className="text-neon">Auto-Generate Rounds</b> to build the game from submissions + the question bank.</p> : (
          <div className="space-y-6">
            {pending > 0 && (
              <div className="card p-3 border-neon flex flex-wrap items-center gap-3">
                <p className="text-sm flex-1">📥 {pending} submission item{pending === 1 ? '' : 's'} (baby photos, stories, coffee orders, memes…) {pending === 1 ? "isn't" : "aren't"} in this game yet.</p>
                <button className="btn-gold text-sm" onClick={pullSubmissions}>🔄 Add all submissions</button>
              </div>
            )}
            {showdownQs.length > 0 && (
              <div className="card p-3 border-electric flex flex-wrap items-center gap-3">
                <p className="text-sm flex-1">🥊 New game: <b>Story Showdown</b>, a knockout bracket of the funniest stories and good-times memories ({showdownQs.length} bracket{showdownQs.length === 1 ? '' : 's'}).</p>
                <button className="btn-primary text-sm" onClick={addShowdown}>🥊 Add Story Showdown</button>
              </div>
            )}
            {[...new Set(config.rounds.map(sectionOf))].map((key) => {
              const items = config.rounds.map((q, i) => ({ q, i })).filter(({ q }) => sectionOf(q) === key);
              const seg = SEGMENTS.find((sg) => sg.key === key);
              const label = seg ? `${seg.emoji} ${seg.label}` : `Round ${items[0].q.round}: ${ROUNDS[items[0].q.round]}`;
              const onCount = items.filter(({ q }) => q.enabled !== false).length;
              return (
                <section key={key} className={onCount ? '' : 'opacity-50'}>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <h3 className="font-display text-lg text-neon flex-1">{label} <span className="text-white/40 text-sm">({onCount}/{items.length} on)</span></h3>
                    {items[0].q.type !== 'match' && items[0].q.mode !== 'showdown' && <button className="btn-ghost text-xs text-neon" onClick={() => newInSection(key, items[0].q)}><Plus size={14} /> Add question</button>}
                    <button className="btn-ghost text-xs" onClick={() => toggleSection(key, onCount === 0)}>{onCount === 0 ? <><Eye size={14} /> Show section</> : <><EyeOff size={14} /> Hide section</>}</button>
                    <button className="btn-ghost text-xs text-rose-300" onClick={() => removeSection(key, label)}><Trash2 size={14} /> Remove</button>
                  </div>
                  <div className="space-y-2">{items.map(({ q, i }) => <QRow key={q.id} list="rounds" q={q} i={i} n={config.rounds.length} />)}</div>
                </section>
              );
            })}
          </div>
        ))}

      {tab === 'settings' && (
        <div className="grid md:grid-cols-2 gap-6">
          <section className="card p-5 space-y-4 md:col-span-2">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <p className="label">Scoring</p>
                <div className="flex gap-2">
                  {[['individual', '👤 Per person'], ['team', '👥 Per team']].map(([k, l]) => (
                    <button key={k} className={`btn flex-1 ${(config.settings.scoring || 'individual') === k ? 'bg-neon text-black' : 'bg-white/5'}`} onClick={() => saveConfig({ ...config, settings: { ...config.settings, scoring: k } })}>{l}</button>
                  ))}
                </div>
                <p className="text-xs text-white/50 mt-1">{(config.settings.scoring || 'individual') === 'individual' ? 'Every player earns their own points; the stage shows a personal leaderboard. Players don’t pick a team.' : 'Players pick a team when they join; points go to the team.'}</p>
              </div>
              <div>
                <p className="label">Submissions</p>
                {config.settings.submissionsOpen === false ? (
                  <div className="flex items-center gap-2"><span className="text-rose-300 font-bold flex-1">🔒 Closed</span><button className="btn-ghost" onClick={() => saveConfig({ ...config, settings: { ...config.settings, submissionsOpen: true } })}>Reopen</button></div>
                ) : (
                  <div className="flex items-center gap-2"><span className="text-teal-300 font-bold flex-1">🟢 Open</span><button className="btn-ghost" onClick={() => saveConfig({ ...config, settings: { ...config.settings, submissionsOpen: false } })}>Close now</button></div>
                )}
                <p className="text-xs text-white/50 mt-1">Closes automatically when you open the Live Stage. Teammates can edit their answers until then.</p>
              </div>
            </div>
          </section>

          <section className={`card p-5 space-y-3 ${(config.settings.scoring || 'individual') === 'individual' ? 'opacity-60' : ''}`}>
            <h3 className="font-display text-lg text-teal-300">Teams {(config.settings.scoring || 'individual') === 'individual' && <span className="text-xs text-white/50 font-body">(only used in per-team scoring)</span>}</h3>
            {config.teams.map((t, i) => (
              <div key={t.id} className="flex gap-2">
                <input className="input w-16 text-center" value={t.emoji} onChange={(e) => saveConfig({ ...config, teams: config.teams.map((x, j) => (j === i ? { ...x, emoji: e.target.value } : x)) })} />
                <input className="input" value={t.name} onChange={(e) => saveConfig({ ...config, teams: config.teams.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                <input type="number" className="input w-24" value={t.score} onChange={(e) => saveConfig({ ...config, teams: config.teams.map((x, j) => (j === i ? { ...x, score: Number(e.target.value) } : x)) })} />
                <button className="btn-ghost p-2" onClick={() => saveConfig({ ...config, teams: config.teams.filter((_, j) => j !== i) })}><Trash2 size={14} /></button>
              </div>
            ))}
            <div className="flex gap-2">
              <button className="btn-ghost" onClick={() => saveConfig({ ...config, teams: [...config.teams, { id: uid(), name: 'New Team', emoji: '🔥', score: 0 }] })}><Plus size={14} />Add team</button>
              <button className="btn-ghost" onClick={async () => (await uiConfirm('Reset all scores to 0?')) && saveConfig({ ...config, scores: {}, catScores: {}, teams: config.teams.map((t) => ({ ...t, score: 0 })) })}><RotateCcw size={14} />Reset scores</button>
            </div>
            <div>
              <label className="label mt-3">Default timer</label>
              <div className="flex gap-2">{[15, 30, 45].map((s) => <button key={s} className={`btn ${config.settings.timer === s ? 'bg-neon text-black' : 'bg-white/5'}`} onClick={() => saveConfig({ ...config, settings: { ...config.settings, timer: s } })}>{s}s</button>)}</div>
            </div>
          </section>
          <section className="card p-5 space-y-3 md:col-span-2 border-rose-500/40">
            <h3 className="font-display text-lg text-rose-300">🔄 Reset the Game</h3>
            <div className="grid sm:grid-cols-3 gap-3">
              <button className="btn-gold flex-col py-4" onClick={async () => { if (!(await uiConfirm('Restart the show?\n\n• Back to question 1\n• All scores → 0\n• Phone answers, captions & votes cleared\n\nPlayers stay joined. Questions and submissions are kept.'))) return; await resetGame(config, saveConfig); toast('🔄 Game restarted from question 1'); }}>
                <span className="text-lg">🔄 Restart game</span><span className="text-xs font-normal">Scores 0 · back to Q1 · players stay</span>
              </button>
              <button className="btn-danger flex-col py-4" onClick={async () => { if (!(await uiConfirm('Restart AND remove all joined players?\nEveryone will need to open the Play link and join again.'))) return; await resetGame(config, saveConfig, { players: true }); toast('🧹 Game restarted, all players removed'); }}>
                <span className="text-lg">🧹 Restart + kick players</span><span className="text-xs font-normal">Fresh start for a new group</span>
              </button>
              <button className="btn-ghost flex-col py-4" onClick={async () => { if (!(await uiConfirm('Reset scores only (keep the current question)?'))) return; saveConfig({ ...config, scores: {}, catScores: {}, teams: config.teams.map((t) => ({ ...t, score: 0 })) }); toast('Scores reset to 0'); }}>
                <span className="text-lg">0️⃣ Reset scores only</span><span className="text-xs font-normal">Keep the current question</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3">
              <p className="text-sm flex-1">🗑️ <b>Delete this session ({GAME_ID})</b>: removes everything (questions, submissions, photos, memes, players, scores). Can’t be undone.</p>
              <button className="btn-danger" onClick={async () => {
                const typed = (await uiPrompt({ title: `Delete session ${GAME_ID}?`, message: 'This permanently deletes every question, submission, photo, meme, player and score in this session.\nDownload a backup first if you want to keep anything.\n\nType the session code to confirm:', placeholder: GAME_ID, danger: true, okText: 'Delete forever' }));
                if ((typed || '').trim().toUpperCase() !== GAME_ID) return toast('Delete cancelled');
                try { await deleteSession(GAME_ID); location.href = location.pathname; } catch (e) { (await uiAlert(`Could not delete: ${e.message}`)); }
              }}><Trash2 size={16} /> Delete session</button>
            </div>
            <p className="text-xs text-white/50">Need new questions too? Click <b>Quick Show</b> or <b>Full Game</b> at the top to rebuild the lineup. To wipe everything for a different group, create a new session instead.</p>
          </section>

          <section className="card p-5 space-y-3 md:col-span-2">
            <h3 className="font-display text-lg text-teal-300">🔗 Share Links · session <span className="text-neon">{GAME_ID}</span></h3>
            <p className="text-xs text-white/50">Everyone can also open the site and type the code <b className="text-neon">{GAME_ID}</b>. <button className="underline" onClick={leaveSession}>Switch / create another session</button></p>
            {!isShared && <p className="text-xs text-neon">⚠️ Demo mode: links only work on this device. Connect Supabase (see README) so phones can submit and vote.</p>}
            {[['📝 Submit secrets (before the event)', sessionUrl('submit')], ['🎮 Play / vote (during the event)', playUrl()]].map(([l, u]) => (
              <div key={u} className="flex items-center gap-3 flex-wrap">
                <img src={qrSrc(u, 120)} alt="" className="w-20 h-20 rounded bg-white p-1" />
                <div className="flex-1 min-w-0"><p className="font-bold text-sm">{l}</p><p className="font-mono text-xs text-white/60 break-all">{u}</p></div>
                <button className="btn-ghost text-sm" onClick={() => { navigator.clipboard.writeText(u); toast('Link copied!'); }}>Copy</button>
              </div>
            ))}
            <p className="label mt-2">Per-team play links (team pre-selected)</p>
            <div className="grid sm:grid-cols-2 gap-2">
              {config.teams.map((t) => (
                <button key={t.id} className="btn-ghost justify-between text-sm" onClick={() => { navigator.clipboard.writeText(playUrl(t.id)); toast(`${t.name} link copied!`); }}>
                  <span>{t.emoji} {t.name}</span><span className="text-xs text-white/50">Copy link</span>
                </button>
              ))}
            </div>
            <button className="btn-ghost text-sm" onClick={() => {
              const txt = [`🎤 Halosoft PH Trivia Night — join on your phone!`, '', ...config.teams.map((t) => `${t.emoji} ${t.name}: ${playUrl(t.id)}`)].join('\n');
              navigator.clipboard.writeText(txt); toast('Slack message with all team links copied!');
            }}>📋 Copy all team links as a Slack message</button>
          </section>
          <section className="card p-5 space-y-3">
            <h3 className="font-display text-lg text-teal-300">Export / Backup</h3>
            <p className="text-sm text-white/60">Download everything (submissions with photos, questions, teams, scores) as a .json file — or restore one.</p>
            <div className="flex flex-wrap gap-2">
              <button className="btn-teal" onClick={exportJson}><Download size={16} />Download backup</button>
              <button className="btn-ghost" onClick={() => fileRef.current.click()}><Upload size={16} />Restore .json</button>
              <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={importJson} />
            </div>
            <hr className="border-white/10" />
            <button className="btn-danger" onClick={async () => {
              if (!(await uiConfirm('Factory reset the question bank, teams and rounds? (Submissions are kept.)'))) return;
              await saveConfig(defaultConfig()); toast('Reset to defaults');
            }}><RotateCcw size={16} />Reset question bank</button>
            <button className="btn-danger" onClick={async () => (await uiConfirm('Delete ALL submissions? Download a backup first!')) && store.replaceSubmissions([])}><Trash2 size={16} />Delete all submissions</button>
            <button className="btn-danger" onClick={async () => { await removeBots(); toast('🤖 Test bots removed'); }}><Trash2 size={16} />Remove test bots (do this before the real game!)</button>
            <button className="btn-danger" onClick={async () => (await uiConfirm('Remove all demo teammates (keeps real ones)?')) && store.replaceSubmissions(subs.filter((s) => !s.demo))}><Trash2 size={16} />Remove demo teammates only</button>
          </section>
        </div>
      )}

      <Modal open={!!builder} onClose={() => setBuilder(null)} title="🎛️ Build My Game" wide>
        {builder && <div className="space-y-3">
          <p className="text-sm text-white/60">Tick the games you want and use the arrows to set the order. Every question of each game goes in. Hide the ones you don't want in Game Rounds (👁 button). Each game opens with an instruction card.</p>
          {builder.picks.map((p, i) => {
            const sg = SEGMENTS.find((x) => x.key === p.key); if (!sg) return null;
            const avail = builder.avail[p.key] || 0;
            return (
              <div key={p.key} className={`flex items-center gap-3 rounded-xl border p-3 ${p.on && avail ? 'border-neon/50 bg-neon/5' : 'border-white/10 bg-black/20'} ${avail ? '' : 'opacity-50'}`}>
                <div className="flex flex-col gap-1">
                  <button className="btn-ghost p-1" onClick={() => movePick(i, -1)} disabled={i === 0}><ArrowUp size={12} /></button>
                  <button className="btn-ghost p-1" onClick={() => movePick(i, 1)} disabled={i === builder.picks.length - 1}><ArrowDown size={12} /></button>
                </div>
                <label className="flex items-center gap-3 flex-1 cursor-pointer">
                  <input type="checkbox" className="w-5 h-5 accent-yellow-400" checked={p.on} disabled={!avail} onChange={(e) => setPick(i, { on: e.target.checked })} />
                  <span className="text-2xl">{sg.emoji}</span>
                  <span><span className="font-bold">{sg.label}</span><br /><span className="text-xs text-white/50">{avail ? `${avail} question${avail === 1 ? '' : 's'}` : 'Nothing available yet (needs submissions or questions)'}</span></span>
                </label>
              </div>
            );
          })}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={builder.shuffleOrder} onChange={(e) => setBuilder({ ...builder, shuffleOrder: e.target.checked })} /> 🎲 Shuffle the order of the games (Jackbox-style surprise)</label>
          <div className="flex items-center justify-between gap-3 pt-2">
            <p className="text-sm text-white/60">≈ {builder.picks.filter((p) => p.on && (builder.avail[p.key] || 0)).reduce((t, p) => t + builder.avail[p.key], 0)} items</p>
            <button className="btn-gold" onClick={buildGame}>🎛️ Build this game</button>
          </div>
        </div>}
      </Modal>

      <Modal open={!!edit} onClose={() => setEdit(null)} title="Edit question">
        {edit && <>
          <QuestionEditor value={edit.item} onChange={(item) => setEdit({ ...edit, item })} showRound={edit.list === 'custom' || edit.list === 'rounds'} />
          <button className="btn-gold w-full mt-4" onClick={saveItem}>Save</button>
        </>}
      </Modal>

      {preview && <StagePreview config={config} qid={preview} onClose={() => setPreview(null)} />}

      <PhotoAdjuster open={adjust} onClose={() => setAdjust(false)} subs={subs} config={config} saveConfig={saveConfig} />

      <Modal open={!!editSub} onClose={() => setEditSub(null)} title="Edit submission">
        {editSub && <div className="space-y-3">
          <div className="flex items-center gap-4">
            {editSub.photo ? <img src={editSub.photo} className="w-24 h-24 rounded-full object-cover" alt="" /> : <div className="w-24 h-24 rounded-full bg-white/10" />}
            <label className="btn-ghost cursor-pointer">Replace photo<input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const { dataUrl } = await compressImage(f); setEditSub({ ...editSub, photo: dataUrl, photoOriginal: undefined, photoCrop: undefined }); } }} /></label>
            {editSub.photo && <button className="btn-ghost" onClick={() => setEditSub({ ...editSub, photo: '', photoOriginal: undefined, photoCrop: undefined })}>Remove</button>}
          </div>
          {[['fullName', 'Full name'], ['nickname', 'Nickname'], ['team', 'Team / Dept'], ['email', 'Email'], ['heightCm', 'Height (cm)'], ['birthdate', 'Birthdate (YYYY-MM-DD)'], ['weird', 'Weirdest experience'], ['memory', 'Good times memory'], ['fact', 'True fact'], ['lie', 'Lie'], ['coffee', 'Coffee order'], ['firstDay', 'First-day story'], ['guilty', 'Guilty pleasure'], ['dreamTrip', 'Dream trip'], ['emojis', '3 emojis'], ['ownQ', 'Own question'], ['ownA', 'Own answer'], ['ownW1', 'Wrong 1'], ['ownW2', 'Wrong 2'], ['ownW3', 'Wrong 3']].map(([k, l]) => (
            <div key={k}><label className="label">{l}</label><input className="input" value={editSub[k] || ''} onChange={(e) => setEditSub({ ...editSub, [k]: e.target.value })} /></div>
          ))}
          {editSub.memes?.length > 0 && <div><p className="label">Memes (click to remove)</p><div className="flex gap-2">{editSub.memes.map((m, i) => <img key={i} src={m} alt="" className="w-16 h-16 rounded object-cover cursor-pointer hover:opacity-50" onClick={() => setEditSub({ ...editSub, memes: editSub.memes.filter((_, j) => j !== i) })} />)}</div></div>}
          <label className="flex gap-2 text-sm"><input type="checkbox" checked={!!editSub.shareAge} onChange={(e) => setEditSub({ ...editSub, shareAge: e.target.checked })} /> OK to use age in questions</label>
          <button className="btn-gold w-full" onClick={async () => { await store.saveSubmission(editSub); setEditSub(null); }}>Save</button>
        </div>}
      </Modal>
    </div>
  );
}
