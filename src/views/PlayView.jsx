import { uiConfirm } from '../lib/dialog.jsx';
import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, PenLine, Send, Smartphone, Vote } from 'lucide-react';
import { store, uid, LIVE, currentQuestion, isShared, GAME_ID } from '../lib/storage.js';
import { ShowdownPhone } from '../components/StoryShowdown.jsx';
import { answerState, secondsLeft, fmtTime, WARN_AT } from '../lib/timer.js';
import { isIndividual } from '../lib/scoring.js';

const ME_KEY = `trivia-player:${GAME_ID}`;
const loadMe = () => { try { return JSON.parse(localStorage.getItem(ME_KEY)); } catch { return null; } };

export default function PlayView({ config }) {
  const presetTeam = new URLSearchParams(location.hash.split('?')[1] || '').get('team');
  const [me, setMe] = useState(loadMe);
  const [name, setName] = useState(me?.name || '');
  const [teamId, setTeamId] = useState(me?.teamId || presetTeam || '');
  const [captions, setCaptions] = useState([]);
  const [votes, setVotes] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [lobby, setLobby] = useState([]);
  useEffect(() => store.subscribeList(LIVE.players, setLobby), []);
  const clean = name.trim().slice(0, 24);
  const nameTaken = !!clean && (/^bot\b/i.test(clean) || lobby.some((p) => p.id !== me?.id && p.name.trim().toLowerCase() === clean.toLowerCase()));

  useEffect(() => store.subscribeList(LIVE.captions, setCaptions), []);
  useEffect(() => store.subscribeList(LIVE.votes, setVotes), []);

  const q = currentQuestion(config);
  const phase = config.stage?.phase || 'idle';
  const isBattle = ['caption', 'oneword'].includes(q?.mode) && config.stage?.battleQid === q?.id;
  const oneWord = q?.mode === 'oneword';
  const imp = q?.mode === 'impostor' && config.stage?.battleQid === q?.id ? config.stage?.imp : null;
  const inImp = imp && imp.players?.includes(me?.id);
  const impClue = captions.find((c) => c.qid === imp?.gid && c.playerId === me?.id);
  const impVote = votes.find((v) => v.qid === imp?.gid && v.playerId === me?.id);
  const impClues = captions.filter((c) => c.qid === imp?.gid).sort((a, b) => a.order - b.order);
  const myCaption = captions.find((c) => c.qid === q?.id && c.playerId === me?.id);
  // Captions must be unique per meme: ignore case, spaces and punctuation when comparing
  const norm = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');
  const dupCaption = !!text.trim() && captions.some((c) => c.qid === q?.id && c.playerId !== me?.id && norm(c.text) === norm(text));
  const myVote = votes.find((v) => v.qid === q?.id && v.playerId === me?.id);
  const ballot = useMemo(() => captions.filter((c) => c.qid === q?.id).sort((a, b) => a.order - b.order), [captions, q?.id]);
  const team = config.teams.find((t) => t.id === me?.teamId);

  useEffect(() => { setText((imp ? impClue?.text : myCaption?.text) || ''); }, [q?.id, myCaption?.id, imp?.gid, impClue?.id]);

  // Countdown from the big screen, and a nudge when time is almost up and I haven't answered
  const [now, setNow] = useState(Date.now());
  const tEnd = config.stage?.timerEnd;
  useEffect(() => { if (!tEnd) return undefined; setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(id); }, [tEnd]);
  const tLeft = config.stage?.started && !config.stage?.revealed ? secondsLeft(tEnd, now) : null;
  const ansSt = answerState(q, config.stage, votes, captions);
  const iExpected = !!(ansSt && me && ansSt.expected([me]).length);
  const iAnswered = !!(ansSt && me && ansSt.done.has(me.id));

  const join = async () => {
    const indiv = isIndividual(config);
    if (!name.trim() || nameTaken || (!indiv && !teamId)) return;
    const p = { id: me?.id || uid(), name: name.trim().slice(0, 24), teamId: indiv ? null : teamId, joinedAt: Date.now() };
    localStorage.setItem(ME_KEY, JSON.stringify(p));
    setMe(p);
    await store.put(LIVE.players, p);
  };

  if (!me) return (
    <div className="max-w-sm mx-auto p-6 space-y-4 animate-pop">
      <div className="text-center"><Smartphone className="mx-auto text-neon mb-2" size={44} /><h2 className="font-display text-3xl neon-title">Join the Game</h2>
        <p className="text-white/60 text-sm">{isIndividual(config) ? 'Enter your name. Every point you earn is yours!' : 'Pick your name and team.'} You’ll answer and vote from here.</p></div>
      {!isShared && <p className="text-xs text-neon bg-neon/10 rounded-xl p-3">Demo mode: phone play only works between tabs on this device until the host connects Supabase.</p>}
      <div><label className="label">Your name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Migs" />
        {nameTaken && <p className="text-rose-300 text-sm mt-1">That name is already taken. Try adding your last initial.</p>}</div>
      {!isIndividual(config) && <div><label className="label">Your team</label>
        <div className="grid grid-cols-2 gap-2">{config.teams.map((t) => (
          <button key={t.id} onClick={() => setTeamId(t.id)} className={`btn py-3 ${teamId === t.id ? 'bg-electric text-white ring-2 ring-neon' : 'bg-white/5'}`}>{t.emoji} {t.name}</button>
        ))}</div></div>}
      <button className="btn-gold w-full py-3 text-lg" onClick={join} disabled={!name.trim() || nameTaken || (!isIndividual(config) && !teamId)}>Let’s go! 🚀</button>
    </div>
  );

  return (
    <div className="max-w-md mx-auto p-5 space-y-4">
      <div className="card p-3 flex items-center justify-between text-sm">
        <span>👋 <b>{me.name}</b>{!isIndividual(config) && team ? ` · ${team.emoji} ${team.name}` : ''}</span>
        {isIndividual(config) && <span className="font-display text-neon">⭐ {config.scores?.[me.id] || 0}</span>}
        <button className="text-white/40 text-xs" onClick={async () => { if (await uiConfirm({ title: 'Leave the game?', message: 'You’ll need to join again, and your points stay with your old name.', okText: 'Leave', danger: true })) { localStorage.removeItem(ME_KEY); setMe(null); } }}>switch</button>
      </div>

      {tLeft != null && iExpected && !config.stage?.finished && (
        tLeft === 0 ? (
          <div className="rounded-2xl border-2 border-rose-500 bg-rose-500/20 p-3 text-center font-display text-xl">⏰ Time’s up!</div>
        ) : tLeft <= WARN_AT && !iAnswered ? (
          <div className="rounded-2xl border-2 border-amber-400 bg-amber-400/20 p-3 text-center animate-pulse">
            <p className="font-display text-xl">⏰ Hurry! {tLeft}s left</p>
            <p className="text-sm">You haven’t answered yet. Lock it in before time runs out!</p>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm">
            <span className={`font-display ${tLeft <= WARN_AT ? 'text-amber-300' : 'text-neon'}`}>⏱ {fmtTime(tLeft)}</span>
            <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden"><div className={`h-full ${tLeft <= WARN_AT ? 'bg-amber-400' : 'bg-neon'} transition-all duration-500`} style={{ width: `${Math.min(100, (tLeft / Math.max(tLeft, 60)) * 100)}%` }} /></div>
            {iAnswered && <span className="text-teal-300">✔ in</span>}
          </div>
        )
      )}
      {config.stage?.finished ? (() => {
        const rows = isIndividual(config)
          ? Object.entries(config.scores || {}).sort((x, y) => y[1] - x[1])
          : config.teams.map((t) => [t.id, t.score]).sort((x, y) => y[1] - x[1]);
        const myKey = isIndividual(config) ? me.id : me.teamId;
        const rank = rows.findIndex(([id]) => id === myKey) + 1;
        const pts = rows.find(([id]) => id === myKey)?.[1] || 0;
        return (
          <div className="card p-8 text-center animate-pop">
            <div className="text-7xl mb-2">{['🥇', '🥈', '🥉'][rank - 1] || '🎉'}</div>
            <h3 className="font-display text-3xl neon-title">Game over!</h3>
            <p className="text-white/70 mt-2">{rank ? `You finished #${rank} with ${pts} points.` : 'Thanks for playing!'}</p>
            <p className="text-white/50 text-sm mt-1">Check the big screen for the podium 🏆</p>
          </div>
        );
      })() : q?.mode === 'showdown' && config.stage?.battleQid === q.id && config.stage?.sd && phase !== 'idle' ? (
        <ShowdownPhone q={q} config={config} me={me} votes={votes} />
      ) : imp && phase !== 'idle' ? (
        !inImp ? (
          <div className="card p-8 text-center"><div className="text-5xl mb-2">🍿</div><p className="font-display text-xl text-neon">You joined after the words were dealt</p><p className="text-white/60">Watch this round — you’re in the next one!</p></div>
        ) : phase === 'clue' ? (
          <div className="card p-5 space-y-3 animate-pop">
            {imp.impostorId === me.id ? (
              <div className="rounded-2xl bg-rose-600/30 border-2 border-rose-500 p-5 text-center">
                <p className="font-display text-3xl text-rose-300">😈 YOU ARE THE IMPOSTOR</p>
                <p className="mt-2">You don’t know the word. Hint: <b className="text-neon">{imp.hint}</b></p>
                <p className="text-xs text-white/60 mt-1">Write a clue that blends in. Don’t get caught!</p>
              </div>
            ) : (
              <div className="rounded-2xl bg-teal-500/20 border-2 border-teal-300 p-5 text-center">
                <p className="text-sm text-white/70">Your secret word is</p>
                <p className="font-display text-4xl text-neon">{imp.word}</p>
                <p className="text-xs text-white/60 mt-1">🤫 Don’t show anyone! Give ONE clue that proves you know it.</p>
              </div>
            )}
            <input className="input text-lg" maxLength={30} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.nextElementSibling?.click(); }} placeholder="Your one clue…" />
            <button className="btn-gold w-full py-3" disabled={!text.trim() || busy} onClick={async () => {
              setBusy(true);
              await store.put(LIVE.captions, { id: impClue?.id || uid(), qid: imp.gid, playerId: me.id, playerName: me.name, teamId: me.teamId, text: text.trim(), order: impClue?.order ?? Math.random() });
              setBusy(false);
            }}><Send size={18} />{impClue ? 'Update clue' : 'Submit clue'}</button>
            {impClue && <p className="text-teal-300 text-sm text-center">✔ Clue in! Wait for the vote.</p>}
          </div>
        ) : phase === 'debate' ? (
          <div className="card p-5 space-y-3 animate-pop">
            <p className="font-display text-neon">🗣️ DEBATE TIME!</p>
            <p className="text-white/70 text-sm">Talk it out: who sounds like they don’t know the word? Voting opens soon.</p>
            {imp.impostorId === me.id && <p className="text-rose-300 text-sm">😈 You’re the impostor. Blend in and defend yourself!</p>}
            {impClues.map((c) => <div key={c.id} className="rounded-xl p-3 bg-black/30 border border-white/10"><b>{c.playerName}</b>: “{c.text}”</div>)}
          </div>
        ) : phase === 'vote' ? (
          <div className="card p-5 space-y-3 animate-pop">
            <p className="font-display text-neon">🕵️ WHO’S THE IMPOSTOR?</p>
            {impClues.map((c) => {
              const self = c.playerId === me.id; const picked = impVote?.captionId === c.playerId;
              return (
                <button key={c.id} disabled={self} onClick={() => store.put(LIVE.votes, { id: `${imp.gid}_${me.id}`, qid: imp.gid, playerId: me.id, captionId: c.playerId })}
                  className={`w-full text-left rounded-xl p-4 border-2 ${picked ? 'border-neon bg-neon/15' : 'border-white/10 bg-black/30'} ${self ? 'opacity-40' : 'active:scale-95'}`}>
                  <b>{c.playerName}</b>: “{c.text}”{self && <span className="text-xs text-white/50"> (you)</span>}{picked && <CheckCircle2 className="inline ml-2 text-neon" size={16} />}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="card p-8 text-center animate-pop"><div className="text-6xl mb-3">🚨</div><h3 className="font-display text-2xl neon-title">The impostor is revealed!</h3><p className="text-white/60 mt-2">Look at the big screen.</p></div>
        )
      ) : config.stage?.started && q && !isBattle && !imp && q.options?.length > 0 && !['caption', 'oneword', 'impostor'].includes(q.mode) ? (
        q.mode === 'storyvote' ? <StoryVote q={q} me={me} votes={votes} revealed={!!config.stage?.revealed} />
        : q.type === 'match' ? <MatchAnswer q={q} me={me} votes={votes} revealed={!!config.stage?.revealed} /> : <McAnswer q={q} me={me} votes={votes} revealed={!!config.stage?.revealed} />
      ) : !isBattle || phase === 'idle' ? (
        <div className="card p-8 text-center animate-pop">
          <div className="text-6xl mb-3 animate-bounce">{config.stage?.started ? '👀' : '✅'}</div>
          <h3 className="font-display text-2xl text-neon">{config.stage?.started ? 'Eyes on the big screen!' : 'You’re in the lobby!'}</h3>
          <p className="text-white/60 mt-2">{config.stage?.started ? 'Your phone lights up when there’s something to answer, write or vote on.' : 'Hang tight. The game starts when the host hits Start. 🎉'}</p>
        </div>
      ) : phase === 'write' ? (
        <div className="card p-5 space-y-3 animate-pop">
          <p className="flex items-center gap-2 font-display text-neon"><PenLine size={18} /> {oneWord ? 'DESCRIBE IT IN ONE WORD' : 'WRITE YOUR CAPTION'}</p>
          <p className="text-white/80 whitespace-pre-line">{q.prompt}</p>
          {q.image && <img src={q.image} alt="" className="rounded-xl max-h-48 mx-auto" />}
          {oneWord
            ? <input className="input text-2xl text-center" maxLength={24} value={text} onChange={(e) => setText(e.target.value.replace(/\s+/g, ''))} placeholder="OneWord" />
            : <textarea className="input min-h-[90px] text-lg" maxLength={120} value={text} onChange={(e) => setText(e.target.value)} placeholder="Make it funny…" />}
          {dupCaption && <p className="text-rose-300 text-sm text-center">Someone already wrote that one! Make yours different. ✍️</p>}
          <button className="btn-gold w-full py-3" disabled={!text.trim() || busy || dupCaption} onClick={async () => {
            if (dupCaption) return;
            setBusy(true);
            await store.put(LIVE.captions, { id: myCaption?.id || uid(), qid: q.id, playerId: me.id, playerName: me.name, teamId: me.teamId, text: text.trim(), order: myCaption?.order ?? Math.random() });
            setBusy(false);
          }}>{busy ? <Loader2 className="animate-spin" /> : <Send size={18} />}{myCaption ? 'Update caption' : 'Submit caption'}</button>
          {myCaption && <p className="text-teal-300 text-sm text-center flex items-center justify-center gap-1"><CheckCircle2 size={16} /> Submitted! You can still edit until voting starts.</p>}
        </div>
      ) : phase === 'vote' ? (
        <div className="card p-5 space-y-3 animate-pop">
          <p className="flex items-center gap-2 font-display text-neon"><Vote size={18} /> {oneWord ? 'VOTE FOR THE BEST WORD' : 'VOTE FOR THE FUNNIEST'}</p>
          <p className="text-xs text-white/50">You can’t vote for your own. Tap to change your vote anytime.</p>
          {ballot.map((c, i) => {
            const mine = c.playerId === me.id;
            const picked = myVote?.captionId === c.id;
            return (
              <button key={c.id} disabled={mine} onClick={() => store.put(LIVE.votes, { id: `${q.id}_${me.id}`, qid: q.id, playerId: me.id, captionId: c.id })}
                className={`w-full text-left rounded-xl p-4 border-2 transition ${picked ? 'border-neon bg-neon/15' : 'border-white/10 bg-black/30'} ${mine ? 'opacity-40' : 'active:scale-95'}`}>
                <span className="font-display text-neon mr-2">{String.fromCharCode(65 + i)}</span>{c.text}{mine && <span className="text-xs text-white/50"> (yours)</span>}
                {picked && <CheckCircle2 className="inline ml-2 text-neon" size={16} />}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="card p-8 text-center animate-pop">
          <div className="text-6xl mb-3">🏆</div>
          <h3 className="font-display text-2xl neon-title">Results are up!</h3>
          <p className="text-white/60 mt-2">Check the big screen to see who won.</p>
        </div>
      )}
    </div>
  );
}

const LETTERS = 'ABCDEFGH';
const COLORS = ['from-electric/80 to-purple-900', 'from-teal-500/80 to-teal-900', 'from-neon/80 to-amber-700', 'from-pink-500/80 to-rose-900'];
/** Story Awards: vote for the best story (not your own). */
function StoryVote({ q, me, votes, revealed }) {
  const mine = votes.find((v) => v.qid === `mc_${q.id}` && v.playerId === me.id);
  const own = (it) => it.answer?.trim().toLowerCase() === me.name?.trim().toLowerCase();
  const pick = (i) => { if (!revealed) store.put(LIVE.votes, { id: `mc_${q.id}_${me.id}`, qid: `mc_${q.id}`, playerId: me.id, captionId: String(i) }); };
  return (
    <div className="space-y-3 animate-pop">
      <p className="text-white/90 text-lg whitespace-pre-line">{q.prompt}</p>
      {q.items.map((it, i) => {
        const picked = mine?.captionId === String(i); const self = own(it);
        return (
          <button key={i} disabled={revealed || self} onClick={() => pick(i)}
            className={`w-full text-left rounded-2xl p-4 flex items-start gap-3 border-2 transition ${picked ? 'border-neon bg-neon/15' : 'border-white/10 bg-black/30'} ${self ? 'opacity-40' : 'active:scale-95'}`}>
            <span className="font-display text-lg w-8 h-8 shrink-0 grid place-items-center rounded-lg bg-electric/60">{String.fromCharCode(65 + i)}</span>
            <span className="flex-1">“{it.label}”{self && <span className="text-xs text-white/50"> (yours)</span>}{revealed && <b className="block text-neon mt-1">{it.answer}</b>}</span>
            {picked && <CheckCircle2 className="text-neon shrink-0" />}
          </button>
        );
      })}
      <p className="text-center text-sm">{revealed ? <span className="text-white/60">Winner is on the big screen! 🏆</span>
        : mine ? <span className="text-teal-300">✔ Vote locked in. Tap another to change before the reveal.</span> : <span className="text-white/50">Tap your favorite story!</span>}</p>
    </div>
  );
}

function McAnswer({ q, me, votes, revealed }) {
  const mine = votes.find((v) => v.qid === `mc_${q.id}` && v.playerId === me.id);
  const pick = (o) => { if (!revealed) store.put(LIVE.votes, { id: `mc_${q.id}_${me.id}`, qid: `mc_${q.id}`, playerId: me.id, captionId: o }); };
  return (
    <div className="space-y-3 animate-pop">
      <p className="text-white/90 text-lg whitespace-pre-line">{q.prompt}</p>
      {(q.image || q.photo) && (q.hideImage !== true || revealed) && <img src={q.image || q.photo} alt="" className="rounded-xl max-h-56 mx-auto" />}
      {(q.image || q.photo) && q.hideImage === true && !revealed && <p className="text-center text-white/50 text-sm">👀 Look at the big screen for the picture!</p>}
      {q.options.map((o, i) => {
        const picked = mine?.captionId === o; const right = revealed && o === q.answer;
        return (
          <button key={i} onClick={() => pick(o)} disabled={revealed}
            className={`w-full text-left rounded-2xl p-4 flex items-center gap-3 bg-gradient-to-r ${COLORS[i % 4]} border-4 transition active:scale-95
              ${right ? 'border-neon' : picked ? 'border-white' : 'border-transparent'} ${revealed && !right ? 'opacity-40' : ''}`}>
            <span className="font-display text-xl w-9 h-9 grid place-items-center rounded-lg bg-black/30">{LETTERS[i]}</span>
            <span className="font-semibold text-lg flex-1">{o}</span>
            {picked && !revealed && <CheckCircle2 />}
          </button>
        );
      })}
      <p className="text-center text-sm">
        {revealed ? (mine?.captionId === q.answer ? <span className="text-teal-300 font-bold">🎉 Correct! You score.</span> : mine ? <span className="text-rose-300">😅 Not this time!</span> : <span className="text-white/50">You didn’t answer this one.</span>)
          : mine ? <span className="text-teal-300">✔ Locked in. Tap another to change before the reveal.</span> : <span className="text-white/50">Tap your answer!</span>}
      </p>
    </div>
  );
}

function MatchAnswer({ q, me, votes, revealed }) {
  const mine = votes.find((v) => v.qid === `mc_${q.id}` && v.playerId === me.id);
  // Keep picks locally so quick taps don't overwrite each other while the server catches up
  const [local, setLocal] = useState(null);
  useEffect(() => { setLocal(null); }, [q.id]);
  const picks = local || mine?.picks || {};
  const [zoom, setZoom] = useState(null);
  const choose = (i, name) => {
    if (revealed) return;
    const next = { ...picks, [i]: name };
    // a name can only be used once: clear it from any other baby (boards like ages allow repeats)
    if (!q.reuse) Object.keys(next).forEach((k) => { if (Number(k) !== i && next[k] === name) delete next[k]; });
    setLocal(next);
    store.put(LIVE.votes, { id: `mc_${q.id}_${me.id}`, qid: `mc_${q.id}`, playerId: me.id, picks: next });
  };
  const done = q.items.filter((_, i) => picks[i]).length;
  const correct = q.items.filter((it, i) => picks[i] === it.answer).length;
  return (
    <div className="space-y-3 animate-pop">
      <p className="text-white/90 text-lg">{q.prompt}</p>
      <p className="text-xs text-white/50">{revealed ? '' : `Matched ${done}/${q.items.length}. ${q.items.some((x) => x.photo) ? 'Tap a photo to see it bigger. ' : ''}${q.reuse ? 'You can pick the same answer more than once' : 'Each name can be used once'}; you can change until the reveal.`}</p>
      {q.items.map((it, i) => (
        <div key={i} className={`rounded-2xl p-3 border-2 ${revealed ? (picks[i] === it.answer ? 'border-teal-300 bg-teal-500/10' : 'border-rose-500/60 bg-rose-500/10') : 'border-white/10 bg-black/30'}`}>
          <div className="flex items-center gap-3 mb-2">
            {it.photo
              ? <button type="button" onClick={() => setZoom(it.photo)} className="shrink-0"><img src={it.photo} alt={`baby ${String.fromCharCode(65 + i)}`} className="w-24 h-24 rounded-2xl object-cover border-2 border-neon" /></button>
              : <span className="font-bold text-lg flex-1">{it.label}</span>}
            <span className="font-display text-2xl text-neon">{String.fromCharCode(65 + i)}</span>
            {revealed && <span className="ml-auto text-sm">{picks[i] === it.answer ? '✅' : `❌ ${it.answer}`}</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            {q.options.map((name) => (
              <button key={name} disabled={revealed} onClick={() => choose(i, name)}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold border transition ${picks[i] === name ? 'bg-neon text-black border-neon' : 'bg-white/5 border-white/15'} ${revealed ? 'opacity-70' : 'active:scale-95'}`}>{name}</button>
            ))}
          </div>
        </div>
      ))}
      {revealed && <p className="text-center font-bold text-teal-300">You matched {correct}/{q.items.length}! +{correct * (q.points || 100)} points</p>}
      {zoom && <div className="fixed inset-0 z-50 bg-black/90 grid place-items-center p-4" onClick={() => setZoom(null)}><img src={zoom} alt="" className="max-w-full max-h-[85vh] rounded-2xl" /><p className="absolute bottom-6 text-white/60 text-sm">Tap to close</p></div>}
    </div>
  );
}
