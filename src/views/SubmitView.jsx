import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2, Send, Sparkles, Users } from 'lucide-react';
import { compressImage, fmtKB } from '../lib/image.js';
import { store, uid, GAME_ID, sessionUrl } from '../lib/storage.js';

const MINE_KEY = `trivia-mysubs:${GAME_ID}`;
const myIds = () => { try { return JSON.parse(localStorage.getItem(MINE_KEY)) || []; } catch { return []; } };
const rememberMine = (id) => localStorage.setItem(MINE_KEY, JSON.stringify([...new Set([id, ...myIds()])]));
import { DEMO_TEAMMATES } from '../data/seed.js';

const empty = { email: '', memes: [], coffee: '', firstDay: '', guilty: '', dreamTrip: '', emojis: '', ownQ: '', ownA: '', ownW1: '', ownW2: '', ownW3: '', fullName: '', nickname: '', team: '', heightCm: '', birthdate: '', shareAge: false, photo: '', weird: '', memory: '', fact: '', lie: '' };
const REQUIRED = [
  ['weird', '😂 Weirdest or funniest experience at Halosoft PH', 'That time the client meeting…'],
  ['memory', '💛 Favorite memory or “good times” moment with the team', 'The night we shipped…'],
  ['fact', '🤯 A surprising TRUE fact or hidden talent', 'I can…'],
  ['lie', '🤥 A believable LIE about yourself (for Two Truths & One Lie)', 'Make it sound legit!'],
  ['coffee', '☕ Your go-to coffee / drink order', 'Iced Spanish latte, less sweet, oat milk'],
];
const OPTIONAL = [
  ['firstDay', '🚪 Your first-day (or first-week) story at Halosoft', 'I joined my first standup and…'],
  ['guilty', '🙈 Your guilty pleasure (song, show, snack…)', 'Rewatching K-dramas at 2 AM'],
  ['dreamTrip', '✈️ Dream travel destination & why', 'Hokkaido in winter — snow + ramen'],
  ['emojis', '🔮 Describe yourself in exactly 3 emojis', '☕🥾🐛'],
];

export default function SubmitView({ count, subs = [], config }) {
  const [f, setF] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [savedId, setSavedId] = useState(null);
  const [mineList, setMineList] = useState(myIds);
  const locked = config?.settings?.submissionsOpen === false;
  // #submit?edit=ID opens an entry for editing (link shown after submitting, works on any device)
  useEffect(() => {
    const id = new URLSearchParams(location.hash.split('?')[1] || '').get('edit');
    if (id) { rememberMine(id); setMineList(myIds()); }
  }, []);
  const mySubs = subs.filter((s) => mineList.includes(s.id));
  const startEdit = (s) => { setF({ ...empty, ...s, memes: s.memes || [] }); setEditId(s.id); setDone(false); window.scrollTo(0, 0); };
  const [busy, setBusy] = useState(false);
  const [imgInfo, setImgInfo] = useState('');
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const onMemes = async (e) => {
    const files = [...(e.target.files || [])].slice(0, 3 - f.memes.length);
    const out = [];
    for (const file of files) { try { out.push((await compressImage(file, 150 * 1024)).dataUrl); } catch {} }
    setF((p) => ({ ...p, memes: [...p.memes, ...out].slice(0, 3) }));
    e.target.value = '';
  };

  const onPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgInfo('Compressing…');
    try {
      const { dataUrl, size } = await compressImage(file);
      setF((p) => ({ ...p, photo: dataUrl }));
      setImgInfo(`${fmtKB(file.size)} → ${fmtKB(size)} ✨`);
    } catch { setImgInfo('Could not read that image — try a JPG or PNG.'); }
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!f.fullName.trim() || !f.nickname.trim()) return setErr('Name and nickname are required.');
    const missing = REQUIRED.filter(([k]) => !f[k]?.trim()).map(([, l]) => l.replace(/^\S+\s/, ''));
    if (missing.length) return setErr(`Please answer the required questions: ${missing.join(' · ')}`);
    if (f.ownQ.trim() && !f.ownA.trim()) return setErr('Your own trivia question needs a correct answer.');
    setBusy(true);
    try {
      const id = editId || uid();
      const prev = subs.find((s) => s.id === id);
      await store.saveSubmission({ ...f, id, createdAt: prev?.createdAt || Date.now(), updatedAt: Date.now() });
      rememberMine(id); setMineList(myIds()); setSavedId(id);
      setDone(true); setF(empty); setEditId(null); setImgInfo('');
    } catch (ex) { setErr(ex.message || 'Save failed.'); }
    setBusy(false);
  };

  const loadDemo = async () => {
    setBusy(true);
    for (const t of DEMO_TEAMMATES) await store.saveSubmission({ ...t, id: uid(), createdAt: Date.now(), demo: true });
    setBusy(false); setDone(true);
  };

  if (locked) return (
    <div className="max-w-xl mx-auto p-6 mt-10 text-center animate-pop card">
      <div className="text-7xl mb-3">🔒</div>
      <h2 className="font-display text-3xl neon-title mb-2">Submissions are closed</h2>
      <p className="text-white/70">Trivia night has started, so answers are locked in. Grab your phone and join the game!</p>
      <a className="btn-gold mt-6" href="#play">🎮 Go to Play</a>
    </div>
  );

  if (done) {
    const link = savedId ? sessionUrl('submit', `?edit=${savedId}`) : '';
    return (
      <div className="max-w-md mx-auto p-6 text-center animate-pop">
        <CheckCircle2 className="mx-auto text-teal-300 mb-4" size={72} />
        <h2 className="font-display text-3xl neon-title mb-2">Salamat!</h2>
        <p className="text-white/70 mb-6">Your secrets are safe with the host… until Trivia Night. 🤫 You can change your answers any time before the game starts.</p>
        <div className="flex flex-col gap-2">
          {savedId && subs.find((s) => s.id === savedId) && <button className="btn-gold" onClick={() => startEdit(subs.find((s) => s.id === savedId))}>✏️ Edit my answers</button>}
          {link && (() => {
            const saved = subs.find((s) => s.id === savedId);
            const mail = `mailto:${encodeURIComponent(saved?.email || '')}?subject=${encodeURIComponent('My Trivia Night answers (edit link)')}&body=${encodeURIComponent(`Hi${saved?.nickname ? ` ${saved.nickname}` : ''}!\n\nHere's the link to view or edit your Trivia Night answers (session ${GAME_ID}). It works until the game starts:\n\n${link}\n\nKeep it secret: anyone with this link can edit your answers. 🤫`)}`;
            return (<>
              <a className="btn-teal text-sm" href={mail}>📧 Email me my edit link</a>
              <button className="btn-ghost text-sm" onClick={() => navigator.clipboard.writeText(link)}>🔗 Copy my edit link</button>
            </>);
          })()}
          <button className="btn-ghost text-sm" onClick={() => { setDone(false); setF(empty); setEditId(null); }}>Submit another entry</button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 py-6 lg:py-10">
      <div className="grid lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* LEFT COLUMN — sticky on desktop */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-5 lg:sticky lg:top-24">
      {mySubs.length > 0 && !editId && (
        <div className="card p-4 border-neon/50 space-y-2 animate-pop">
          <p className="font-bold text-neon">✅ You already submitted</p>
          {mySubs.map((s) => (
            <button key={s.id} type="button" onClick={() => startEdit(s)} className="btn-ghost w-full justify-between text-sm">
              <span>{s.nickname || s.fullName}</span><span className="text-neon">✏️ Edit my answers</span>
            </button>
          ))}
          <p className="text-xs text-white/50">Or fill the form below to add a new entry.</p>
        </div>
      )}
      {editId && (
        <div className="card p-4 border-electric/60 flex items-center gap-3 animate-pop">
          <span className="flex-1">✏️ <b>Editing your answers</b> · save to update</span>
          <button type="button" className="btn-ghost text-sm" onClick={() => { setEditId(null); setF(empty); }}>Cancel</button>
        </div>
      )}
      <div className="text-center lg:text-left">
        <h2 className="font-display text-4xl sm:text-5xl xl:text-6xl neon-title leading-tight">Submit Your Secrets</h2>
        <p className="text-white/60 mt-1">Your answers become tonight’s questions. Be weird. Be honest. Be sneaky.</p>
        <p className="text-xs text-teal-300 mt-2 inline-flex items-center gap-1"><Users size={14} /> {count} teammate{count === 1 ? '' : 's'} submitted so far</p>
        <div className="mt-4">
          <div className="flex justify-between text-xs text-white/60 mb-1"><span>Big 5 progress</span><span>{REQUIRED.filter(([k]) => f[k]?.trim()).length}/5 required · {OPTIONAL.filter(([k]) => f[k]?.trim()).length + (f.ownQ?.trim() ? 1 : 0)}/5 bonus</span></div>
          <div className="h-3 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-gradient-to-r from-electric via-neon to-teal-300 transition-all duration-500" style={{ width: `${(REQUIRED.filter(([k]) => f[k]?.trim()).length / 5) * 100}%` }} /></div>
        </div>
      </div>

      <div className="card p-5 space-y-3">
        <div><label className="label">Full name *</label><input className="input" value={f.fullName} onChange={set('fullName')} placeholder="Juan Dela Cruz" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Nickname / Display *</label><input className="input" value={f.nickname} onChange={set('nickname')} placeholder="Juanito" /></div>
          <div><label className="label">Team / Department</label><input className="input" value={f.team} onChange={set('team')} placeholder="Backend" /></div>
        </div>
        <div><label className="label">📧 Email (optional): to keep your edit link</label><input type="email" className="input" value={f.email} onChange={set('email')} placeholder="you@halosoft.com" /></div>
        <div><label className="label">📏 Height (cm) — for the “Who’s the Tallest?” round</label><input type="number" min="100" max="230" className="input" value={f.heightCm} onChange={set('heightCm')} placeholder="e.g. 168  (5'6&quot; ≈ 168 cm)" /></div>
        <div><label className="label">🎂 Birthday (optional)</label><input type="date" className="input" value={f.birthdate} onChange={set('birthdate')} />
          <label className="flex items-start gap-2 mt-2 text-sm text-white/70 cursor-pointer">
            <input type="checkbox" className="mt-1 accent-yellow-400" checked={f.shareAge} onChange={(e) => setF({ ...f, shareAge: e.target.checked })} />
            <span>It’s okay to use my <b>age</b> in a “Guess the Age” question. <span className="text-white/40">(Unchecked = only your birthday month/day is used.)</span></span>
          </label></div>
      </div>

      <div className="card p-5 flex items-center gap-5">
        <button type="button" onClick={() => fileRef.current.click()}
          className="shrink-0 w-28 h-28 lg:w-36 lg:h-36 rounded-full border-4 border-dashed border-neon/60 overflow-hidden grid place-items-center bg-black/30 hover:border-neon transition animate-glow">
          {f.photo ? <img src={f.photo} alt="preview" className="w-full h-full object-cover" /> : <Camera className="text-neon" size={36} />}
        </button>
        <div>
          <h3 className="font-display text-xl text-neon">Sino ’To? 👶</h3>
          <p className="text-sm text-white/60">Upload your cutest baby photo. It’s auto-compressed on your device (&lt;200 KB).</p>
          {imgInfo && <p className="text-xs text-teal-300 mt-1">{imgInfo}</p>}
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPhoto} />
        </div>
      </div>

        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-5">
          <div className="grid xl:grid-cols-2 gap-5">
      <div className="card p-5 lg:p-6 space-y-4 h-full">
        <h3 className="font-display text-lg text-neon">The Big 5 <span className="text-xs text-white/50 font-body">· required</span></h3>
        {REQUIRED.map(([k, label, ph], i) => (
          <div key={k}><label className="label normal-case text-sm tracking-normal">{i + 1}. {label} <span className="text-rose-400">*</span></label>
            <textarea className="input min-h-[64px]" value={f[k]} onChange={set(k)} placeholder={ph} /></div>
        ))}
      </div>

      <div className="card p-5 lg:p-6 space-y-4 h-full">
        <h3 className="font-display text-lg text-teal-300">Bonus Round <span className="text-xs text-white/50 font-body">· optional, but more answers = more questions about YOU</span></h3>
        {OPTIONAL.map(([k, label, ph], i) => (
          <div key={k}><label className="label normal-case text-sm tracking-normal">{i + 6}. {label}</label>
            <textarea className="input min-h-[56px]" value={f[k]} onChange={set(k)} placeholder={ph} /></div>
        ))}
        <div className="rounded-xl border border-electric/40 bg-electric/10 p-4 space-y-2">
          <label className="label normal-case text-sm tracking-normal">10. 🧠 Write your OWN trivia question about yourself!</label>
          <input className="input" value={f.ownQ} onChange={set('ownQ')} placeholder="e.g. What was my first ever programming language?" />
          <input className="input border-teal-400/50" value={f.ownA} onChange={set('ownA')} placeholder="✔ Correct answer (e.g. Visual Basic)" />
          <div className="grid grid-cols-3 gap-2">
            {['ownW1', 'ownW2', 'ownW3'].map((k, i) => <input key={k} className="input" value={f[k]} onChange={set(k)} placeholder={`✘ Wrong ${i + 1}`} />)}
          </div>
          <p className="text-xs text-white/40">Add 3 wrong choices for multiple choice, or leave them blank for an open-answer question.</p>
        </div>
      </div>

          </div>
      <div className="rounded-3xl p-[2px] bg-gradient-to-r from-electric via-neon to-teal-300 shadow-2xl shadow-electric/30">
        <div className="rounded-3xl bg-panel p-5 lg:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-3xl lg:text-4xl neon-title">🎤 Caption It!</h3>
              <p className="text-white/80 mt-1 lg:text-lg">Upload funny screenshots or memes. The whole team writes captions live on their phones and votes for the best one!</p>
            </div>
            <span className="rounded-full bg-neon text-black font-bold px-4 py-1 text-sm">{f.memes.length}/3 memes · optional</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => f.memes[i] ? (
              <div key={i} className="relative aspect-video rounded-2xl overflow-hidden border-4 border-electric bg-black animate-pop">
                <img src={f.memes[i]} alt="" className="w-full h-full object-contain" />
                <button type="button" onClick={() => setF((p) => ({ ...p, memes: p.memes.filter((_, j) => j !== i) }))}
                  className="absolute top-2 right-2 btn-danger px-3 py-1 text-sm">✕ Remove</button>
              </div>
            ) : (
              <label key={i} className={`aspect-video rounded-2xl border-4 border-dashed grid place-items-center text-center cursor-pointer transition
                ${i === f.memes.length ? 'border-neon/80 bg-neon/10 hover:bg-neon/20 animate-glow' : 'border-white/15 bg-white/5 hover:border-white/40'}`}>
                <div>
                  <div className="text-5xl mb-1">😂</div>
                  <p className="font-bold text-neon">Add meme #{i + 1}</p>
                  <p className="text-xs text-white/50">Tap to upload · auto-compressed</p>
                </div>
                <input type="file" accept="image/*" multiple className="hidden" onChange={onMemes} />
              </label>
            ))}
          </div>
          <p className="text-xs text-white/50 mt-3">😇 Keep it work-friendly — the host previews every meme before the game.</p>
        </div>
      </div>

      <div className="lg:sticky lg:bottom-4 z-10 card p-4 border-neon/40 shadow-2xl shadow-black/60 space-y-2">
      {err && <p className="text-rose-400 text-sm text-center">{err}</p>}
      <button className="btn-gold w-full text-lg py-3" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Send size={18} />} {editId ? 'Save my changes' : 'Send my secrets'}</button>
      </div>
      <div className="text-center">
        <button type="button" onClick={loadDemo} disabled={busy} className="text-xs text-white/40 hover:text-teal-300 inline-flex items-center gap-1">
          <Sparkles size={12} /> Host: Load Demo Teammates
        </button>
      </div>
        </div>
      </div>
    </form>
  );
}
