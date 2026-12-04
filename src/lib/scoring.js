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
export function addPoints(config, players, ptsByPlayer, { perTeamOnce = false } = {}) {
  const entries = Object.entries(ptsByPlayer).filter(([, p]) => p);
  if (!entries.length) return config;
  if (isIndividual(config)) {
    const scores = { ...(config.scores || {}) };
    entries.forEach(([id, p]) => { scores[id] = (scores[id] || 0) + p; });
    return { ...config, scores };
  }
  const teamPts = {};
  entries.forEach(([id, p]) => {
    const team = players.find((x) => x.id === id)?.teamId;
    if (!team) return;
    teamPts[team] = perTeamOnce ? Math.max(teamPts[team] || 0, p) : (teamPts[team] || 0) + p;
  });
  return { ...config, teams: config.teams.map((t) => ({ ...t, score: t.score + (teamPts[t.id] || 0) })) };
}

/** Leaderboard rows for the current mode: [{ id, name, emoji, score }] sorted high → low. */
export function leaderboard(config, players) {
  const rows = isIndividual(config)
    ? players.map((p) => ({ id: p.id, name: p.name, emoji: p.bot ? '🤖' : '🙋', score: config.scores?.[p.id] || 0 }))
    : config.teams.map((t) => ({ id: t.id, name: t.name, emoji: t.emoji, score: t.score }));
  return rows.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

export const zeroScores = (config) => ({ ...config, scores: {}, teams: config.teams.map((t) => ({ ...t, score: 0 })) });
