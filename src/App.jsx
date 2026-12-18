import { uiConfirm } from './lib/dialog.jsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Gamepad2, HelpCircle, Mic2, Send, Settings2, Tv } from 'lucide-react';
import { store, isShared, hasSession, GAME_ID, leaveSession, DB_ERROR_EVENT } from './lib/storage.js';
import SessionView from './views/SessionView.jsx';
import { DialogHost } from './lib/dialog.jsx';
import { configFor, defaultConfig, PARTY_PACK, PH_LORE, PH_LORE_2, PH_LORE_3, PH_LORE_4, PH_LORE_5 } from './data/seed.js';
import { PinGate } from './components/ui.jsx';
import SubmitView from './views/SubmitView.jsx';
import HostView from './views/HostView.jsx';
import StageView from './views/StageView.jsx';
import PlayView from './views/PlayView.jsx';
import HowToView from './views/HowToView.jsx';

const VIEWS = [['how', 'How to Play', HelpCircle], ['submit', 'Submit', Send], ['play', 'Play', Gamepad2], ['host', 'Host Forge', Settings2], ['stage', 'Live Stage', Tv]];
const hashView = () => location.hash.slice(1).split('?')[0];
const fromHash = () => (VIEWS.some(([k]) => k === hashView()) ? hashView() : 'submit');

export default function App() {
  const [view, setView] = useState(fromHash);
  const [subs, setSubs] = useState([]);
  const [remoteConfig, setRemoteConfig] = useState(undefined);
  const fallback = useMemo(defaultConfig, []);
  const config = remoteConfig ? { ...fallback, ...remoteConfig, settings: { ...fallback.settings, ...remoteConfig.settings } } : fallback;

  // Ignore an older copy of the config that arrives right after we saved a newer one
  // (a slow refresh could otherwise roll the stage back a step and the next save would keep the old state).
  const lastSave = useRef({ rev: 0, at: 0 });
  const onRemoteConfig = (cfg) => {
    const { rev, at } = lastSave.current;
    if (cfg && (cfg.rev || 0) < rev && Date.now() - at < 4000) return;
    setRemoteConfig(cfg);
  };
  useEffect(() => (hasSession ? store.subscribe(setSubs, onRemoteConfig) : undefined), []);
  useEffect(() => { const h = () => setView(fromHash()); window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h); }, []);
  // One-time migration: add the PH team lore pack to games created before it existed
  useEffect(() => {
    if (remoteConfig === null && hasSession) {
      // Brand-new session: seed it from the chosen template (?init=halosoft|generic)
      const p = new URLSearchParams(location.search);
      if (p.get('init')) {
        store.saveConfig(configFor(p.get('init'), p.get('name') || ''));
        history.replaceState(null, '', `${location.pathname}?s=${GAME_ID}#host`);
        setView('host');
      }
      return;
    }
    if (!remoteConfig || remoteConfig.template === 'generic') return;
    const packs = { ph1: PH_LORE, ph2: PH_LORE_2, ph3: PH_LORE_3, ph4: PH_LORE_4, ph5: PH_LORE_5 };
    const missing = Object.keys(packs).filter((k) => !remoteConfig.packs?.[k]);
    const fixCaption = !remoteConfig.packs?.ph4c;
    if (fixCaption) {
      const fix = (q) => (q.prompt?.startsWith('🎭 MATT MOOD METER') ? { ...q, mode: 'caption', options: [], answer: '', hideImage: false, points: 0 } : q);
      store.saveConfig({ ...remoteConfig, lore: [...(remoteConfig.lore || []), ...missing.flatMap((k) => packs[k])].map(fix), rounds: (remoteConfig.rounds || []).map(fix), packs: { ...remoteConfig.packs, ...Object.fromEntries(missing.map((k) => [k, true])), ph4c: true } });
      return;
    }
    if (!remoteConfig.packs?.ph6) {
      store.saveConfig({ ...remoteConfig, custom: [...(remoteConfig.custom || []), ...PARTY_PACK], packs: { ...remoteConfig.packs, ph6: true } });
      return;
    }
    if (missing.length) store.saveConfig({ ...remoteConfig, lore: [...(remoteConfig.lore || []), ...missing.flatMap((k) => packs[k])], packs: { ...remoteConfig.packs, ...Object.fromEntries(missing.map((k) => [k, true])) } });
  }, [remoteConfig]);
  const [dbError, setDbError] = useState('');
  useEffect(() => { const h = (e) => setDbError(e.detail); window.addEventListener(DB_ERROR_EVENT, h); return () => window.removeEventListener(DB_ERROR_EVENT, h); }, []);
  const nav = (v) => { location.hash = v; setView(v); };
  const saveConfig = (c) => {
    const next = { ...c, rev: Math.max(Date.now(), (c.rev || 0) + 1) };
    lastSave.current = { rev: next.rev, at: Date.now() };
    setRemoteConfig(next); return store.saveConfig(next);
  };

  return (
    <div className="min-h-screen bg-stage">
      <DialogHost />
      <header className="h-16 px-4 flex items-center justify-between border-b border-white/10 bg-night/70 backdrop-blur sticky top-0 z-30">
        <button onClick={() => nav('submit')} className="flex items-center gap-2">
          <Mic2 className="text-neon" />
          <span className="font-display text-lg sm:text-xl neon-title">Trivia Night</span>{config.sessionName && <span className="hidden md:inline text-xs text-white/50 ml-1">· {config.sessionName}</span>}
        </button>
        <nav className="flex gap-1">
          {VIEWS.map(([k, l, I]) => (
            <button key={k} onClick={() => nav(k)} className={`btn px-3 py-1.5 text-sm ${view === k ? 'bg-electric text-white' : 'text-white/60 hover:bg-white/10'}`}>
              <I size={16} /><span className="hidden sm:inline">{l}</span>
            </button>
          ))}
          {hasSession && (
            <button onClick={async () => (await uiConfirm(`Leave session ${GAME_ID}?`)) && leaveSession()} title="Session code: click to switch"
              className="self-center ml-2 rounded-full bg-neon/15 border border-neon/40 px-3 py-1 font-mono text-xs text-neon">{GAME_ID}</button>
          )}
          <span title={isShared ? 'Shared storage connected' : 'Demo mode: LocalStorage only'} className={`self-center ml-2 w-2.5 h-2.5 rounded-full ${isShared ? 'bg-teal-400' : 'bg-neon'}`} />
        </nav>
      </header>
      {dbError && (
        <div className="bg-rose-700/90 text-white px-4 py-3 text-sm flex flex-wrap items-center gap-3">
          <b>⚠️ Database problem:</b>
          <span className="flex-1">{/trivia_docs|schema cache|does not exist/i.test(dbError)
            ? 'The Supabase table isn’t set up yet. Host: open Supabase → SQL Editor, paste supabase.sql from the repo and click Run, then reload this page.'
            : dbError}</span>
          <button className="underline" onClick={() => location.reload()}>Reload</button>
        </div>
      )}
      <main>
        {!hasSession ? <SessionView /> : isShared && remoteConfig === undefined ? (
          <div className="min-h-[60vh] grid place-items-center text-white/60">{dbError ? 'Can’t load the game. See the message above.' : 'Loading game…'}</div>
        ) : remoteConfig === null && !new URLSearchParams(location.search).get('init') ? (
          <div className="min-h-[70vh] grid place-items-center p-6">
            <div className="card p-8 max-w-lg text-center space-y-4">
              <div className="text-6xl">🔌</div>
              <h2 className="font-display text-3xl text-neon">Can’t find session {GAME_ID}</h2>
              {isShared
                ? <p className="text-white/70">This code doesn’t exist. Double-check it with your host.</p>
                : <p className="text-white/70">The app is in <b className="text-neon">demo mode</b>: games only live inside the browser that created them, so other phones, browsers and profiles can’t see this one. The host needs to connect Supabase (see README) for everyone to play together.</p>}
              <button className="btn-ghost" onClick={leaveSession}>Enter a different code</button>
            </div>
          </div>
        ) : <>
        {view === 'submit' && <SubmitView count={subs.length} subs={subs} config={config} />}
        {view === 'play' && <PlayView config={config} />}
        {view === 'how' && <HowToView nav={nav} />}
        {view === 'host' && <PinGate><HostView subs={subs} config={config} saveConfig={saveConfig} goStage={() => nav('stage')} /></PinGate>}
        {view === 'stage' && <PinGate title="Live Stage"><StageView config={config} saveConfig={saveConfig} /></PinGate>}
        </>}
      </main>
    </div>
  );
}
