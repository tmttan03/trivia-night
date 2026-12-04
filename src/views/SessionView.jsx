import { uiAlert, uiPrompt } from '../lib/dialog.jsx';
import React, { useState } from 'react';
import { KeyRound, Loader2, Plus, Sparkles } from 'lucide-react';
import { openSession, newCode, mySessions, rememberSession, sessionExists, deleteSession, HOST_PIN, isShared } from '../lib/storage.js';

export default function SessionView() {
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [template, setTemplate] = useState('halosoft');
  const [pin, setPin] = useState('');
  const [mine, setMine] = useState(mySessions);

  const join = async (e) => {
    e.preventDefault(); setErr('');
    const c = code.trim().toUpperCase();
    if (!c) return;
    setBusy(true);
    try {
      if (!(await sessionExists(c))) { setErr(`No session “${c}” found. Check the code with your host.`); setBusy(false); return; }
    } catch { /* offline check failed — just try */ }
    openSession(c);
  };
  const create = async () => {
    if (pin !== HOST_PIN) return setErr('Wrong host PIN.');
    const c = newCode();
    rememberSession({ code: c, name: name.trim() || 'Trivia Night', template, createdAt: Date.now() });
    sessionStorage.setItem('host-ok', '1');
    openSession(c, { init: template, name: name.trim() || 'Trivia Night' });
  };

  return (
    <div className="min-h-[calc(100vh-64px)] grid place-items-center px-4 py-10">
      <div className="w-full max-w-4xl grid md:grid-cols-2 gap-6">
        <form onSubmit={join} className="card p-8 space-y-4 animate-pop">
          <KeyRound className="text-neon" size={40} />
          <h1 className="font-display text-4xl neon-title">Enter Game Code</h1>
          <p className="text-white/60">Your host shared a code (or a link). Type it here to join your group’s game.</p>
          <input autoFocus className="input text-center font-display text-4xl tracking-[0.3em] uppercase py-4" maxLength={20} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABC123" />
          {err && !creating && <p className="text-rose-400 text-sm">{err}</p>}
          <button className="btn-gold w-full py-3 text-lg" disabled={busy || !code.trim()}>{busy ? <Loader2 className="animate-spin" /> : 'Join 🚀'}</button>
          {!isShared && <p className="text-xs text-white/40">Demo mode: sessions live in this browser only.</p>}
        </form>

        <div className="card p-8 space-y-4 animate-pop" style={{ animationDelay: '.1s' }}>
          <Sparkles className="text-teal-300" size={40} />
          <h2 className="font-display text-3xl text-teal-300">Host a Session</h2>
          {!creating ? (
            <>
              <p className="text-white/60">Each session has its own code, submissions, questions, teams and scores, so you can reuse the app for any group.</p>
              <button className="btn-teal w-full" onClick={() => setCreating(true)}><Plus size={18} /> Create new session</button>
              {mine.length > 0 && (
                <div className="pt-2">
                  <p className="label">My sessions on this device</p>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {mine.map((s) => (
                      <div key={s.code} className="flex gap-2">
                        <button onClick={() => openSession(s.code)} className="flex-1 btn-ghost justify-between text-sm">
                          <span>{s.name}</span><span className="font-mono text-neon">{s.code}</span>
                        </button>
                        <button title="Delete session" className="btn-ghost px-3 text-rose-300" onClick={async () => {
                          if ((await uiPrompt({ title: 'Delete session?', message: `This permanently deletes “${s.name}” (${s.code}) and all its data.\nEnter the host PIN to confirm.`, type: 'password', placeholder: '••••', danger: true, okText: 'Delete forever' })) !== HOST_PIN) return;
                          try { await deleteSession(s.code); setMine(mySessions()); } catch (e) { (await uiAlert(`Could not delete: ${e.message}`)); }
                        }}>🗑️</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div><label className="label">Session name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Halosoft PH Christmas 2026" /></div>
              <div><label className="label">Starting questions</label>
                <div className="grid gap-2">
                  {[['halosoft', '🏆 Halosoft PH pack', 'Warm-ups + Halosoft lore, memes, inside jokes & party games'], ['generic', '🌏 Generic pack', 'Warm-ups + party games only. Great for any other group']].map(([k, l, d]) => (
                    <button key={k} type="button" onClick={() => setTemplate(k)} className={`text-left rounded-xl p-3 border-2 ${template === k ? 'border-neon bg-neon/10' : 'border-white/10 bg-black/20'}`}>
                      <p className="font-bold">{l}</p><p className="text-xs text-white/60">{d}</p>
                    </button>
                  ))}
                </div>
              </div>
              <div><label className="label">Host PIN</label><input type="password" inputMode="numeric" className="input" value={pin} onChange={(e) => setPin(e.target.value)} placeholder="••••" /></div>
              {err && <p className="text-rose-400 text-sm">{err}</p>}
              <div className="flex gap-2">
                <button className="btn-ghost" onClick={() => { setCreating(false); setErr(''); }}>Back</button>
                <button className="btn-gold flex-1" onClick={create}>Create & get code ✨</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
