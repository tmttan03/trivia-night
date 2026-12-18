import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PenLine, Trophy, Vote, Users } from 'lucide-react';
import { store, LIVE, addBots, botsWrite, botsVote, sessionUrl } from '../lib/storage.js';
import { sfx } from '../lib/sound.js';
import { addPoints, isIndividual } from '../lib/scoring.js';

export const playUrl = (teamId) => sessionUrl('play', teamId ? `?team=${teamId}` : '');
export const qrSrc = (url, size = 220) => `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(url)}`;

export function JoinCard({ compact }) {
  const url = playUrl();
  return (
    <div className={`flex items-center gap-4 rounded-2xl bg-white p-3 text-black ${compact ? '' : 'shadow-2xl shadow-neon/30'}`}>
      <img src={qrSrc(url, compact ? 120 : 180)} alt="Join QR" className={compact ? 'w-24 h-24' : 'w-36 h-36'} />
      <div>
        <p className="font-display text-lg leading-tight">📱 JOIN ON YOUR PHONE</p>
        <p className="font-mono text-sm break-all">{url.replace(/^https?:\/\//, '')}</p>
      </div>
    </div>
  );
}

/** Jackbox-style caption battle: write → vote → results (auto-awards points). */
export default function CaptionBattle({ q, config, saveConfig, onCelebrate }) {
  const [captions, setCaptions] = useState([]);
  const [votes, setVotes] = useState([]);
  const [players, setPlayers] = useState([]);
  useEffect(() => store.subscribeList(LIVE.captions, setCaptions), []);
  useEffect(() => store.subscribeList(LIVE.votes, setVotes), []);
  useEffect(() => store.subscribeList(LIVE.players, setPlayers), []);

  const oneWord = q.mode === 'oneword';
  const active = config.stage?.battleQid === q.id;
  const phase = active ? config.stage?.phase || 'idle' : 'idle';
  const mine = useMemo(() => captions.filter((c) => c.qid === q.id).sort((a, b) => a.order - b.order), [captions, q.id]);
  const qVotes = votes.filter((v) => v.qid === q.id);
  // Once results are shown, vote counts are frozen to what was scored (late votes can't change the board)
  const frozen = phase === 'results' ? config.stage?.tallies?.[q.id] : null;
  const tally = (id) => (frozen ? frozen[id] || 0 : qVotes.filter((v) => v.captionId === id).length);
  const ranked = [...mine].sort((a, b) => tally(b.id) - tally(a.id));
  const team = (id) => config.teams.find((t) => t.id === id);

  const setPhase = (p) => { sfx.whoosh(); saveConfig({ ...config, stage: { ...config.stage, phase: p, battleQid: q.id, ...(p === 'write' ? { revealed: false } : {}) } }); };

  // Jackbox-style: as soon as the prompt is on screen, phones get it. No extra host click needed.
  // A battle that was already scored (e.g. the host went back) reopens on its results instead.
  const autoOpened = useRef(null);
  useEffect(() => {
    if (!config.stage?.started || autoOpened.current === q.id) return;
    if (active && phase !== 'idle') { autoOpened.current = q.id; return; }
    autoOpened.current = q.id;
    const done = config.stage?.awarded?.[q.id];
    if (done) saveConfig({ ...config, stage: { ...config.stage, phase: 'results', battleQid: q.id, revealed: true } });
    else setPhase('write');
  }, [q.id, active, phase, config.stage?.started]);
  const showResults = () => {
    const awarded = config.stage?.awarded || {};
    let next = config;
    const tallies = { ...(config.stage?.tallies || {}) };
    if (!awarded[q.id]) tallies[q.id] = Object.fromEntries(mine.map((c) => [c.id, tally(c.id)]));
    if (!awarded[q.id] && ranked.length) {
      const pts = {};
      mine.forEach((c) => { pts[c.playerId] = (pts[c.playerId] || 0) + tally(c.id) * 100; });
      const top = tally(ranked[0].id);
      if (top > 0) ranked.filter((c) => tally(c.id) === top).forEach((c) => { pts[c.playerId] = (pts[c.playerId] || 0) + 200; });
      next = addPoints(config, players, pts, { q });
    }
    saveConfig({ ...next, stage: { ...config.stage, phase: 'results', battleQid: q.id, revealed: true, tallies, awarded: { ...awarded, [q.id]: true } } });
    sfx.chime(); onCelebrate?.();
  };

  // Tournament flow runs itself: everyone submitted → voting; everyone voted → results
  const voters = players.filter((p) => mine.some((c) => c.playerId !== p.id));
  useEffect(() => {
    if (!active) return;
    if (phase === 'write' && players.length >= 2 && mine.length >= players.length) {
      const t = setTimeout(() => setPhase('vote'), 1500); return () => clearTimeout(t);
    }
    if (phase === 'vote' && voters.length && qVotes.length >= voters.length && !config.stage?.awarded?.[q.id]) {
      const t = setTimeout(showResults, 1500); return () => clearTimeout(t);
    }
  }, [active, phase, mine.length, players.length, qVotes.length]);
  const topVotes = ranked[0] ? tally(ranked[0].id) : 0;
  const champs = topVotes > 0 ? ranked.filter((c) => tally(c.id) === topVotes) : (mine.length === 1 ? mine : []);
  const champ = champs[0];

  return (
    <div className="mt-4 flex-1 flex flex-col gap-4">
      {phase === 'idle' && (
        <div className="grid md:grid-cols-2 gap-4 items-center">
          <JoinCard />
          <div className="text-center space-y-3">
            <p className="text-white/70"><Users className="inline" size={18} /> {players.length} player{players.length === 1 ? '' : 's'} joined</p>
            {!config.preview && <><button className="btn-ghost text-xs" onClick={() => addBots(config.teams)}>🤖 Add 8 test bots</button><br /></>}
            <button className="btn-gold text-xl px-8 py-4" onClick={() => setPhase('write')}><PenLine /> {oneWord ? 'Open one-word answers!' : 'Open captions!'}</button>
          </div>
        </div>
      )}

      {phase === 'write' && (
        <div className="grid md:grid-cols-[auto,1fr] gap-4 items-center">
          <JoinCard compact />
          <div className="text-center">
            <p className="font-display text-3xl text-neon animate-pulse">{oneWord ? '💬 Describe it in ONE word on your phones!' : '✍️ Write your captions on your phones!'}</p>
            <p className="text-6xl font-display my-3">{mine.length}<span className="text-white/40 text-2xl"> / {players.length}</span></p>
            <div className="flex flex-wrap justify-center gap-2 mb-3">{mine.map((c) => <span key={c.id} className="rounded-full bg-white/10 px-3 py-1 text-sm animate-pop">{team(c.teamId)?.emoji} {c.playerName} ✔</span>)}</div>
            {players.some((p) => p.bot) && <button className="btn-ghost text-sm mr-2" onClick={() => botsWrite(q.id, q.mode, players, mine)}>🤖 Bots answer</button>}
            {mine.length === 1
              ? <button className="btn-gold text-lg" onClick={showResults}><Trophy /> Only 1 entry: crown the winner</button>
              : <button className="btn-primary text-lg" disabled={mine.length < 2} onClick={() => setPhase('vote')}><Vote /> Start voting</button>}
            <p className="text-xs text-white/50 mt-2">{mine.length < players.length ? 'Voting starts automatically when everyone has submitted.' : 'Everyone’s in! Starting the vote…'}</p>
          </div>
        </div>
      )}

      {phase === 'vote' && (
        <>
          <p className="font-display text-2xl text-center text-neon">🗳️ Vote for the funniest on your phone! <span className="text-white/60 text-lg">({qVotes.length} votes)</span></p>
          <div className="grid md:grid-cols-2 gap-3">
            {mine.map((c, i) => (
              <div key={c.id} className="rounded-2xl p-4 bg-gradient-to-r from-electric/60 to-purple-900 border border-white/10 text-xl animate-pop">
                <span className="font-display text-neon mr-2">{String.fromCharCode(65 + i)}</span>{c.text}
              </div>
            ))}
          </div>
          <div className="self-center flex gap-2">
            {players.some((p) => p.bot) && <button className="btn-ghost text-sm" onClick={() => botsVote(q.id, players, mine, false)}>🤖 Bots vote</button>}
            <button className="btn-gold text-lg" onClick={showResults}><Trophy /> Show results</button>
          </div>
        </>
      )}

      {phase === 'results' && champ && (
        <div className="text-center rounded-3xl p-5 bg-gradient-to-r from-amber-500/30 via-neon/20 to-amber-500/30 border-2 border-neon animate-pop">
          <p className="font-display text-2xl text-neon">🏆 {oneWord ? 'Word' : 'Caption'} Champion{champs.length > 1 ? 's (tie!)' : ''}</p>
          {champs.map((c) => (
            <div key={c.id} className="my-2">
              <p className="text-3xl md:text-4xl font-bold">“{c.text}”</p>
              <p className="text-lg text-white/80">by <b>{c.playerName}</b>{tally(c.id) ? ` · ${tally(c.id)} vote${tally(c.id) === 1 ? '' : 's'}` : ''}</p>
            </div>
          ))}
        </div>
      )}
      {phase === 'results' && oneWord && (
        <div className="flex flex-wrap justify-center items-center gap-x-6 gap-y-2 py-4">
          {ranked.map((c, i) => { const n = tally(c.id); return (
            <span key={c.id} className={`font-display animate-pop ${i === 0 && n > 0 ? 'text-neon' : ['text-teal-300', 'text-electric', 'text-pink-400', 'text-white'][i % 4]}`}
              style={{ fontSize: `${1.2 + Math.min(n, 6) * 0.6}rem`, animationDelay: `${i * 0.1}s` }}>{c.text}</span>
          ); })}
        </div>
      )}
      {phase === 'results' && (
        <div className="space-y-2">
          {ranked.map((c, i) => {
            const n = tally(c.id); const t = team(c.teamId);
            return (
              <div key={c.id} className={`rounded-2xl p-4 flex items-center gap-4 border-2 animate-pop ${i === 0 && n > 0 ? 'border-neon bg-neon/15 animate-glow' : 'border-white/10 bg-black/30'}`} style={{ animationDelay: `${i * 0.15}s` }}>
                <span className="text-3xl w-10">{['🥇', '🥈', '🥉'][i] || `#${i + 1}`}</span>
                <div className="flex-1"><p className="text-xl">“{c.text}”</p><p className="text-sm text-white/60">— {c.playerName}{!isIndividual(config) && t ? ` · ${t.emoji} ${t.name}` : ''}</p></div>
                <span className="font-display text-3xl text-neon">{n}<span className="text-sm text-white/50"> vote{n === 1 ? '' : 's'}</span></span>
              </div>
            );
          })}
          <p className="text-center text-xs text-white/50">Scoring: +100 per vote to the writer{isIndividual(config) ? '' : '’s team'} · +200 bonus for the top answer (awarded once).</p>
        </div>
      )}
    </div>
  );
}
