import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Modal } from './ui.jsx';
import { store } from '../lib/storage.js';

const V = 280; // editor viewport (square, CSS px)
const OUT = 480; // saved image size (square, px)

// Stable but meaningless order so the host can't tell who sent which photo
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

/** Host tool: crop / zoom each baby photo without seeing whose it is. */
export default function PhotoAdjuster({ open, onClose, subs, config, saveConfig }) {
  const photos = useMemo(() => subs.filter((s) => s.photo).sort((a, b) => hash(a.id) - hash(b.id)), [subs]);
  const [sel, setSel] = useState(null); // submission id

  return (
    <Modal open={open} onClose={() => { setSel(null); onClose(); }} title="👶 Adjust baby photos">
      {sel
        ? <Editor key={sel} sub={photos.find((s) => s.id === sel)} n={photos.findIndex((s) => s.id === sel) + 1} config={config} saveConfig={saveConfig} onDone={() => setSel(null)} />
        : <div>
          <p className="text-sm text-white/60 mb-3">Names are hidden. Tap a photo to zoom in or move it, so players only see the part you want them to guess from. Changes also update a game you already built.</p>
          {photos.length === 0 ? <p className="text-white/50">No baby photos submitted yet.</p> : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {photos.map((s, i) => (
                <button key={s.id} type="button" onClick={() => setSel(s.id)} className="flex flex-col items-center gap-1 group">
                  <img src={s.photo} alt={`Photo ${i + 1}`} className="w-20 h-20 rounded-2xl object-cover border-2 border-white/20 group-hover:border-neon" />
                  <span className="text-xs text-white/60">Photo {i + 1}{s.photoOriginal ? ' ✂️' : ''}</span>
                </button>
              ))}
            </div>
          )}
        </div>}
    </Modal>
  );
}

function Editor({ sub, n, config, saveConfig, onDone }) {
  const src = sub.photoOriginal || sub.photo;
  const [img, setImg] = useState(null);
  const [zoom, setZoom] = useState(sub.photoCrop?.zoom || 1);
  const [off, setOff] = useState(sub.photoCrop ? { x: sub.photoCrop.x, y: sub.photoCrop.y } : null);
  const [saving, setSaving] = useState(false);
  const drag = useRef(null);

  useEffect(() => { loadImg(src).then(setImg).catch(() => setImg(null)); }, [src]);

  const base = img ? V / Math.min(img.width, img.height) : 1;
  const scale = base * zoom;
  const w = img ? img.width * scale : V;
  const h = img ? img.height * scale : V;
  const clamp = (o) => ({ x: Math.min(0, Math.max(V - w, o.x)), y: Math.min(0, Math.max(V - h, o.y)) });
  const pos = clamp(off || { x: (V - w) / 2, y: (V - h) / 2 });

  // Zoom around the centre of the frame
  const changeZoom = (z) => {
    const cx = (V / 2 - pos.x) / scale; const cy = (V / 2 - pos.y) / scale;
    const ns = base * z;
    setZoom(z); setOff({ x: V / 2 - cx * ns, y: V / 2 - cy * ns });
  };

  const onDown = (e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y }; };
  const onMove = (e) => { const d = drag.current; if (d) setOff(clamp({ x: d.x + e.clientX - d.px, y: d.y + e.clientY - d.py })); };
  const onUp = () => { drag.current = null; };

  // Swap the photo everywhere it appears in the built game, so a lineup that's ready picks up the change
  const swapInRounds = async (from, to) => {
    if (!config.rounds.some((q) => q.items?.some((it) => it.photo === from) || q.photo === from)) return;
    await saveConfig({
      ...config,
      rounds: config.rounds.map((q) => ({
        ...q,
        ...(q.photo === from ? { photo: to } : {}),
        ...(q.items ? { items: q.items.map((it) => (it.photo === from ? { ...it, photo: to } : it)) } : {}),
      })),
    });
  };

  const save = async () => {
    if (!img) return;
    setSaving(true);
    // Rasterize first: browsers crop SVG sources (like the demo photos) in the wrong coordinate space
    const k = Math.max(1, (OUT * zoom) / Math.min(img.width, img.height));
    const full = document.createElement('canvas'); full.width = Math.round(img.width * k); full.height = Math.round(img.height * k);
    full.getContext('2d').drawImage(img, 0, 0, full.width, full.height);
    const c = document.createElement('canvas'); c.width = OUT; c.height = OUT;
    c.getContext('2d').drawImage(full, (-pos.x / scale) * k, (-pos.y / scale) * k, (V / scale) * k, (V / scale) * k, 0, 0, OUT, OUT);
    const type = c.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
    const photo = c.toDataURL(type, 0.85);
    const old = sub.photo;
    await store.saveSubmission({ ...sub, photo, photoOriginal: src, photoCrop: { zoom, x: pos.x, y: pos.y } });
    await swapInRounds(old, photo);
    setSaving(false); onDone();
  };

  const reset = async () => {
    if (!sub.photoOriginal) { setZoom(1); setOff(null); return; }
    setSaving(true);
    const { photoOriginal, photoCrop, ...rest } = sub;
    await store.saveSubmission({ ...rest, photo: photoOriginal });
    await swapInRounds(sub.photo, photoOriginal);
    setSaving(false); onDone();
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-white/60">Photo {n}: drag to move, use the slider to zoom. Players see what's inside the frame.</p>
      <div className="mx-auto relative overflow-hidden rounded-full border-4 border-neon bg-black touch-none select-none cursor-grab active:cursor-grabbing"
        style={{ width: V, height: V }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        {img
          ? <img src={src} alt="" draggable={false} className="absolute max-w-none pointer-events-none" style={{ left: pos.x, top: pos.y, width: w, height: h }} />
          : <div className="w-full h-full grid place-items-center text-white/40">Loading…</div>}
      </div>
      <label className="flex items-center gap-3 text-sm">🔍
        <input type="range" min="1" max="5" step="0.05" value={zoom} onChange={(e) => changeZoom(Number(e.target.value))} className="flex-1" />
        <span className="w-12 text-right">{zoom.toFixed(1)}×</span>
      </label>
      <div className="flex gap-2">
        <button className="btn-ghost" onClick={onDone} disabled={saving}>Back</button>
        <button className="btn-ghost" onClick={reset} disabled={saving}><RotateCcw size={14} /> {sub.photoOriginal ? 'Restore original' : 'Reset'}</button>
        <button className="btn-gold flex-1" onClick={save} disabled={saving || !img}>{saving ? 'Saving…' : 'Save'}</button>
      </div>
    </div>
  );
}
