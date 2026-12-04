import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, PenLine, Send, Smartphone, Vote } from 'lucide-react';
import { store, uid, LIVE, currentQuestion, isShared } from '../lib/storage.js';

const ME_KEY = 'trivia-player';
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

  useEffect(() => store.subscribeList(LIVE.captions, setCaptions), []);
  useEffect(() => store.subscribeList(LIVE.votes, setVotes), []);

  const q = currentQuestion(config);
  const phase = config.stage?.phase || 'idle';
  const isBattle = q?.mode === 'caption' && config.stage?.battleQid === q?.id;
  const myCaption = captions.find((c) => c.qid === q?.id && c.playerId === me?.id);
  const myVote = votes.find((v) => v.qid === q?.id && v.playerId === me?.id);
  const ballot = useMemo(() => captions.filter((c) => c.qid === q?.id).sort((a, b) => a.order - b.order), [captions, q?.id]);
  const team = config.teams.find((t) => t.id === me?.teamId);

  useEffect(() => { setText(myCaption?.text || ''); }, [q?.id, myCaption?.id]);

  const join = async () => {
    if (!name.trim() || !teamId) return;
    const p = { id: me?.id || uid(), name: name.trim().slice(0, 24), teamId, joinedAt: Date.now() };
    localStorage.setItem(ME_KEY, JSON.stringify(p));
    setMe(p);
    await store.put(LIVE.players, p);
  };

  if (!me) return (
    <div className="max-w-sm mx-auto p-6 space-y-4 animate-pop">
      <div className="text-center"><Smartphone className="mx-auto text-neon mb-2" size={44} /><h2 className="font-display text-3xl neon-title">Join the Game</h2>
        <p className="text-white/60 text-sm">Pick your name and team. You’ll write and vote from here!</p></div>
      {!isShared && <p className="text-xs text-neon bg-neon/10 rounded-xl p-3">Demo mode: phone play only works between tabs on this device until the host connects Firebase.</p>}
      <div><label className="label">Your name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Migs" /></div>
      <div><label className="label">Your team</label>
        <div className="grid grid-cols-2 gap-2">{config.teams.map((t) => (
          <button key={t.id} onClick={() => setTeamId(t.id)} className={`btn py-3 ${teamId === t.id ? 'bg-electric text-white ring-2 ring-neon' : 'bg-white/5'}`}>{t.emoji} {t.name}</button>
        ))}</div></div>
      <button className="btn-gold w-full py-3 text-lg" onClick={join} disabled={!name.trim() || !teamId}>Let’s go! 🚀</button>
    </div>
  );

  return (
    <div className="max-w-md mx-auto p-5 space-y-4">
      <div className="card p-3 flex items-center justify-between text-sm">
        <span>👋 <b>{me.name}</b> · {team?.emoji} {team?.name}</span>
        <button className="text-white/40 text-xs" onClick={() => { localStorage.removeItem(ME_KEY); setMe(null); }}>switch</button>
      </div>

      {!isBattle || phase === 'idle' ? (
        <div className="card p-8 text-center animate-pop">
          <div className="text-6xl mb-3 animate-bounce">👀</div>
          <h3 className="font-display text-2xl text-neon">Eyes on the big screen!</h3>
          <p className="text-white/60 mt-2">Your phone lights up when it’s time to write a caption or vote.</p>
        </div>
      ) : phase === 'write' ? (
        <div className="card p-5 space-y-3 animate-pop">
          <p className="flex items-center gap-2 font-display text-neon"><PenLine size={18} /> WRITE YOUR CAPTION</p>
          <p className="text-white/80 whitespace-pre-line">{q.prompt}</p>
          {q.image && <img src={q.image} alt="" className="rounded-xl max-h-48 mx-auto" />}
          <textarea className="input min-h-[90px] text-lg" maxLength={120} value={text} onChange={(e) => setText(e.target.value)} placeholder="Make it funny…" />
          <button className="btn-gold w-full py-3" disabled={!text.trim() || busy} onClick={async () => {
            setBusy(true);
            await store.put(LIVE.captions, { id: myCaption?.id || uid(), qid: q.id, playerId: me.id, playerName: me.name, teamId: me.teamId, text: text.trim(), order: myCaption?.order ?? Math.random() });
            setBusy(false);
          }}>{busy ? <Loader2 className="animate-spin" /> : <Send size={18} />}{myCaption ? 'Update caption' : 'Submit caption'}</button>
          {myCaption && <p className="text-teal-300 text-sm text-center flex items-center justify-center gap-1"><CheckCircle2 size={16} /> Submitted! You can still edit until voting starts.</p>}
        </div>
      ) : phase === 'vote' ? (
        <div className="card p-5 space-y-3 animate-pop">
          <p className="flex items-center gap-2 font-display text-neon"><Vote size={18} /> VOTE FOR THE FUNNIEST</p>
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
