import { uiConfirm } from '../lib/dialog.jsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, Maximize, Pause, Play, RotateCcw, Sparkles, Timer, Volume2, VolumeX, ZoomIn, Crown } from 'lucide-react';
import { CategoryBadge, Confetti } from '../components/ui.jsx';
import CaptionBattle, { JoinCard } from '../components/CaptionBattle.jsx';
import { store, LIVE, resetGame, botsAnswer, botsWrite, botsVote, botsShowdown } from '../lib/storage.js';
import { addPoints, addCat, gameWinners, isIndividual, leaderboard } from '../lib/scoring.js';
import ImpostorGame from '../components/ImpostorGame.jsx';
import StoryShowdown from '../components/StoryShowdown.jsx';
import { ROUNDS, instructionFor, normalizeQ, storyResults } from '../lib/generator.js';
import { sfx, setMuted } from '../lib/sound.js';
import { autoSeconds, answerState, WARN_AT } from '../lib/timer.js';

const LETTERS = 'ABCDEFGH';
const OPT_COLORS = ['from-electric/80 to-purple-900', 'from-teal-500/80 to-teal-900', 'from-neon/80 to-amber-700', 'from-pink-500/80 to-rose-900'];

export default function StageView({ config, saveConfig }) {
  const questions = useMemo(() => config.rounds.filter((q) => q.enabled !== false).map(normalizeQ), [config.rounds]);
  const stage = config.stage || { index: 0, revealed: false };
  const index = Math.min(stage.index || 0, Math.max(0, questions.length - 1));
  const q = questions[index];
  const revealed = !!stage.revealed;
  const prev = questions[index - 1];
  // Same section = same seg key (older lineups numbered every item, e.g. lore1, lore2…)
  const secOf = (x) => String(x?.seg || '').replace(/\d+$/, '');
  const isRoundStart = q && (index === 0 || (q.seg ? secOf(prev) !== secOf(q) : prev.round !== q.round || (prev.mode || 'mc') !== (q.mode || 'mc')));
  const how = q ? instructionFor(q) : null;
  const [introLeft, setIntroLeft] = useState(12);

  const [intro, setIntro] = useState(isRoundStart);
  const [level, setLevel] = useState(0); // 0 = most hidden … 3 = clear
  const LEVELS = [{ b: 22, z: 2.8 }, { b: 12, z: 2 }, { b: 5, z: 1.4 }, { b: 0, z: 1 }];
  const obscure = (on = true) => { const L = LEVELS[revealed || !on ? 3 : level]; return { filter: L.b ? `blur(${L.b}px) saturate(1.3)` : 'none', transform: `scale(${L.z})` }; };
  const [duration, setDuration] = useState(config.settings.timer || 30);
  // Baby Match boards get 15 seconds per photo (at least the normal timer) so everyone can match them all
  // Boards with a minimum (the age board: 3 minutes) also get 15s per teammate if that's longer
  const timeFor = (x) => (x?.round === 2 && x?.type === 'match' ? Math.max(duration, 15 * (x.items?.length || 1))
    : x?.minSeconds ? Math.max(duration, x.minSeconds, 15 * (x.items?.length || 1)) : duration);
  const [limit, setLimit] = useState(() => timeFor(q));
  const [left, setLeft] = useState(limit);
  const [running, setRunning] = useState(false);
  const [muted, setMute] = useState(false);
  const [confetti, setConfetti] = useState(0);
  const [showWinners, setShowWinners] = useState(false);
  const [bumped, setBumped] = useState(null);
  const [custom, setCustom] = useState(50);
  const rootRef = useRef();

  const setStage = (patch) => saveConfig({ ...config, stage: { ...stage, index, revealed, ...patch } });

  // reset per-question local state
  useEffect(() => { setLevel(q?.hideImage === true ? 0 : 3); setRunning(false); { const t = timeFor(q); setLimit(t); setLeft(t); } setIntro(isRoundStart); setIntroLeft(12); }, [q?.id]);
  useEffect(() => {
    if (!intro) return;
    if (introLeft <= 0) { setIntro(false); sfx.whoosh(); return; }
    const t = setTimeout(() => setIntroLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [intro, introLeft]);
  useEffect(() => { setMuted(muted); }, [muted]);
  // Phone answers for regular multiple-choice questions
  const [answers, setAnswers] = useState([]);
  const [players, setPlayers] = useState([]);
  useEffect(() => store.subscribeList(LIVE.votes, setAnswers), []);
  useEffect(() => store.subscribeList(LIVE.players, setPlayers), []);
  const qAnswers = answers.filter((a) => a.qid === `mc_${q?.id}`);
  const countFor = (o) => qAnswers.filter((a) => a.captionId === o).length;

  // Timer runs on the clock (not on tick counting) so it keeps time even in a background tab,
  // and its end time is shared with phones through stage.timerEnd.
  const endRef = useRef(0);
  const startTimer = (secs) => {
    if (!secs) return;
    endRef.current = Date.now() + secs * 1000;
    setLimit((l) => Math.max(l, secs)); setLeft(secs); setRunning(true);
    setStage({ timerEnd: endRef.current, timerStep: stepKey });
  };
  const pauseTimer = () => { setRunning(false); if (stage.timerEnd) setStage({ timerEnd: null }); };
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const l = Math.max(0, Math.ceil((endRef.current - Date.now()) / 1000));
      setLeft((prev) => { if (l !== prev && l > 0) sfx.tick(l <= 5); return l; });
      if (l <= 0) { clearInterval(id); setRunning(false); sfx.buzzer(); }
    }, 250);
    return () => clearInterval(id);
  }, [running]);
  // Auto-start the timer whenever something is waiting for answers (a new question, or a new step of a party game)
  const lastQ = useRef(null);
  const stepKey = `${q?.id}|${stage.phase || ''}|${stage.battleQid || ''}|${stage.sd?.roundNo}-${stage.sd?.m}|${stage.imp?.gid || ''}|${revealed}`;
  useEffect(() => {
    if (!q || !stage.started) return;
    const fresh = lastQ.current !== q.id; lastQ.current = q.id;
    // Only stop locally here: another screen showing the stage may own the shared timer
    if (intro || (fresh && isRoundStart)) { setRunning(false); return; } // wait for the how-to-play card
    const secs = autoSeconds(q, stage, timeFor(q));
    if (!secs) { setRunning(false); return; }
    setLimit(secs);
    if (stage.timerEnd && stage.timerStep === stepKey) {
      // This step's timer was already started (by this screen before a reload, or by another stage screen): follow it
      endRef.current = stage.timerEnd;
      const l = Math.max(0, Math.ceil((stage.timerEnd - Date.now()) / 1000));
      setLeft(l); setRunning(l > 0);
      return;
    }
    startTimer(secs);
  }, [stepKey, intro, stage.started]);
  const [captions, setCaptions] = useState([]);
  useEffect(() => store.subscribeList(LIVE.captions, setCaptions), []);
  // Test bots answer by themselves a few seconds into each step (only when bots are in the lobby)
  const botsDone = useRef('');
  useEffect(() => {
    if (!q || config.preview || !stage.started || intro || revealed || !players.some((p) => p.bot) || botsDone.current === stepKey) return undefined;
    if (!autoSeconds(q, stage, 1)) return undefined;
    const key = stepKey;
    const t = setTimeout(() => {
      botsDone.current = key;
      const ph = stage.phase;
      if (q.mode === 'showdown') return botsShowdown(q, stage.sd, ph, players);
      if (['caption', 'oneword'].includes(q.mode)) {
        const mine = captions.filter((c) => c.qid === q.id);
        return ph === 'write' ? botsWrite(q.id, q.mode, players, mine) : ph === 'vote' ? botsVote(q.id, players, mine, false) : null;
      }
      if (q.mode === 'impostor') {
        const imp = stage.imp; const clues = captions.filter((c) => c.qid === imp?.gid);
        return ph === 'clue' ? botsWrite(imp.gid, 'impostor', players, clues, imp) : ph === 'vote' ? botsVote(imp.gid, players, clues, true) : null;
      }
      return botsAnswer(q, players);
    }, 2500 + Math.random() * 2500);
    return () => clearTimeout(t);
  }, [stepKey, intro, stage.started, players.length, captions.length]);
  // Who still hasn't answered (shown when time is almost up)
  const ans = answerState(q, stage, answers, captions);
  const waiting = ans ? ans.expected(players).filter((p) => !ans.done.has(p.id)) : [];

  const reveal = () => {
    setRunning(false); setLevel(3); sfx.chime(); setConfetti(Date.now());
    const awarded = stage.awarded || {};
    const key = `mc_${q.id}`;
    if (!awarded[key] && qAnswers.length && q.options?.length && !['caption', 'oneword', 'impostor'].includes(q.mode)) {
      // Every player with the correct answer scores (team mode: their team scores once)
      const pts = q.points || 100;
      const sameName = (a, b) => a?.trim().toLowerCase() === b?.trim().toLowerCase();
      const got = q.mode === 'storyvote'
        ? Object.fromEntries(storyResults(q, qAnswers).winners.flatMap((i) => players.filter((p) => sameName(p.name, q.items[i].answer)).map((p) => [p.id, pts])))
        : q.type === 'match'
        ? Object.fromEntries(qAnswers.map((a) => [a.playerId, q.items.filter((it, i) => a.picks?.[i] === it.answer).length * pts]))
        : Object.fromEntries(qAnswers.filter((a) => a.captionId === q.answer).map((a) => [a.playerId, pts]));
      saveConfig({ ...addPoints(config, players, got, { perTeamOnce: true, q }), stage: { ...stage, index, revealed: true, timerEnd: null, awarded: { ...awarded, [key]: true } } });
    } else setStage({ revealed: true, timerEnd: null });
  };
  const go = (d) => { const i = Math.max(0, Math.min(questions.length - 1, index + d)); sfx.whoosh(); setRunning(false); setStage({ index: i, revealed: false, phase: 'idle', timerEnd: null }); };
  const award = (id, pts) => {
    sfx.point(); setBumped(id + Date.now());
    if (isIndividual(config)) saveConfig(addCat({ ...config, scores: { ...(config.scores || {}), [id]: (config.scores?.[id] || 0) + pts } }, q, { [id]: pts }));
    else saveConfig(addCat({ ...config, teams: config.teams.map((t) => (t.id === id ? { ...t, score: t.score + pts } : t)) }, q, { [id]: pts }));
  };
  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : rootRef.current?.requestFullscreen());

  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === ' ') { e.preventDefault(); intro ? setIntro(false) : running ? pauseTimer() : startTimer(left > 0 ? left : limit); }
      if (e.key.toLowerCase() === 'r') reveal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const ranked = leaderboard(config, players);
  const indiv = isIndividual(config);
  const medals = ['🥇', '🥈', '🥉'];

  // LOBBY: the game only starts once players have joined
  if (q && !stage.started) {
    const startGame = () => {
      sfx.chime();
      saveConfig({ ...config, settings: { ...config.settings, submissionsOpen: false }, stage: { ...stage, started: true, index: 0, revealed: false, phase: 'idle' } });
    };
    return (
      <div className="bg-stage min-h-[calc(100vh-64px)] p-6 flex flex-col items-center gap-6">
        <h1 className="font-display text-5xl md:text-7xl neon-title text-center mt-4">{config.sessionName || 'Trivia Night'}</h1>
        <p className="text-xl text-white/70">Scan the code or open the link to join on your phone 📱</p>
        <JoinCard />
        <div className="card p-6 w-full max-w-4xl">
          <p className="font-display text-2xl text-center mb-4"><span className="text-neon">{players.length}</span> player{players.length === 1 ? '' : 's'} in the lobby</p>
          {players.length === 0
            ? <p className="text-center text-white/50 animate-pulse">Waiting for players to join…</p>
            : <div className="flex flex-wrap justify-center gap-2">{players.map((p) => <span key={p.id} className="rounded-full bg-electric/30 border border-electric/50 px-4 py-2 text-lg animate-pop">{p.bot ? '🤖' : '🙋'} {p.name}</span>)}</div>}
        </div>
        <div className="flex flex-col items-center gap-2">
          <button className="btn-gold text-2xl px-10 py-5" disabled={players.length === 0} onClick={startGame}>▶ Start the game</button>
          <p className="text-sm text-white/50">{players.length === 0 ? 'At least 1 player must join before you can start.' : 'Starting locks submissions and shows question 1 on every phone.'}</p>
        </div>
      </div>
    );
  }

  // FINAL RESULTS: podium after the last item
  if (q && stage.finished) {
    const podium = ranked.slice(0, 3);
    const heights = ['h-56', 'h-40', 'h-32'];
    const order = [1, 0, 2].filter((i) => podium[i]);
    return (
      <div className="bg-stage min-h-[calc(100vh-64px)] p-6 flex flex-col items-center gap-6">
        <Confetti fire={confetti} />
        <h1 className="font-display text-5xl md:text-7xl neon-title text-center mt-4">🏁 That’s a wrap!</h1>
        <p className="text-xl text-white/70">{config.sessionName || 'Trivia Night'} · Final results</p>
        <div className="flex items-end justify-center gap-4 w-full max-w-3xl mt-6">
          {order.map((i) => (
            <div key={podium[i].id} className="flex-1 flex flex-col items-center animate-pop" style={{ animationDelay: `${(2 - i) * 0.4}s` }}>
              <span className="text-5xl mb-1">{['🥇', '🥈', '🥉'][i]}</span>
              <p className="font-display text-xl md:text-2xl text-center">{podium[i].emoji} {podium[i].name}</p>
              <p className="font-display text-3xl text-neon mb-2">{podium[i].score}</p>
              <div className={`w-full ${heights[i]} rounded-t-2xl ${i === 0 ? 'bg-gradient-to-t from-amber-600 to-neon animate-glow' : 'bg-gradient-to-t from-purple-900 to-electric'} grid place-items-center font-display text-5xl`}>{i + 1}</div>
            </div>
          ))}
        </div>
        {ranked.length > 3 && (
          <div className="card p-4 w-full max-w-3xl grid sm:grid-cols-2 gap-2">
            {ranked.slice(3).map((r, i) => <div key={r.id} className="flex justify-between rounded-xl bg-black/30 px-4 py-2"><span>#{i + 4} {r.emoji} {r.name}</span><span className="font-display text-neon">{r.score}</span></div>)}
          </div>
        )}
        <GameWinners config={config} players={players} />
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => setStage({ finished: false })}>← Back to last question</button>
          {!config.preview && <button className="btn-gold" onClick={async () => { if (await uiConfirm('Play again? Scores go to 0 and everyone returns to the lobby.')) await resetGame(config, saveConfig); }}>🔄 Play again</button>}
        </div>
      </div>
    );
  }

  if (!q) return <div className="p-10 text-center text-white/60">No questions yet — open the Host Forge and click <b className="text-neon">Auto-Generate Rounds</b>.</div>;
  const pct = (left / limit) * 100;
  const fmt = (n) => (n >= 60 ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` : n);
  const isLast = index === questions.length - 1;

  return (
    <div ref={rootRef} className="bg-stage min-h-[calc(100vh-64px)] flex flex-col lg:flex-row gap-4 p-4">
      <Confetti fire={confetti} />
      {showWinners && (
        <div className="fixed inset-0 z-50 bg-black/90 overflow-auto p-6 flex flex-col items-center gap-4" onClick={() => setShowWinners(false)}>
          <GameWinners config={config} players={players} />
          <button className="btn-ghost">Close</button>
        </div>
      )}

      {/* MAIN STAGE */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <span className="font-display text-neon text-lg">ROUND {q.round}</span>
            <span className="text-white/70 hidden sm:inline">{q.seg ? how.title : ROUNDS[q.round]}</span>
          </div>
          <div className="flex items-center gap-3">
            <CategoryBadge category={q.category} big />
            <span className="text-white/60 font-bold">{index + 1} / {questions.length}</span>
          </div>
        </div>
        <div className="h-2 bg-white/10 rounded-full mb-4 overflow-hidden"><div className="h-full bg-gradient-to-r from-electric via-neon to-teal-300 transition-all" style={{ width: `${((index + 1) / questions.length) * 100}%` }} /></div>

        {intro ? (
          <div className="flex-1 card grid place-items-center text-center p-10 animate-pop cursor-pointer" onClick={() => { setIntro(false); sfx.whoosh(); }}>
            <div className="max-w-3xl">
              <div className="text-7xl mb-2 animate-bump">{how.emoji}</div>
              <p className="font-display text-xl text-teal-300 mb-2">{q.seg ? 'NEXT UP' : `ROUND ${q.round}`}</p>
              <h1 className="font-display text-5xl md:text-7xl neon-title leading-tight">{q.seg ? how.title : ROUNDS[q.round]}</h1>
              <div className="mt-8 grid gap-3 text-left">
                {how.steps.map((st, i) => (
                  <div key={i} className="flex items-center gap-4 rounded-2xl bg-black/30 border border-white/10 px-5 py-3 text-xl md:text-2xl animate-pop" style={{ animationDelay: `${0.2 + i * 0.25}s` }}>
                    <span className="font-display text-neon">{i + 1}</span>{st}
                  </div>
                ))}
              </div>
              <p className="mt-5 text-neon font-bold">🏆 {how.scoring}</p>
              <p className="mt-6 text-white/50">Starting in <span className="font-display text-2xl text-white">{introLeft}</span>… (click or press Space to skip)</p>
            </div>
          </div>
        ) : (
          <div key={q.id} className="flex-1 card p-6 md:p-10 flex flex-col animate-pop">
            <div className="flex items-start gap-6">
              <h1 className="flex-1 font-display text-2xl md:text-4xl leading-snug whitespace-pre-line">{q.prompt}</h1>
              <div className="relative w-24 h-24 shrink-0">
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                  <circle cx="50" cy="50" r="44" stroke="#ffffff22" strokeWidth="10" fill="none" />
                  <circle cx="50" cy="50" r="44" stroke={left <= 5 ? '#f43f5e' : '#facc15'} strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={276.5} strokeDashoffset={276.5 * (1 - pct / 100)} className="transition-all duration-1000 ease-linear" />
                </svg>
                <span className={`absolute inset-0 grid place-items-center font-display ${left >= 60 ? 'text-2xl' : 'text-3xl'} ${left <= 5 ? 'text-rose-400' : ''}`}>{fmt(left)}</span>
              </div>
            </div>
            {stage.timerEnd && !revealed && left <= WARN_AT && ans && (
              <div className={`mt-3 rounded-2xl border-2 p-3 ${left === 0 ? 'border-rose-500 bg-rose-500/20' : 'border-amber-400 bg-amber-400/15'}`}>
                <p className="font-display text-xl">{left === 0 ? '⏰ TIME’S UP!' : `⏰ ${left} seconds left! Lock in your answers!`}</p>
                {waiting.length > 0
                  ? <p className="text-white/80 mt-1">Still waiting on {waiting.length}: {waiting.slice(0, 12).map((p) => `${p.bot ? '🤖 ' : ''}${p.name}`).join(', ')}{waiting.length > 12 ? '…' : ''}</p>
                  : <p className="text-teal-300 mt-1">✔ Everyone is in!</p>}
              </div>
            )}

            {q.photo && (
              <div className="my-6 flex justify-center">
                <div className="w-64 h-64 md:w-80 md:h-80 rounded-full overflow-hidden border-8 border-neon shadow-2xl shadow-neon/30">
                  <img src={q.photo} alt="mystery" className="w-full h-full object-cover transition-all duration-[1500ms] ease-out"
                    style={obscure()} />
                </div>
              </div>
            )}

            {q.options?.length > 0 && !['caption', 'oneword', 'impostor'].includes(q.mode) && players.length > 0 && (
              <p className="mt-3 text-teal-300 font-bold">📱 {qAnswers.length} / {players.length} answered on phones{revealed ? ' · points added! 🎉' : ''}</p>
            )}
            {(q.image || (revealed && q.revealImage)) && (
              <div className="my-5 flex justify-center gap-4 flex-wrap">
                {q.image && (
                  <div className="overflow-hidden rounded-2xl border-4 border-electric shadow-2xl shadow-electric/30 animate-pop">
                    <img src={q.image} alt="meme" className="max-h-72 md:max-h-96 block transition-all duration-[1500ms] ease-out" style={obscure()} />
                  </div>
                )}
                {revealed && q.revealImage && <img src={q.revealImage} alt="reveal" className="max-h-72 md:max-h-96 rounded-2xl border-4 border-neon shadow-2xl shadow-neon/40 animate-pop" />}
              </div>
            )}

            {q.type === 'match' ? (
              <div className={`mt-6 grid gap-4 ${q.items.length > 6 ? 'grid-cols-3 md:grid-cols-5' : 'grid-cols-2 md:grid-cols-3'}`}>
                {q.items.map((it, i) => {
                  const right = qAnswers.filter((a) => a.picks?.[i] === it.answer).length;
                  return (
                    <div key={i} className="flex flex-col items-center gap-2 animate-pop" style={{ animationDelay: `${i * 0.1}s` }}>
                      {it.photo ? (
                        <div className={`relative rounded-full overflow-hidden border-4 border-neon shadow-xl shadow-neon/20 ${q.items.length > 6 ? 'w-28 h-28 md:w-36 md:h-36' : 'w-36 h-36 md:w-44 md:h-44'}`}>
                          <img src={it.photo} alt={`baby ${i + 1}`} className="w-full h-full object-cover" />
                          <span className="absolute top-1 left-1/2 -translate-x-1/2 font-display text-2xl bg-black/60 rounded-full w-10 h-10 grid place-items-center">{String.fromCharCode(65 + i)}</span>
                        </div>
                      ) : (
                        <div className="w-full min-h-28 rounded-2xl bg-gradient-to-br from-electric/50 to-purple-900 border-2 border-electric/60 grid place-items-center p-3 relative">
                          <span className="absolute top-2 left-3 font-display text-neon">{String.fromCharCode(65 + i)}</span>
                          <span className={`font-display text-center ${/\p{Extended_Pictographic}/u.test(it.label) && it.label.length <= 12 ? 'text-5xl' : 'text-2xl'}`}>{it.label}</span>
                        </div>
                      )}
                      {revealed
                        ? <p className="font-display text-xl text-neon animate-pop">{it.answer}{qAnswers.length > 0 && <span className="text-sm text-white/60 font-body"> · 📱 {right}/{qAnswers.length}</span>}</p>
                        : <p className="font-display text-xl text-white/40">???</p>}
                    </div>
                  );
                })}
              </div>
            ) : q.mode === 'showdown' ? (
              <StoryShowdown q={q} config={config} saveConfig={saveConfig} onCelebrate={() => setConfetti(Date.now())} />
            ) : q.mode === 'impostor' ? (
              <ImpostorGame q={q} config={config} saveConfig={saveConfig} onCelebrate={() => setConfetti(Date.now())} />
            ) : ['caption', 'oneword'].includes(q.mode) ? (
              <CaptionBattle q={q} config={config} saveConfig={saveConfig} onCelebrate={() => setConfetti(Date.now())} />
            ) : q.mode === 'storyvote' ? (() => {
              const { counts, winners } = storyResults(q, qAnswers);
              return (
                <div className={`grid gap-3 mt-4 ${q.items.length > 4 ? 'md:grid-cols-2' : ''}`}>
                  {q.items.map((it, i) => {
                    const won = revealed && winners.includes(i);
                    return (
                      <div key={i} className={`rounded-2xl p-4 flex items-start gap-3 bg-black/30 border-2 transition-all duration-500 ${won ? 'border-neon scale-[1.02] shadow-2xl shadow-neon/40 ring-4 ring-neon/50' : revealed ? 'border-transparent opacity-50' : 'border-white/10'}`}>
                        <span className="font-display text-xl w-9 h-9 shrink-0 grid place-items-center rounded-lg bg-electric/60">{String.fromCharCode(65 + i)}</span>
                        <div className="flex-1">
                          <p className={`${q.items.length > 6 ? 'text-base' : 'text-lg md:text-xl'} whitespace-pre-line`}>“{it.label}”</p>
                          {revealed && <p className="mt-1 font-display text-neon">{won ? '🏆 ' : ''}{it.answer}</p>}
                        </div>
                        {revealed && <span className="rounded-full bg-black/40 px-3 py-1 text-sm font-bold shrink-0">🗳️ {counts[i]}</span>}
                      </div>
                    );
                  })}
                </div>
              );
            })() : q.options?.length > 0 ? (
              <div className={`grid gap-3 mt-auto pt-6 ${q.options.length === 3 ? 'md:grid-cols-1' : 'md:grid-cols-2'}`}>
                {q.options.map((o, i) => {
                  const correct = o === q.answer;
                  return (
                    <div key={i} className={`rounded-2xl p-4 md:p-5 flex items-center gap-4 bg-gradient-to-r ${OPT_COLORS[i % 4]} border-2 transition-all duration-500
                      ${revealed ? (correct ? 'border-neon scale-[1.03] shadow-2xl shadow-neon/40 ring-4 ring-neon/50' : 'opacity-30 border-transparent') : 'border-white/10'}`}>
                      <span className="font-display text-2xl w-10 h-10 grid place-items-center rounded-lg bg-black/30">{LETTERS[i]}</span>
                      <span className="text-lg md:text-2xl font-semibold">{o}</span>
                      {revealed && qAnswers.length > 0 && <span className="ml-auto rounded-full bg-black/40 px-3 py-1 text-sm font-bold">📱 {countFor(o)}</span>}
                      {revealed && correct && <Sparkles className={qAnswers.length ? 'text-neon' : 'ml-auto text-neon'} />}
                    </div>
                  );
                })}
              </div>
            ) : revealed && (
              <div className="mt-auto pt-6 text-center"><p className="font-display text-4xl md:text-6xl text-neon animate-pop">{q.answer}</p></div>
            )}

            {revealed && (q.note || q.category === 'award') && (
              <div className="mt-5 rounded-2xl bg-teal-500/15 border border-teal-300/40 p-4 animate-pop">
                {q.category === 'award' && <p className="font-display text-2xl text-neon mb-1">🎖️ Award goes to: {q.answer}!</p>}
                {q.note && <p className="text-lg whitespace-pre-line"><span className="font-bold text-teal-300">{['lore', 'baby', 'meme', 'height', 'birthday', 'award', 'custom'].includes(q.category) ? '✨ ' : '💡 Did you know? '}</span>{q.note}</p>}
              </div>
            )}

          </div>
        )}

        {/* HOST CONTROLS */}
        <div className="mt-4 card p-3 flex flex-wrap items-center gap-2">
          <button className="btn-ghost" onClick={() => go(-1)} disabled={index === 0}><ChevronLeft size={18} /></button>
          <button className={running ? 'btn-ghost' : 'btn-teal'} onClick={() => { sfx.unlock(); setIntro(false); running ? pauseTimer() : startTimer(left > 0 ? left : limit); }}>{running ? <Pause size={16} /> : <Play size={16} />}{running ? 'Pause' : 'Start timer'}</button>
          <button className="btn-ghost" title="Restart the timer" onClick={() => startTimer(limit)}><RotateCcw size={16} /></button>
          <div className="flex gap-1">{[15, 30, 45, 60, 120, 180].map((s) => <button key={s} className={`btn px-2 py-1 text-sm ${limit === s ? 'bg-neon text-black' : 'bg-white/5'}`} onClick={() => { sfx.unlock(); setDuration(s); setLimit(s); startTimer(s); }}><Timer size={12} />{s >= 60 ? `${s / 60}m` : `${s}s`}</button>)}</div>
          {(q.photo || q.image) && q.type !== 'match' && !revealed && (
            <>
              <button className="btn-ghost" onClick={() => { setLevel((l) => Math.min(3, l + 1)); sfx.whoosh(); }} disabled={level === 3}><ZoomIn size={16} />Clearer ({level}/3)</button>
              <button className="btn-ghost p-2" title="Hide again" onClick={() => setLevel(0)}><RotateCcw size={14} /></button>
            </>
          )}
          <button className="btn-gold" onClick={reveal} disabled={revealed}><Eye size={16} />Reveal!</button>
          <button className="btn-ghost" onClick={() => setShowWinners(true)}>🏅 Winners per game</button>
          {isLast
            ? <button className="btn-gold" onClick={() => { sfx.chime(); setConfetti(Date.now()); setStage({ finished: true }); }}>🏆 Final results</button>
            : <button className="btn-primary" onClick={() => go(1)}>Next <ChevronRight size={18} /></button>}
          <div className="ml-auto flex gap-1">
            <button className="btn-ghost p-2" onClick={() => setMute(!muted)}>{muted ? <VolumeX size={16} /> : <Volume2 size={16} />}</button>
            <button className="btn-ghost p-2" onClick={fullscreen}><Maximize size={16} /></button>
            {!config.preview && <button className="btn-ghost px-3 py-2 text-xs" title="Restart the game from question 1" onClick={async () => { if ((await uiConfirm('Restart the game? Scores go to 0, back to question 1, phone answers cleared. Players stay joined.'))) await resetGame(config, saveConfig); }}><RotateCcw size={14} /> Restart</button>}
          </div>
          <p className="w-full text-[11px] text-white/30">Keys: ← → navigate · Space start/pause timer · R reveal</p>
        </div>
      </div>

      {/* SCOREBOARD */}
      <aside className="lg:w-80 card p-4 flex flex-col gap-3">
        <h2 className="font-display text-xl text-center neon-title flex items-center justify-center gap-2"><Crown size={20} className="text-neon" />{indiv ? 'Leaderboard' : 'Scoreboard'}</h2>
        {indiv && ranked.length === 0 && <p className="text-center text-sm text-white/50">Players appear here as they join on their phones 📱</p>}
        <div className="flex flex-col gap-2 overflow-y-auto max-h-[70vh] pr-1">
        {ranked.map((t, r) => {
          return (
            <div key={t.id} className={`rounded-2xl p-3 border transition-all ${r === 0 && t.score > 0 ? 'border-neon bg-neon/10 animate-glow' : 'border-white/10 bg-black/30'}`}>
              <div className="flex items-center gap-2">
                <span className="text-xl w-7">{medals[r] || `#${r + 1}`}</span>
                <span className="text-2xl">{t.emoji}</span>
                <span className="font-bold flex-1 truncate">{t.name}</span>
                <span key={bumped?.startsWith(t.id) ? bumped : 'n'} className="font-display text-2xl text-neon animate-bump">{t.score}</span>
              </div>
              <div className="flex gap-1 mt-2">
                <button className="btn-ghost flex-1 py-1 text-xs" onClick={() => award(t.id, 100)}>+100</button>
                <button className="btn-ghost flex-1 py-1 text-xs" onClick={() => award(t.id, 200)}>+200</button>
                <button className="btn-ghost flex-1 py-1 text-xs" onClick={() => award(t.id, q.points || 100)}>+Q</button>
                <button className="btn-ghost flex-1 py-1 text-xs" onClick={() => award(t.id, custom)}>+{custom}</button>
                <button className="btn-ghost py-1 px-2 text-xs" onClick={() => award(t.id, -100)}>−</button>
              </div>
            </div>
          );
        })}
        </div>
        <div className="flex items-center gap-2 text-xs text-white/50 mt-auto">Custom bonus <input type="number" className="input py-1" value={custom} onChange={(e) => setCustom(Number(e.target.value))} /></div>
      </aside>
    </div>
  );
}

/** Per-game winners (awards are given per game): top 3 for each game that has points. */
export function GameWinners({ config, players, only }) {
  const games = gameWinners(config, players).filter((g) => !only || g.key === only);
  if (!games.length) return <p className="text-white/50 text-center">No game points yet. Winners show up here once a game awards points.</p>;
  return (
    <div className="w-full max-w-5xl">
      <h2 className="font-display text-3xl text-center text-neon mb-3">🏅 Winners per game</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {games.map((g) => {
          const top = g.rows[0].score;
          return (
            <div key={g.key} className="card p-4 animate-pop">
              <p className="font-display text-lg mb-2">{g.emoji} {g.label}</p>
              {g.rows.slice(0, 3).map((r, i) => (
                <div key={r.id} className={`flex justify-between rounded-xl px-3 py-1.5 mb-1 ${r.score === top ? 'bg-neon/20 border border-neon/60' : 'bg-black/30'}`}>
                  <span>{['🥇', '🥈', '🥉'][g.rows.findIndex((x) => x.score === r.score)] || '🏅'} {r.emoji} {r.name}</span><span className="font-display text-neon">{r.score}</span>
                </div>
              ))}
              {g.rows.filter((r) => r.score === top).length > 1 && <p className="text-xs text-amber-300 mt-1">Tie for first place!</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
