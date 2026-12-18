import { uiAlert } from '../lib/dialog.jsx';
import React, { useEffect, useMemo, useState } from 'react';
import { Eye, Search, Trophy, Users, Vote } from 'lucide-react';
import { store, LIVE, uid, addBots, botsWrite, botsVote } from '../lib/storage.js';
import { sfx } from '../lib/sound.js';
import { addPoints, isIndividual } from '../lib/scoring.js';
import { IMPOSTOR_WORDS } from '../data/impostorWords.js';
import { JoinCard } from './CaptionBattle.jsx';

/** Find the Impostor: everyone gets a secret Halosoft word except one, who only gets a category hint. */
export default function ImpostorGame({ q, config, saveConfig, onCelebrate }) {
  const [players, setPlayers] = useState([]);
  const [clues, setClues] = useState([]);
  const [votes, setVotes] = useState([]);
  useEffect(() => store.subscribeList(LIVE.players, setPlayers), []);
  useEffect(() => store.subscribeList(LIVE.captions, setClues), []);
  useEffect(() => store.subscribeList(LIVE.votes, setVotes), []);

  const st = config.stage || {};
  const imp = st.battleQid === q.id ? st.imp : null;
  const phase = imp ? st.phase : 'idle';
  const active = players; // everyone in this session's lobby plays
  const gClues = useMemo(() => clues.filter((c) => c.qid === imp?.gid).sort((a, b) => a.order - b.order), [clues, imp?.gid]);
  const gVotes = votes.filter((v) => v.qid === imp?.gid);
  // After the reveal, show the votes that were actually scored (late votes don't change the result)
  const frozen = phase === 'results' ? imp?.tally : null;
  const tally = (pid) => (frozen ? frozen[pid] || 0 : gVotes.filter((v) => v.captionId === pid).length);
  const team = (id) => config.teams.find((t) => t.id === id);
  const impostor = active.find((p) => p.id === imp?.impostorId) || players.find((p) => p.id === imp?.impostorId);

  const start = async () => {
    if (active.length < 3) return (await uiAlert('Need at least 3 players joined on their phones.'));
    // Host's own words for this question win; otherwise the built-in list. Skip words already played tonight.
    const pool = q.words?.length ? q.words : IMPOSTOR_WORDS;
    const fresh = pool.filter(([w]) => !(st.usedWords || []).includes(w));
    const [word, hint] = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length ? fresh : pool).length)];
    const imposter = active[Math.floor(Math.random() * active.length)];
    sfx.whoosh();
    saveConfig({ ...config, stage: { ...st, usedWords: [...(st.usedWords || []), word], revealed: false, battleQid: q.id, phase: 'clue', imp: { gid: uid(), word, hint, impostorId: imposter.id, players: active.map((p) => p.id) } } });
  };
  const setPhase = (p) => { sfx.whoosh(); saveConfig({ ...config, stage: { ...st, phase: p } }); };
  const results = () => {
    const awarded = st.awarded || {};
    let next = config;
    const ranked = [...gClues].sort((a, b) => tally(b.playerId) - tally(a.playerId));
    const top = ranked[0] ? tally(ranked[0].playerId) : 0;
    const caught = top > 0 && ranked.filter((c) => tally(c.playerId) === top).length === 1 && ranked[0].playerId === imp.impostorId;
    if (!awarded[imp.gid]) {
      const pts = {};
      if (caught) gVotes.filter((v) => v.captionId === imp.impostorId).forEach((v) => { pts[v.playerId] = (pts[v.playerId] || 0) + 100; });
      else if (imp.impostorId) pts[imp.impostorId] = 300;
      next = addPoints(config, players, pts, { q });
    }
    const snap = Object.fromEntries(gClues.map((c) => [c.playerId, tally(c.playerId)]));
    saveConfig({ ...next, stage: { ...st, phase: 'results', revealed: true, imp: { ...imp, caught, tally: awarded[imp.gid] ? imp.tally : snap }, awarded: { ...awarded, [imp.gid]: true } } });
    caught ? sfx.chime() : sfx.buzzer(); onCelebrate?.();
  };

  return (
    <div className="mt-4 flex-1 flex flex-col gap-4">
      {phase === 'idle' && (
        <div className="grid md:grid-cols-2 gap-4 items-center">
          <JoinCard />
          <div className="text-center space-y-3">
            <ol className="text-left text-white/80 text-lg space-y-1 max-w-md mx-auto list-decimal list-inside">
              <li>Everyone’s phone shows the <b className="text-neon">same secret word</b>.</li>
              <li><b className="text-rose-400">One random player is the impostor</b>: their phone only shows a hint, not the word.</li>
              <li>Everyone types <b>one short clue</b> about the word (don’t say the word itself!).</li>
              <li>Read all the clues on screen, <b>debate</b>, then <b>vote for who’s faking it</b>.</li>
            </ol>
            <p className="text-white/60"><Users className="inline" size={18} /> {active.length} players ready</p>
            {!config.preview && <><button className="btn-ghost text-xs" onClick={() => addBots(config.teams)}>🤖 Add 8 test bots</button><br /></>}
            <button className="btn-gold text-xl px-8 py-4" onClick={start}><Search /> Deal the secret words!</button>
          </div>
        </div>
      )}

      {phase === 'clue' && (
        <div className="text-center">
          <p className="font-display text-3xl text-neon animate-pulse">🤫 Check your phone & type ONE clue</p>
          <p className="text-white/60 mt-1">Prove you know the word without saying it. Too obvious and the impostor will copy you; too vague and you’ll look like the impostor!</p>
          <p className="text-6xl font-display my-4">{gClues.length}<span className="text-white/40 text-2xl"> / {imp.players.length}</span></p>
          <div className="flex flex-wrap justify-center gap-2 mb-4">{gClues.map((c) => <span key={c.id} className="rounded-full bg-white/10 px-3 py-1 animate-pop">{team(c.teamId)?.emoji} {c.playerName} ✔</span>)}</div>
          {players.some((p) => p.bot) && <button className="btn-ghost text-sm mr-2" onClick={() => botsWrite(imp.gid, 'impostor', players, gClues, imp)}>🤖 Bots give clues</button>}
          <button className="btn-primary text-lg" disabled={gClues.length < 2} onClick={() => setPhase('debate')}><Eye /> Show clues & debate</button>
          {gClues.length < 2 && <p className="text-xs text-white/50 mt-2">Needs at least 2 clues{players.some((p) => p.bot) ? ' (tip: 🤖 Bots give clues)' : ''}.</p>}
        </div>
      )}

      {(phase === 'debate' || phase === 'vote' || phase === 'results') && (
        <>
          {phase === 'debate' && (
            <div className="text-center">
              <p className="font-display text-3xl text-neon">🗣️ DEBATE TIME! Who’s faking it?</p>
              <p className="text-white/70">Read the clues out loud, accuse, defend yourselves! Voting opens when the host is ready.</p>
            </div>
          )}
          {phase === 'vote' && <p className="font-display text-2xl text-center text-neon">🕵️ Who’s the IMPOSTOR? Vote on your phone! <span className="text-white/60 text-lg">({gVotes.length} votes)</span></p>}
          {phase === 'results' && (
            <div className="text-center animate-pop">
              <p className="text-white/70 text-lg">The secret word was</p>
              <p className="font-display text-5xl md:text-6xl neon-title">{imp.word}</p>
              <p className={`font-display text-3xl mt-3 ${imp.caught ? 'text-teal-300' : 'text-rose-400'}`}>
                {imp.caught ? `🚨 CAUGHT! ${impostor?.name} was the impostor!` : `😈 ${impostor?.name || 'The impostor'} got away with it! (+300 ${isIndividual(config) ? 'points' : `to ${team(impostor?.teamId)?.name}`})`}
              </p>
            </div>
          )}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {gClues.map((c) => {
              const isImp = phase === 'results' && c.playerId === imp.impostorId;
              return (
                <div key={c.id} className={`rounded-2xl p-4 border-2 animate-pop ${isImp ? 'border-rose-500 bg-rose-500/20 animate-glow' : 'border-white/10 bg-gradient-to-br from-electric/40 to-purple-900/60'}`}>
                  <p className="text-sm text-white/60">{team(c.teamId)?.emoji} {c.playerName}{isImp && ' 😈 IMPOSTOR'}</p>
                  <p className="text-2xl font-bold mt-1">“{c.text}”</p>
                  {phase === 'results' && <p className="text-neon font-display mt-1">{tally(c.playerId)} vote{tally(c.playerId) === 1 ? '' : 's'}</p>}
                </div>
              );
            })}
          </div>
          {phase === 'debate' && <button className="btn-gold self-center text-lg" onClick={() => setPhase('vote')}><Vote /> Open voting</button>}
          {phase === 'vote' && players.some((p) => p.bot) && <button className="btn-ghost self-center text-sm" onClick={() => botsVote(imp.gid, players, gClues, true)}>🤖 Bots vote</button>}
          {phase === 'vote' && <button className="btn-gold self-center text-lg" onClick={results}><Trophy /> Reveal the impostor</button>}
          {phase === 'results' && <p className="text-center text-xs text-white/50">Scoring: the impostor is caught when they get the most votes (no tie) → +100 to everyone who voted for them · otherwise the impostor escapes → +300 to the impostor.</p>}
          {phase === 'results' && <button className="btn-ghost self-center" onClick={start}><Vote size={16} /> Play another round</button>}
        </>
      )}
    </div>
  );
}
