import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import StageView from '../views/StageView.jsx';

/**
 * Host preview: the real big-screen view, started at one question, running on a private copy of the game.
 * Nothing here touches the live game: reveals, points and navigation only change the copy,
 * and question ids are prefixed so party-game test entries never mix with the live ones.
 */
export default function StagePreview({ config, qid, onClose }) {
  const [copy, setCopy] = useState(() => {
    const rounds = config.rounds.map((r) => ({ ...r, id: `preview-${r.id}`, enabled: r.id === qid ? true : r.enabled }));
    const index = rounds.filter((r) => r.enabled !== false).findIndex((r) => r.id === `preview-${qid}`);
    return { ...config, preview: true, rounds, stage: { index: Math.max(0, index), revealed: false, phase: 'idle', awarded: {}, started: true, finished: false } };
  });
  const saveConfig = async (next) => setCopy(next);

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 bg-black/90 overflow-y-auto">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 py-2 bg-electric/90 text-white">
        <p className="text-sm font-bold">👀 Preview: this is how the big screen looks. Players don't see it and scores aren't changed. Use Next / Back to look around.</p>
        <button className="btn bg-black/30 px-3 py-1" onClick={onClose}><X size={16} /> Close</button>
      </div>
      <StageView config={copy} saveConfig={saveConfig} />
    </div>
  );
}
