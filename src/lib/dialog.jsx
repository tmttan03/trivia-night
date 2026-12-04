import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, HelpCircle, Info } from 'lucide-react';

/**
 * Promise-based in-app dialogs (replacements for window.alert / confirm / prompt).
 *   await uiConfirm('Delete this?')                          → true | false
 *   await uiConfirm({ title, message, danger, okText })
 *   await uiAlert('Saved!')
 *   await uiPrompt({ title, message, placeholder, type })   → string | null
 */
let push = null;
const queue = [];
const open = (d) => new Promise((resolve) => { const item = { ...d, resolve }; push ? push(item) : queue.push(item); });
const norm = (x) => (typeof x === 'string' ? { message: x } : x || {});
const guessDanger = (m = '') => /delete|remove|kick|permanent|reset|wipe|replace/i.test(m);

export const uiConfirm = (x) => { const o = norm(x); return open({ kind: 'confirm', danger: o.danger ?? guessDanger(`${o.title} ${o.message}`), ...o }); };
export const uiAlert = (x) => open({ kind: 'alert', ...norm(x) });
export const uiPrompt = (x, placeholder) => open({ kind: 'prompt', ...norm(x), ...(placeholder ? { placeholder } : {}) });

export function DialogHost() {
  const [items, setItems] = useState([]);
  const [value, setValue] = useState('');
  const inputRef = useRef();
  useEffect(() => {
    push = (item) => setItems((l) => [...l, item]);
    if (queue.length) setItems(queue.splice(0));
    return () => { push = null; };
  }, []);
  const d = items[0];
  useEffect(() => { setValue(d?.defaultValue || ''); setTimeout(() => inputRef.current?.focus(), 50); }, [d]);
  if (!d) return null;

  const close = (result) => { d.resolve(result); setItems((l) => l.slice(1)); };
  const ok = () => close(d.kind === 'prompt' ? value : d.kind === 'confirm' ? true : undefined);
  const cancel = () => close(d.kind === 'prompt' ? null : d.kind === 'confirm' ? false : undefined);
  const Icon = d.danger ? AlertTriangle : d.kind === 'alert' ? Info : HelpCircle;
  const title = d.title || (d.kind === 'alert' ? 'Heads up' : d.kind === 'prompt' ? 'Enter a value' : d.danger ? 'Are you sure?' : 'Please confirm');

  return (
    <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm grid place-items-center p-4" onMouseDown={(e) => e.target === e.currentTarget && cancel()}
      onKeyDown={(e) => { if (e.key === 'Escape') cancel(); if (e.key === 'Enter' && d.kind !== 'prompt') ok(); }}>
      <div role="dialog" aria-modal="true" className={`card w-full max-w-md p-6 animate-pop border-2 ${d.danger ? 'border-rose-500/60' : 'border-electric/50'}`}>
        <div className="flex items-start gap-4">
          <div className={`shrink-0 w-12 h-12 rounded-2xl grid place-items-center ${d.danger ? 'bg-rose-500/20 text-rose-300' : 'bg-electric/20 text-neon'}`}><Icon /></div>
          <div className="flex-1 min-w-0">
            <h3 className="font-display text-xl">{title}</h3>
            {d.message && <p className="text-white/75 mt-2 whitespace-pre-line">{d.message}</p>}
          </div>
        </div>
        {d.kind === 'prompt' && (
          <form onSubmit={(e) => { e.preventDefault(); ok(); }}>
            <input ref={inputRef} type={d.type || 'text'} className="input mt-4 text-lg" value={value} placeholder={d.placeholder || ''} onChange={(e) => setValue(e.target.value)} />
          </form>
        )}
        <div className="flex justify-end gap-2 mt-6">
          {d.kind !== 'alert' && <button className="btn-ghost" onClick={cancel}>{d.cancelText || 'Cancel'}</button>}
          <button autoFocus={d.kind !== 'prompt'} className={d.danger ? 'btn-danger' : 'btn-gold'} onClick={ok}>{d.okText || (d.kind === 'alert' ? 'OK' : d.danger ? 'Yes, do it' : 'Confirm')}</button>
        </div>
      </div>
    </div>
  );
}
