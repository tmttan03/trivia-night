import React, { useEffect, useMemo, useState } from 'react';
import { Gamepad2, HelpCircle, Mic2, Send, Settings2, Tv } from 'lucide-react';
import { store, isShared } from './lib/storage.js';
import { defaultConfig, PARTY_PACK, PH_LORE, PH_LORE_2, PH_LORE_3, PH_LORE_4, PH_LORE_5 } from './data/seed.js';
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

  useEffect(() => store.subscribe(setSubs, setRemoteConfig), []);
  useEffect(() => { const h = () => setView(fromHash()); window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h); }, []);
  // One-time migration: add the PH team lore pack to games created before it existed
  useEffect(() => {
    if (!remoteConfig) return;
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
  const nav = (v) => { location.hash = v; setView(v); };
  const saveConfig = (c) => { setRemoteConfig(c); return store.saveConfig(c); };

  return (
    <div className="min-h-screen bg-stage">
      <header className="h-16 px-4 flex items-center justify-between border-b border-white/10 bg-night/70 backdrop-blur sticky top-0 z-30">
        <button onClick={() => nav('submit')} className="flex items-center gap-2">
          <Mic2 className="text-neon" />
          <span className="font-display text-lg sm:text-xl neon-title">HALOSOFT PH <span className="hidden sm:inline">TRIVIA NIGHT</span></span>
        </button>
        <nav className="flex gap-1">
          {VIEWS.map(([k, l, I]) => (
            <button key={k} onClick={() => nav(k)} className={`btn px-3 py-1.5 text-sm ${view === k ? 'bg-electric text-white' : 'text-white/60 hover:bg-white/10'}`}>
              <I size={16} /><span className="hidden sm:inline">{l}</span>
            </button>
          ))}
          <span title={isShared ? 'Shared storage connected' : 'Demo mode: LocalStorage only'} className={`self-center ml-2 w-2.5 h-2.5 rounded-full ${isShared ? 'bg-teal-400' : 'bg-neon'}`} />
        </nav>
      </header>
      <main>
        {view === 'submit' && <SubmitView count={subs.length} />}
        {view === 'play' && <PlayView config={config} />}
        {view === 'how' && <HowToView nav={nav} />}
        {view === 'host' && <PinGate><HostView subs={subs} config={config} saveConfig={saveConfig} goStage={() => nav('stage')} /></PinGate>}
        {view === 'stage' && <PinGate title="Live Stage"><StageView config={config} saveConfig={saveConfig} /></PinGate>}
      </main>
    </div>
  );
}
