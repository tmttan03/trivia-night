import React, { useEffect, useMemo, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { HOST_PIN } from '../lib/storage.js';
import { CATEGORIES } from '../lib/generator.js';
import { compressImage } from '../lib/image.js';

export function Confetti({ fire }) {
  const pieces = useMemo(() => Array.from({ length: 140 }, (_, i) => ({
    i, left: Math.random() * 100, delay: Math.random() * 0.6, dur: 2.2 + Math.random() * 2,
    color: ['#facc15', '#a855f7', '#2dd4bf', '#f472b6', '#fff'][i % 5], size: 6 + Math.random() * 8, round: Math.random() > 0.6,
  })), [fire]);
  if (!fire) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" key={fire}>
      {pieces.map((p) => (
        <span key={p.i} className="absolute top-0 animate-fall" style={{
          left: `${p.left}%`, width: p.size, height: p.round ? p.size : p.size * 0.45, background: p.color,
          borderRadius: p.round ? '999px' : '2px', animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`,
        }} />
      ))}
    </div>
  );
}

export function CategoryBadge({ category, big }) {
  const c = CATEGORIES[category] || CATEGORIES.custom;
  return (
    <span className={`inline-flex items-center gap-2 rounded-full bg-gradient-to-r ${c.color} font-bold text-white shadow ${big ? 'px-5 py-2 text-xl' : 'px-3 py-1 text-xs'}`}>
      <span>{c.emoji}</span>{c.label}
    </span>
  );
}

export function PinGate({ children, title = 'Host Backstage' }) {
  const [ok, setOk] = useState(() => sessionStorage.getItem('host-ok') === '1');
  const [pin, setPin] = useState('');
  const [shake, setShake] = useState(false);
  useEffect(() => {
    if (pin.length === 4) {
      if (pin === HOST_PIN) { sessionStorage.setItem('host-ok', '1'); setOk(true); }
      else { setShake(true); setTimeout(() => { setShake(false); setPin(''); }, 450); }
    }
  }, [pin]);
  if (ok) return children;
  return (
    <div className="min-h-[70vh] grid place-items-center p-6">
      <div className={`card p-8 w-full max-w-xs text-center ${shake ? 'animate-bump border-rose-500' : ''}`}>
        <Lock className="mx-auto mb-3 text-neon" size={40} />
        <h2 className="font-display text-2xl mb-1">{title}</h2>
        <p className="text-white/60 text-sm mb-5">Enter the 4-digit host PIN. No peeking, mga kaibigan! 👀</p>
        <div className="flex justify-center gap-3 mb-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`w-11 h-14 rounded-xl border-2 grid place-items-center text-2xl font-bold ${pin[i] ? 'border-neon text-neon' : 'border-white/20'}`}>{pin[i] ? '●' : ''}</div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, '⌫'].map((k) => (
            <button key={k} className="btn-ghost h-12 text-lg" onClick={() => {
              if (k === 'C') setPin(''); else if (k === '⌫') setPin((p) => p.slice(0, -1)); else setPin((p) => (p + k).slice(0, 4));
            }}>{k}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 bg-black/70 grid place-items-center p-4" onClick={onClose}>
      <div className={`card p-6 w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto animate-pop`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-xl text-neon">{title}</h3>
          <button className="btn-ghost p-2" onClick={onClose}><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function QuestionEditor({ value, onChange, showRound }) {
  const q = value;
  const set = (patch) => onChange({ ...q, ...patch });
  const opts = [...(q.options || []), '', '', '', ''].slice(0, Math.max(4, q.options?.length || 0));
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Category</label>
          <select className="input" value={q.category} onChange={(e) => set({ category: e.target.value })}>
            {Object.entries(CATEGORIES).map(([k, c]) => <option key={k} value={k}>{c.emoji} {c.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Points</label>
          <input type="number" className="input" value={q.points ?? 100} onChange={(e) => set({ points: Number(e.target.value) })} />
        </div>
      </div>
      <div>
        <label className="label">Mode</label>
        <select className="input" value={q.mode || 'mc'} onChange={(e) => set({ mode: e.target.value })}>
          <option value="mc">Multiple choice / open answer (host scores)</option>
          <option value="caption">🎤 Caption battle — players write & vote on phones</option>
          <option value="oneword">💬 One-word battle — describe it in one word & vote</option>
          <option value="impostor">🕵️ Find the Impostor — secret word, one clue each, vote the faker</option>
        </select>
      </div>
      {showRound && (
        <div>
          <label className="label">Round</label>
          <select className="input" value={q.round || 3} onChange={(e) => set({ round: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((r) => <option key={r} value={r}>Round {r}</option>)}
          </select>
        </div>
      )}
      {q.mode === 'impostor' && (
        <div>
          <label className="label">Secret words: one per line, as word | hint for the impostor</label>
          <textarea className="input min-h-[110px] font-mono text-sm" placeholder={'Standup | Halosoft meetings\nPancit Canton | Team snacks'}
            value={q.wordsText ?? (q.words || []).map(([w, h]) => `${w} | ${h}`).join('\n')}
            onChange={(e) => set({ wordsText: e.target.value, words: e.target.value.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter(([w]) => w).map(([w, h]) => [w, h || 'No hint']) })} />
          <p className="text-xs text-white/50 mt-1">Leave empty to use the built-in Halosoft word list. Each round picks one at random and never repeats a word in the same game.</p>
        </div>
      )}
      <div>
        <label className="label">Question / Award title</label>
        <textarea className="input min-h-[80px]" value={q.prompt} onChange={(e) => set({ prompt: e.target.value })} />
      </div>
      <div>
        <label className="label">Choices (leave blank for open answer{q.category === 'award' ? ' / auto-fill teammate names' : ''})</label>
        <div className="grid grid-cols-2 gap-2">
          {opts.map((o, i) => (
            <input key={i} className="input" placeholder={`Choice ${String.fromCharCode(65 + i)}`} value={o}
              onChange={(e) => { const n = [...opts]; n[i] = e.target.value; set({ options: n.filter((x, j) => x || j < 4) }); }} />
          ))}
        </div>
      </div>
      <div>
        <label className="label">Correct answer</label>
        <input className="input" value={q.answer} onChange={(e) => set({ answer: e.target.value })} placeholder="Must match a choice exactly (if choices are used)" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Meme image (shown with question)</label>
          <div className="flex gap-2">
            <input className="input flex-1 min-w-0" value={q.image?.startsWith('data:') ? '(uploaded image)' : q.image || ''} onChange={(e) => set({ image: e.target.value })} placeholder="/memes/your-meme.png" />
            <label className="btn-ghost cursor-pointer text-xs whitespace-nowrap">Upload<input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const { dataUrl } = await compressImage(f, 350 * 1024); set({ image: dataUrl }); } }} /></label>
          </div>
          {q.image && <img src={q.image} alt="" className="mt-2 max-h-24 rounded" />}
        </div>
        <div><label className="label">Reveal image URL (shown on reveal)</label><input className="input" value={q.revealImage || ''} onChange={(e) => set({ revealImage: e.target.value })} placeholder="/memes/smiling-matt.png" /></div>
      </div>
      {q.image && <label className="flex gap-2 text-sm text-white/70"><input type="checkbox" checked={q.hideImage === true} onChange={(e) => set({ hideImage: e.target.checked })} /> Start meme blurred & zoomed (sharpen step by step, full view on reveal)</label>}
      <div>
        <label className="label">Reveal note / “Did you know?”</label>
        <input className="input" value={q.note || ''} onChange={(e) => set({ note: e.target.value })} />
      </div>
    </div>
  );
}

/** Blurs content (answers, photos) for the host until clicked, so the host can still play along. */
export function Spoiler({ hide, children, className = '', label = 'Tap to peek' }) {
  const [open, setOpen] = useState(false);
  if (!hide || open) return <div className={className}>{children}{hide && <button type="button" className="text-[10px] text-white/40 underline ml-1" onClick={() => setOpen(false)}>hide</button>}</div>;
  return (
    <div className={`relative cursor-pointer select-none ${className}`} onClick={() => setOpen(true)} title={label}>
      <div className="blur-md pointer-events-none" aria-hidden="true">{children}</div>
      <span className="absolute inset-0 grid place-items-center text-[11px] font-bold text-white/80"><span className="rounded-full bg-black/60 px-2 py-0.5">🙈 {label}</span></span>
    </div>
  );
}
