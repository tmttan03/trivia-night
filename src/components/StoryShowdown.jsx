import React, { useEffect, useState } from 'react';
import { Crown, Swords, Users } from 'lucide-react';
import { store, LIVE, uid, addBots } from '../lib/storage.js';
import { sfx } from '../lib/sound.js';
import { addPoints } from '../lib/scoring.js';
import { JoinCard } from './CaptionBattle.jsx';

/**
 * Story Showdown 🥊: a knockout bracket of teammate stories.
 * 1) Everyone predicts which story will be crowned champion.
 * 2) Stories battle two at a time; phones vote; the winner moves on (byes skip ahead).
 * 3) The last story standing is crowned. Its author +300, every correct prediction +200.
 * Stories stay anonymous until the champion is crowned.
 */
export const SD_POINTS = { champ: 300, predict: 200 };
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const pairUp = (ids) => { const out = []; for (let i = 0; i < ids.length; i += 2) out.push(ids.slice(i, i + 2)); return out; };
/** First round: only as many battles as needed to get down to 2, 4, 8, 16… stories; the rest get a bye. Later rounds have no byes. */
const firstRound = (ids) => { let p = 1; while (p * 2 <= ids.length) p *= 2; const fights = ids.length - p; if (!fights) return pairUp(ids); return [...pairUp(ids.slice(0, fights * 2)), ...ids.slice(fights * 2).map((i) => [i])]; };
const sameName = (a, b) => a?.trim().toLowerCase() === b?.trim().toLowerCase();
const letterAt = (n) => (n >= 0 && n < 26 ? String.fromCharCode(65 + n) : `#${n + 1}`);
/** Stories are lettered A, B, C… in the order they were entered into the bracket. */
export const sdLetter = (sd, i) => letterAt(sd?.entrants ? sd.entrants.indexOf(i) : i);
export const matchQid = (sd) => `${sd.gid}_r${sd.roundNo}m${sd.m}`;
export const predQid = (sd) => `${sd.gid}_pred`;
const ROUND_NAME = (left) => (left === 2 ? 'FINAL' : left <= 4 ? 'SEMI-FINALS' : left <= 8 ? 'QUARTER-FINALS' : 'OPENING ROUND');

/** Stage side. */
export default function StoryShowdown({ q, config, saveConfig, onCelebrate }) {
  const [players, setPlayers] = useState([]);
  const [votes, setVotes] = useState([]);
  useEffect(() => store.subscribeList(LIVE.players, setPlayers), []);
  useEffect(() => store.subscribeList(LIVE.votes, setVotes), []);
  const [size, setSize] = useState(8);

  const st = config.stage || {};
  const sd = st.battleQid === q.id ? st.sd : null;
  const phase = sd ? st.phase : 'idle';
  const items = q.items || [];
  const put = (patch, sdPatch = {}) => saveConfig({ ...config, stage: { ...st, battleQid: q.id, ...patch, sd: { ...sd, ...sdPatch } } });
  const bots = players.filter((p) => p.bot);

  const start = () => {
    const pick = shuffle(items.map((_, i) => i)).slice(0, size === 'all' ? items.length : size);
    sfx.whoosh();
    saveConfig({ ...config, stage: { ...st, revealed: false, battleQid: q.id, phase: 'predict',
      sd: { gid: uid(), entrants: pick, roundNo: 1, queue: firstRound(pick), m: 0, next: [], log: [] } } });
  };

  // Skip byes (a story with no opponent goes straight through)
  const settle = (s) => {
    let x = { ...s };
    for (;;) {
      if (x.m < x.queue.length && x.queue[x.m].length === 1) {
        x = { ...x, next: [...x.next, x.queue[x.m][0]], log: [...x.log, { roundNo: x.roundNo, a: x.queue[x.m][0], bye: true }], m: x.m + 1 };
        continue;
      }
      if (x.m >= x.queue.length) {
        if (x.next.length === 1) return { ...x, champ: x.next[0] };
        x = { ...x, roundNo: x.roundNo + 1, queue: pairUp(x.next), m: 0, next: [] };
        continue;
      }
      return x;
    }
  };

  const mVotes = sd ? votes.filter((v) => v.qid === matchQid(sd)) : [];
  const pVotes = sd ? votes.filter((v) => v.qid === predQid(sd)) : [];
  const cur = sd && !sd.champ ? sd.queue[sd.m] : null;
  const count = (i) => mVotes.filter((v) => v.captionId === String(i)).length;
  const lastLog = sd?.log?.filter((l) => !l.bye).at(-1);

  const beginMatches = () => { sfx.whoosh(); const s = settle(sd); put({ phase: s.champ != null ? 'champion' : 'match' }, s); };
  const lockVotes = () => {
    const [a, b] = cur; const va = count(a); const vb = count(b);
    const coin = va === vb; const w = va > vb ? a : vb > va ? b : (Math.random() < 0.5 ? a : b);
    sfx.chime();
    put({ phase: 'result' }, { log: [...sd.log, { roundNo: sd.roundNo, a, b, va, vb, w, coin }], next: [...sd.next, w], m: sd.m + 1 });
  };
  const nextMatch = () => {
    const s = settle(sd);
    if (s.champ != null) return crown(s);
    sfx.whoosh(); put({ phase: 'match' }, s);
  };
  const crown = (s) => {
    const awarded = st.awarded || {};
    let next = config;
    if (!awarded[s.gid]) {
      const pts = {};
      players.filter((p) => sameName(p.name, items[s.champ]?.answer)).forEach((p) => { pts[p.id] = (pts[p.id] || 0) + SD_POINTS.champ; });
      pVotes.filter((v) => v.captionId === String(s.champ)).forEach((v) => { pts[v.playerId] = (pts[v.playerId] || 0) + SD_POINTS.predict; });
      next = addPoints(config, players, pts, { q });
    }
    sfx.chime(); onCelebrate?.();
    saveConfig({ ...next, stage: { ...st, battleQid: q.id, phase: 'champion', revealed: true, sd: s, awarded: { ...awarded, [s.gid]: true } } });
  };

  const botsPredict = () => Promise.all(bots.map((b) => {
    const opts = sd.entrants.filter((i) => !sameName(items[i].answer, b.name));
    const i = opts[Math.floor(Math.random() * opts.length)];
    return store.put(LIVE.votes, { id: `${predQid(sd)}_${b.id}`, qid: predQid(sd), playerId: b.id, captionId: String(i) });
  }));
  const botsVote = () => Promise.all(bots.map((b) => {
    const i = cur[Math.floor(Math.random() * 2)];
    return store.put(LIVE.votes, { id: `${matchQid(sd)}_${b.id}`, qid: matchQid(sd), playerId: b.id, captionId: String(i) });
  }));

  // Plain render helpers (not components) so the timer ticking doesn't re-mount and re-animate the cards
  const Story = ({ i, big, win, lose, votes: n, showName }) => (
    <div key={`s${i}`} className={`rounded-2xl p-5 border-4 transition-all duration-500 animate-pop ${win ? 'border-neon bg-neon/15 scale-[1.03] shadow-2xl shadow-neon/40' : lose ? 'border-transparent bg-black/30 opacity-40' : 'border-electric/60 bg-gradient-to-br from-electric/40 to-purple-900/60'}`}>
      <div className="flex items-center gap-2 mb-2">
        <span className="font-display text-xl w-9 h-9 grid place-items-center rounded-lg bg-black/40">{sdLetter(sd, i)}</span>
        {n != null && <span className="ml-auto rounded-full bg-black/40 px-3 py-1 font-bold">🗳️ {n}</span>}
      </div>
      <p className={`${big ? 'text-xl md:text-3xl' : 'text-base md:text-lg'} font-semibold whitespace-pre-line`}>“{items[i]?.label}”</p>
      {showName && <p className="mt-2 font-display text-neon text-xl">✍️ {items[i]?.answer}</p>}
    </div>
  );

  return (
    <div className="mt-4 flex-1 flex flex-col gap-4">
      {phase === 'idle' && (
        <div className="grid md:grid-cols-2 gap-4 items-center">
          <JoinCard />
          <div className="text-center space-y-3">
            <ol className="text-left text-white/80 text-lg space-y-1 max-w-md mx-auto list-decimal list-inside">
              <li>Teammate stories enter a <b className="text-neon">knockout bracket</b> (names hidden).</li>
              <li>First, everyone <b>predicts the champion</b> on their phone.</li>
              <li>Stories battle <b>two at a time</b>. Vote for the better one; the winner moves on.</li>
              <li>The last story standing is <b className="text-neon">crowned</b> and its author revealed!</li>
            </ol>
            <p className="text-white/60"><Users className="inline" size={18} /> {players.length} players ready · {items.length} stories</p>
            <div className="flex flex-wrap justify-center items-center gap-1 text-sm">
              <span className="text-white/60 mr-1">Bracket size:</span>
              {[4, 8, 16, 'all'].filter((n) => n === 'all' || n < items.length).map((n) => (
                <button key={n} className={`btn px-3 py-1 ${size === n ? 'bg-neon text-black' : 'bg-white/5'}`} onClick={() => setSize(n)}>{n === 'all' ? `All ${items.length}` : n}</button>
              ))}
            </div>
            {!config.preview && <><button className="btn-ghost text-xs" onClick={() => addBots(config.teams)}>🤖 Add 8 test bots</button><br /></>}
            <button className="btn-gold text-xl px-8 py-4" disabled={items.length < 2} onClick={start}><Swords /> Start the Showdown!</button>
          </div>
        </div>
      )}

      {phase === 'predict' && (
        <>
          <p className="font-display text-3xl text-center text-neon">🔮 Which story will be CROWNED? Predict on your phone! <span className="text-white/60 text-lg">({pVotes.length} predictions)</span></p>
          <p className="text-center text-white/60">Correct prediction: +{SD_POINTS.predict} · Champion’s author: +{SD_POINTS.champ}</p>
          <div className={`grid gap-3 ${sd.entrants.length > 4 ? 'md:grid-cols-2 lg:grid-cols-3' : 'md:grid-cols-2'}`}>
            {sd.entrants.map((i) => <React.Fragment key={i}>{Story({ i })}</React.Fragment>)}
          </div>
          <div className="flex justify-center gap-2">
            {bots.length > 0 && <button className="btn-ghost text-sm" onClick={botsPredict}>🤖 Bots predict</button>}
            <button className="btn-gold text-lg" onClick={beginMatches}><Swords /> Lock predictions & start battles</button>
          </div>
        </>
      )}

      {phase === 'match' && cur && (
        <>
          <p className="text-center font-display text-neon text-xl tracking-widest">{ROUND_NAME(sd.queue.flat().length)} · BATTLE {sd.queue.slice(0, sd.m + 1).filter((x) => x.length === 2).length} of {sd.queue.filter((x) => x.length === 2).length}</p>
          <div className="grid md:grid-cols-[1fr_auto_1fr] gap-4 items-center">
            {Story({ i: cur[0], big: true })}
            <span className="font-display text-5xl text-center text-rose-400 animate-pulse">VS</span>
            {Story({ i: cur[1], big: true })}
          </div>
          <p className="text-center text-white/70 text-lg">📱 Vote for your favorite! <b className="text-neon">{mVotes.length}</b> vote{mVotes.length === 1 ? '' : 's'} in</p>
          <div className="flex justify-center gap-2">
            {bots.length > 0 && <button className="btn-ghost text-sm" onClick={botsVote}>🤖 Bots vote</button>}
            <button className="btn-gold text-lg" onClick={lockVotes}>🔒 Lock votes & see who wins</button>
          </div>
        </>
      )}

      {phase === 'result' && lastLog && (
        <>
          <p className="text-center font-display text-3xl text-neon animate-pop">{sdLetter(sd, lastLog.w)} moves on! {lastLog.coin && <span className="text-amber-300 text-xl">(tie, decided by coin flip 🪙)</span>}</p>
          <div className="grid md:grid-cols-[1fr_auto_1fr] gap-4 items-center">
            {Story({ i: lastLog.a, big: true, win: lastLog.w === lastLog.a, lose: lastLog.w !== lastLog.a, votes: lastLog.va })}
            <span className="font-display text-4xl text-center text-white/40">VS</span>
            {Story({ i: lastLog.b, big: true, win: lastLog.w === lastLog.b, lose: lastLog.w !== lastLog.b, votes: lastLog.vb })}
          </div>
          <button className="btn-primary self-center text-lg" onClick={nextMatch}>{settle(sd).champ != null ? <><Crown /> Crown the champion!</> : <><Swords /> Next battle</>}</button>
        </>
      )}

      {phase === 'champion' && sd.champ != null && (
        <>
          <div className="text-center animate-pop">
            <p className="text-6xl">👑</p>
            <p className="font-display text-4xl md:text-5xl neon-title">STORY CHAMPION!</p>
          </div>
          <div className="max-w-3xl w-full self-center">{Story({ i: sd.champ, big: true, win: true, showName: true })}</div>
          <p className="text-center text-lg">
            🎉 +{SD_POINTS.champ} to <b className="text-neon">{items[sd.champ]?.answer}</b>
            {players.some((p) => sameName(p.name, items[sd.champ]?.answer)) ? '' : <span className="text-white/50 text-sm"> (not in the lobby, so no points)</span>}
            {' · '}🔮 {pVotes.filter((v) => v.captionId === String(sd.champ)).length} correct prediction(s), +{SD_POINTS.predict} each
          </p>
          <div className="card p-4 max-w-3xl w-full self-center">
            <p className="font-display text-neon mb-2">🥊 Bracket recap</p>
            {sd.log.map((l, k) => (
              <p key={k} className="text-sm text-white/80">Round {l.roundNo}: {l.bye ? `${sdLetter(sd, l.a)} (${items[l.a]?.answer}) had a bye` : <>{sdLetter(sd, l.a)} ({items[l.a]?.answer}) {l.va} – {l.vb} {sdLetter(sd, l.b)} ({items[l.b]?.answer}) → <b>{sdLetter(sd, l.w)}</b>{l.coin ? ' 🪙' : ''}</>}</p>
            ))}
          </div>
          <button className="btn-ghost self-center" onClick={start}><Swords size={16} /> Run the bracket again</button>
        </>
      )}
    </div>
  );
}

/** Phone side. */
export function ShowdownPhone({ q, config, me, votes }) {
  const sd = config.stage?.sd;
  const phase = config.stage?.phase;
  const items = q.items || [];
  const own = (i) => sameName(items[i]?.answer, me.name);
  const vote = (qid, i) => store.put(LIVE.votes, { id: `${qid}_${me.id}`, qid, playerId: me.id, captionId: String(i) });
  const myPred = votes.find((v) => v.qid === predQid(sd) && v.playerId === me.id);
  const Btn = ({ i, qid, picked }) => (
    <button disabled={own(i)} onClick={() => vote(qid, i)}
      className={`w-full text-left rounded-2xl p-4 flex items-start gap-3 border-2 transition ${picked ? 'border-neon bg-neon/15' : 'border-white/10 bg-black/30'} ${own(i) ? 'opacity-40' : 'active:scale-95'}`}>
      <span className="font-display text-lg w-8 h-8 shrink-0 grid place-items-center rounded-lg bg-electric/60">{sdLetter(sd, i)}</span>
      <span className="flex-1">“{items[i]?.label}”{own(i) && <span className="text-xs text-white/50"> (yours)</span>}</span>
    </button>
  );

  if (phase === 'predict') return (
    <div className="space-y-3 animate-pop">
      <p className="font-display text-neon">🔮 PREDICT THE CHAMPION</p>
      <p className="text-white/70 text-sm">Which story will win the whole bracket? +{SD_POINTS.predict} if you’re right.</p>
      {sd.entrants.map((i) => <React.Fragment key={i}>{Btn({ i, qid: predQid(sd), picked: myPred?.captionId === String(i) })}</React.Fragment>)}
      {myPred && <p className="text-center text-teal-300 text-sm">✔ Prediction locked in. Tap another to change.</p>}
    </div>
  );
  if (phase === 'match') {
    const cur = sd.queue[sd.m];
    const mine = votes.find((v) => v.qid === matchQid(sd) && v.playerId === me.id);
    return (
      <div className="space-y-3 animate-pop">
        <p className="font-display text-neon">🥊 BATTLE! Which story is better?</p>
        {Btn({ i: cur[0], qid: matchQid(sd), picked: mine?.captionId === String(cur[0]) })}
        <p className="text-center font-display text-rose-400">VS</p>
        {Btn({ i: cur[1], qid: matchQid(sd), picked: mine?.captionId === String(cur[1]) })}
        <p className="text-center text-sm">{cur.some(own) ? <span className="text-amber-300">Your story is in this battle! 🤞 You can only vote for the other one.</span> : mine ? <span className="text-teal-300">✔ Voted. Tap the other to change.</span> : <span className="text-white/50">Tap your favorite!</span>}</p>
      </div>
    );
  }
  if (phase === 'champion' && sd.champ != null) return (
    <div className="card p-8 text-center animate-pop">
      <div className="text-6xl mb-2">👑</div>
      <h3 className="font-display text-2xl neon-title">{items[sd.champ]?.answer}’s story wins!</h3>
      <p className="mt-2">{myPred?.captionId === String(sd.champ) ? <span className="text-teal-300 font-bold">🔮 You called it! +{SD_POINTS.predict}</span> : <span className="text-white/60">Your prediction didn’t make it this time.</span>}</p>
    </div>
  );
  return (
    <div className="card p-8 text-center animate-pop"><div className="text-6xl mb-2">🥊</div><h3 className="font-display text-2xl text-neon">Eyes on the big screen!</h3><p className="text-white/60 mt-2">The next battle is coming up.</p></div>
  );
}
