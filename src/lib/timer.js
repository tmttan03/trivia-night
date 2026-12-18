/**
 * Shared stage timer helpers.
 * The stage publishes stage.timerEnd (a timestamp) so phones can show the same countdown,
 * and both sides can tell who still hasn't answered when time is running out.
 */
export const WARN_AT = 15; // seconds left when the "time is almost up" warnings appear

/** Seconds the timer should auto-start with for the current step, or 0 when nothing is being answered. */
export function autoSeconds(q, stage, normal) {
  if (!q || stage?.revealed) return 0;
  const phase = stage?.phase || 'idle';
  const mine = stage?.battleQid === q.id;
  if (q.mode === 'showdown') return mine && stage?.sd ? ({ predict: 30, match: 20 }[phase] || 0) : 0;
  if (['caption', 'oneword'].includes(q.mode)) return mine ? ({ write: 60, vote: 30 }[phase] || 0) : 0;
  if (q.mode === 'impostor') return mine && stage?.imp ? ({ clue: 45, debate: 90, vote: 45 }[phase] || 0) : 0;
  return q.options?.length ? normal : 0;
}

/** Who is expected to answer right now and who already has: { expected: (players) => players, done: Set<playerId> } or null. */
export function answerState(q, stage, votes, captions) {
  if (!q) return null;
  const phase = stage?.phase || 'idle';
  const mine = stage?.battleQid === q.id;
  const ids = (list, qid) => new Set(list.filter((x) => x.qid === qid).map((x) => x.playerId));
  const all = (players) => players;
  if (q.mode === 'showdown') {
    const sd = mine ? stage.sd : null;
    if (!sd) return null;
    if (phase === 'predict') return { expected: all, done: ids(votes, `${sd.gid}_pred`) };
    if (phase === 'match') return { expected: all, done: ids(votes, `${sd.gid}_r${sd.roundNo}m${sd.m}`) };
    return null;
  }
  if (['caption', 'oneword'].includes(q.mode)) {
    if (!mine) return null;
    if (phase === 'write') return { expected: all, done: ids(captions, q.id) };
    if (phase === 'vote') return { expected: all, done: ids(votes, q.id) };
    return null;
  }
  if (q.mode === 'impostor') {
    const imp = mine ? stage.imp : null;
    if (!imp) return null;
    const inGame = (players) => players.filter((p) => imp.players?.includes(p.id));
    if (phase === 'clue') return { expected: inGame, done: ids(captions, imp.gid) };
    if (phase === 'vote') return { expected: inGame, done: ids(votes, imp.gid) };
    return null;
  }
  if (q.options?.length) return { expected: all, done: ids(votes, `mc_${q.id}`) };
  return null;
}

export const secondsLeft = (end, now = Date.now()) => (end ? Math.max(0, Math.ceil((end - now) / 1000)) : null);
export const fmtTime = (n) => (n >= 60 ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` : `${n}`);
