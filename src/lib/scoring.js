import { SEGMENTS } from './generator.js';

/**
 * Scoring modes
 *   individual (default): each player has their own score in config.scores[playerId]
 *   team: points go to the player's team (config.teams[].score)
 */
export const isIndividual = (config) => (config.settings?.scoring || 'individual') === 'individual';

/**
 * Add points per player. In team mode the points are moved to the player's team.
 * perTeamOnce: in team mode, a team gets the points once even if several members earned them (multiple choice).
 */
export function addPoints(config, players, ptsByPlayer, { perTeamOnce = false, q = null } = {}) {
  const entries = Object.entries(ptsByPlayer).filter(([, p]) => p);
  if (!entries.length) return config;
  if (isIndividual(config)) {
    const scores = { ...(config.scores || {}) };
    entries.forEach(([id, p]) => { scores[id] = (scores[id] || 0) + p; });
    return addCat({ ...config, scores }, q, Object.fromEntries(entries));
  }
  const teamPts = {};
  entries.forEach(([id, p]) => {
    const team = players.find((x) => x.id === id)?.teamId;
    if (!team) return;
    teamPts[team] = perTeamOnce ? Math.max(teamPts[team] || 0, p) : (teamPts[team] || 0) + p;
  });
  return addCat({ ...config, teams: config.teams.map((t) => ({ ...t, score: t.score + (teamPts[t.id] || 0) })) }, q, teamPts);
}

/** Which game a question belongs to (its Build My Game section), for per-game winners. */
const SD_LABELS = { weird: ['🥊', 'Story Showdown: Weirdest / Funniest'], memory: ['🥊', 'Story Showdown: Good Times'] };
const VOTE_LABELS = { weird: ['😂', 'Story Awards: Weirdest / Funniest'], memory: ['💛', 'Story Awards: Favorite Memory'] };
export const gameOf = (q) => (q?.mode === 'storyvote' ? `vote-${q.voteKey}` : q?.mode === 'showdown' ? `sd-${q.voteKey}` : q?.seg ? q.seg.replace(/\d+$/, '') : SEGMENTS.find((sg) => sg.pick(q || {}))?.key) || 'other';

/** Also keep points per game: config.catScores[game][playerOrTeamId]. */
export function addCat(config, q, pts) {
  if (!q) return config;
  const key = gameOf(q);
  const cat = { ...(config.catScores?.[key] || {}) };
  Object.entries(pts).forEach(([id, p]) => { if (p) cat[id] = (cat[id] || 0) + p; });
  return { ...config, catScores: { ...(config.catScores || {}), [key]: cat } };
}

/** Per-game standings in lineup order: [{ key, label, emoji, rows: [{ id, name, emoji, score }] }] (only games with points). */
export function gameWinners(config, players) {
  const names = Object.fromEntries(leaderboard(config, players).map((r) => [r.id, r]));
  const order = [...new Set((config.rounds || []).filter((q) => q.enabled !== false).map(gameOf))];
  Object.keys(config.catScores || {}).forEach((k) => { if (!order.includes(k)) order.push(k); });
  return order.filter((k) => Object.values(config.catScores?.[k] || {}).some((v) => v > 0)).map((k) => {
    const sg = SEGMENTS.find((x) => x.key === k);
    const rows = Object.entries(config.catScores[k]).filter(([, v]) => v > 0)
      .map(([id, score]) => ({ id, name: names[id]?.name || 'Left the game', emoji: names[id]?.emoji || '🙋', score }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    const v = k.startsWith('sd-') ? SD_LABELS[k.slice(3)] : VOTE_LABELS[k.replace(/^vote-/, '')];
    return { key: k, label: sg?.label || v?.[1] || 'Other points', emoji: sg?.emoji || v?.[0] || '⭐', rows };
  });
}

/** Leaderboard rows for the current mode: [{ id, name, emoji, score }] sorted high → low. */
export function leaderboard(config, players) {
  const rows = isIndividual(config)
    ? players.map((p) => ({ id: p.id, name: p.name, emoji: p.bot ? '🤖' : '🙋', score: config.scores?.[p.id] || 0 }))
    : config.teams.map((t) => ({ id: t.id, name: t.name, emoji: t.emoji, score: t.score }));
  return rows.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

export const zeroScores = (config) => ({ ...config, scores: {}, catScores: {}, teams: config.teams.map((t) => ({ ...t, score: 0 })) });
