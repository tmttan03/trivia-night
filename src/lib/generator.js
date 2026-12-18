import { uid } from './storage.js';

export const ROUNDS = {
  1: 'Ice Breaker Warm-Up',
  2: "Sino 'To? (Baby Match) 👶",
  3: 'Halosoft Lore & Weirdest Moments',
  4: 'Two Truths & One Lie',
  5: 'Sino pinakamataas? 📏',
  6: 'Sino pinakamatanda? 🎂',
  7: 'Party Games 🎉 (Caption It · One Word · Impostor)',
  8: 'Halosoft Superlative Awards',
};
export const CATEGORIES = {
  coffee: { label: 'Coffee', emoji: '☕', color: 'from-amber-500 to-orange-700' },
  hiking: { label: 'Hiking', emoji: '🥾', color: 'from-emerald-500 to-teal-700' },
  anime: { label: 'Anime / Japan', emoji: '⛩️', color: 'from-rose-500 to-pink-700' },
  travel: { label: 'Travel', emoji: '✈️', color: 'from-sky-500 to-indigo-700' },
  math: { label: 'Quick Math', emoji: '🧮', color: 'from-cyan-500 to-blue-700' },
  english: { label: 'English', emoji: '📝', color: 'from-lime-500 to-green-700' },
  baby: { label: 'Baby Photo', emoji: '👶', color: 'from-pink-400 to-fuchsia-600' },
  lore: { label: 'Halosoft Lore', emoji: '🏆', color: 'from-yellow-400 to-amber-600' },
  ttl: { label: 'Two Truths & a Lie', emoji: '🕵️', color: 'from-violet-500 to-purple-800' },
  award: { label: 'Superlative', emoji: '🎖️', color: 'from-yellow-300 to-yellow-600' },
  meme: { label: 'Meme Moment', emoji: '😂', color: 'from-orange-400 to-red-600' },
  birthday: { label: 'Birthday Bash', emoji: '🎂', color: 'from-pink-400 to-orange-500' },
  height: { label: 'Height Check', emoji: '📏', color: 'from-teal-400 to-emerald-700' },
  custom: { label: 'Custom', emoji: '✨', color: 'from-fuchsia-500 to-purple-700' },
};

const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const nameOf = (s) => s.nickname?.trim() || s.fullName?.trim() || 'Mystery Teammate';
const FILLER = ['Matt', 'MJ', 'Alex', 'JT', 'Bea', 'Paolo', 'Kim', 'Rina', 'Migs', 'Joy'];

/** Story Awards: players vote for the best submitted story; the author(s) with the most votes win. */
export const STORY_VOTES = [
  ['weird', 'weird', '😂 STORY AWARDS: Vote for the BEST weirdest or funniest Halosoft PH experience!'],
  ['memory', 'memory', '💛 STORY AWARDS: Vote for your FAVORITE memory or “good times” moment with the team!'],
];
const storyVoteQ = (key, prompt, items) => ({
  id: uid(), round: 3, category: 'lore', type: 'mc', mode: 'storyvote', voteKey: key, points: 300, minSeconds: 120,
  prompt, items, options: items.map((_, i) => String(i)), answer: '',
  note: '🏆 +300 to the teammate whose story gets the most votes (ties all win)', enabled: true,
});

function choicesFor(correct, pool, n = 4) {
  const others = shuffle([...new Set(pool.filter((p) => p !== correct))]);
  const fill = shuffle(FILLER.filter((f) => f !== correct && !others.includes(f)));
  return shuffle([correct, ...[...others, ...fill].slice(0, n - 1)]);
}

/** Transform bank + submissions into ordered playable questions. */
export function generateRounds({ icebreakers, lore, custom }, submissions, { all = false } = {}) {
  const cap = (n) => (all ? Infinity : n);
  const names = submissions.map(nameOf);
  const out = [];

  // Round 1 — warm-up from the bank
  icebreakers.filter((q) => q.enabled !== false).forEach((q) => out.push({ ...q, id: uid(), round: 1, source: 'bank' }));

  // Round 2 — baby photos
  // Sino 'To? is one matching board with every baby photo (the stage gives it 15s per photo)
  const babies = shuffle(submissions.filter((s) => s.photo));
  if (babies.length) {
    {
      const group = babies;
      // With only 1–2 babies on a board, mix in other teammates' names so it isn't a giveaway
      const extra = group.length < 3 ? shuffle([...new Set([...names, ...FILLER])].filter((n) => !group.some((s) => nameOf(s) === n))).slice(0, 4 - group.length) : [];
      out.push({
        id: uid(), round: 2, category: 'baby', type: 'match', points: 100,
        prompt: group.length === 1 ? "Sino 'To? Who is this baby?" : "Sino 'To? Match each baby to the teammate!",
        items: group.map((s) => ({ photo: s.photo, answer: nameOf(s) })),
        options: shuffle([...group.map(nameOf), ...extra.filter((n, i, a) => a.indexOf(n) === i)]), answer: '',
        note: '+100 for every baby you matched correctly 👶', enabled: true,
      });
    }
  }

  // Round 3 — weird / good-times stories + lore
  shuffle(submissions.filter((s) => s.weird?.trim())).forEach((s) => out.push({
    id: uid(), round: 3, category: 'lore', type: 'mc', points: 100,
    prompt: `Whose weirdest Halosoft moment is this?\n“${s.weird.trim()}”`,
    answer: nameOf(s), options: choicesFor(nameOf(s), names), note: s.memory ? `Bonus memory: “${s.memory}”` : '', enabled: true,
  }));
  shuffle(submissions.filter((s) => s.memory?.trim())).slice(0, cap(6)).forEach((s) => out.push({
    id: uid(), round: 3, category: 'lore', type: 'mc', points: 100,
    prompt: `Who shared this “good times” memory?\n“${s.memory.trim()}”`,
    answer: nameOf(s), options: choicesFor(nameOf(s), names), note: '', enabled: true,
  }));
  // Round 3 — Story Awards: everyone votes for the best story (kept inside Halosoft Lore, after the guessing questions)
  STORY_VOTES.forEach(([key, field, prompt]) => {
    const stories = shuffle(submissions.filter((s) => s[field]?.trim()));
    if (stories.length >= 2) out.push(storyVoteQ(key, prompt, stories.map((s) => ({ label: s[field].trim(), answer: nameOf(s) }))));
  });

  const loreNames = lore.map((q) => q.answer);
  lore.filter((q) => q.enabled !== false).forEach((q) => out.push({
    ...q, id: uid(), round: 3, category: 'lore', type: 'mc',
    options: ['caption', 'oneword', 'impostor'].includes(q.mode) ? [] : q.options?.length ? q.options : choicesFor(q.answer, [...loreNames, ...names]),
  }));

  // Round 3 extras — "Whose answer is this?" from the Big 5 + bonus prompts
  const WHOSE = [
    ['coffee', '☕ Whose go-to coffee order is this?', 'coffee'],
    ['firstDay', '🚪 Whose first-day-at-Halosoft story is this?', 'lore'],
    ['guilty', '🙈 Whose guilty pleasure is this?', 'lore'],
    ['dreamTrip', '✈️ Whose dream destination is this?', 'travel'],
  ];
  WHOSE.forEach(([k, label, category]) => {
    shuffle(submissions.filter((s) => s[k]?.trim())).slice(0, cap(4)).forEach((s) => out.push({
      id: uid(), round: 3, category, type: 'mc', points: 100,
      prompt: `${label}\n“${s[k].trim()}”`, answer: nameOf(s), options: choicesFor(nameOf(s), names), note: '', enabled: true,
    }));
  });
  // Teammate-written questions
  submissions.filter((s) => s.ownQ?.trim() && s.ownA?.trim()).forEach((s) => {
    const wrong = [s.ownW1, s.ownW2, s.ownW3].map((w) => w?.trim()).filter(Boolean);
    out.push({
      id: uid(), round: 3, category: 'custom', type: 'mc', points: 200,
      prompt: `🧠 ${nameOf(s)} asks:\n${s.ownQ.trim()}`, answer: s.ownA.trim(),
      options: wrong.length ? shuffle([s.ownA.trim(), ...wrong]) : [], note: `Question written by ${nameOf(s)} 🎤`, enabled: true,
    });
  });

  // Round 4 — Two Truths & One Lie
  shuffle(submissions.filter((s) => s.lie?.trim() && s.fact?.trim() && (s.weird?.trim() || s.memory?.trim()))).forEach((s) => {
    const truths = [s.fact.trim(), (s.weird || s.memory).trim()];
    out.push({
      id: uid(), round: 4, category: 'ttl', type: 'mc', points: 200,
      prompt: `${nameOf(s)} says… which one is the LIE?`, featured: nameOf(s), photo: null,
      options: shuffle([...truths, s.lie.trim()]), answer: s.lie.trim(),
      note: `Truths: ${truths.map((t) => `“${t}”`).join(' • ')}`, enabled: true,
    });
  });

  // Matching boards: one question pairs up to 6 teammates at once (much faster than one-by-one)
  const board = (round, category, prompt, pairs, note = '') => {
    for (let g = 0; g < pairs.length; g += 6) {
      const grp = pairs.slice(g, g + 6);
      if (grp.length < 2) continue;
      out.push({ id: uid(), round, category, type: 'match', points: 100, prompt, items: grp, options: shuffle([...new Set(grp.map((x) => x.answer))]), answer: '', note, enabled: true });
    }
  };
  const uniqBy = (arr, key) => { const seen = new Set(); return arr.filter((x) => (seen.has(key(x)) ? false : seen.add(key(x)))); };

  // Round 3 extra — Sino itong emoji? (3-emoji self-descriptions ↔ names)
  board(3, 'lore', '🔮 Sino itong emoji? Match each emoji trio to the teammate!',
    shuffle(submissions.filter((s) => s.emojis?.trim())).map((s) => ({ label: s.emojis.trim(), answer: nameOf(s) })), '+100 for every correct match');

  // Round 5 — Sino pinakamataas? (names ↔ heights, one board)
  const tall = shuffle(uniqBy(submissions.filter((s) => Number(s.heightCm) > 0), (s) => Number(s.heightCm)));
  if (tall.length >= 2) {
    const grp = tall.slice(0, 6).sort((x, y) => Number(y.heightCm) - Number(x.heightCm));
    board(5, 'height', '📏 Sino pinakamataas? Match each teammate to their height!',
      shuffle(grp.map((s) => ({ label: nameOf(s), answer: `${Number(s.heightCm)} cm` }))),
      `🦒 Tallest: ${nameOf(grp[0])} (${grp[0].heightCm} cm) · Most fun-sized: ${nameOf(grp.at(-1))} (${grp.at(-1).heightCm} cm)`);
  }

  // Round 6 — Sino pinakamatanda? (ages only for opt-ins) + birthday months for everyone
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const bdays = submissions.filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s.birthdate || '')).map((s) => {
    const [y, m, d] = s.birthdate.split('-').map(Number);
    const now = new Date();
    const age = now.getFullYear() - y - (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d) ? 1 : 0);
    return { name: nameOf(s), m, d, age, ok: !!s.shareAge };
  });
  // One board with every teammate who said OK; ages can repeat, so a player may pick the same age more than once
  const agers = shuffle(bdays.filter((p) => p.ok));
  if (agers.length >= 2) {
    const oldest = [...agers].sort((x, y) => y.age - x.age)[0];
    out.push({
      id: uid(), round: 6, category: 'birthday', type: 'match', points: 100, reuse: true, minSeconds: 180,
      prompt: AGE_PROMPT, items: agers.map((p) => ({ label: p.name, answer: String(p.age) })),
      options: [...new Set(agers.map((p) => p.age))].sort((a, b) => a - b).map(String), answer: '',
      note: `👑 Most experienced: ${oldest.name} (${oldest.age}) · only teammates who said OK are included`, enabled: true,
    });
  }
  // One board with everyone's birthday month; months can repeat, so a player may pick the same month more than once
  const months = shuffle(bdays);
  if (months.length >= 2) out.push({
    id: uid(), round: 6, category: 'birthday', type: 'match', points: 100, reuse: true, minSeconds: 180,
    prompt: MONTH_PROMPT, items: months.map((p) => ({ label: p.name, answer: MONTHS[p.m - 1] })),
    options: [...new Set(months.map((p) => p.m))].sort((a, b) => a - b).map((m) => MONTHS[m - 1]), answer: '',
    note: '🎉 Don’t forget to greet them!', enabled: true,
  });

  // Round 7 — Caption It! (teammate-submitted memes → phone caption battles)
  shuffle(submissions.flatMap((s) => (s.memes || []).map((img) => ({ img, by: nameOf(s) })))).forEach(({ img, by }) => out.push({
    id: uid(), round: 7, category: 'meme', type: 'mc', mode: 'caption', points: 0, hideImage: false,
    prompt: '🎤 CAPTION IT! Write the funniest caption for this meme.', image: img, answer: '', options: [],
    note: `Meme submitted by ${by} 📸`, enabled: true,
  }));

  // Story Showdown — knockout bracket of the same stories (a party game; the Lore questions stay as they are)
  STORY_VOTES.forEach(([key, field]) => {
    const stories = shuffle(submissions.filter((s) => s[field]?.trim()));
    if (stories.length >= 2) out.push({
      id: uid(), round: 7, category: 'lore', type: 'mc', mode: 'showdown', voteKey: key, points: 300, options: [], answer: '',
      prompt: key === 'weird' ? '🥊 STORY SHOWDOWN: Weirdest / Funniest Halosoft PH Experience' : '🥊 STORY SHOWDOWN: Best “Good Times” Memory',
      items: stories.map((s) => ({ label: s[field].trim(), answer: nameOf(s) })),
      note: '👑 Champion’s author +300 · correct predictions +200', enabled: true,
    });
  });

  // Custom questions & superlatives
  custom.filter((q) => q.enabled !== false).forEach((q) => out.push({
    ...q, id: uid(), round: q.round || (q.category === 'award' ? 8 : 3),
    options: ['caption', 'oneword', 'impostor'].includes(q.mode) ? [] : q.options?.filter(Boolean).length ? q.options.filter(Boolean) : (q.category === 'award' ? choicesFor(q.answer, names) : []),
  }));

  return out.sort((a, b) => a.round - b.round);
}


/** Jackbox-style "how to play" cards shown before each game. Keyed by mode first, then round. */
export const INSTRUCTIONS = {
  caption: { title: 'Caption It! 🎤', emoji: '🎤', steps: ['📱 Grab your phone (scan the QR code)', '✍️ Write the FUNNIEST caption for the meme', '🗳️ Vote for your favorite (not your own!)'], scoring: '+100 per vote · +200 for the top caption' },
  oneword: { title: 'One Word 💬', emoji: '💬', steps: ['📱 Phones out!', '💬 Describe the moment in ONE word', '🗳️ Vote for the best word'], scoring: '+100 per vote · +200 for the winning word' },
  showdown: { title: 'Story Showdown 🥊', emoji: '🥊', steps: ['📜 Teammate stories enter a knockout bracket (names hidden)', '🔮 Predict which story will be crowned champion', '🥊 Vote in each head-to-head battle until one story is left'], scoring: 'Champion’s author +300 · correct prediction +200' },
  storyvote: { title: 'Story Awards 🏆', emoji: '🗳️', steps: ['📜 Read the stories on screen (names are hidden)', '📱 Vote for your favorite on your phone (not your own!)', '🏆 Most votes wins'], scoring: '+300 to the story with the most votes' },
  impostor: { title: 'Find the Impostor 🕵️', emoji: '🕵️', steps: ['🤫 Everyone’s phone shows the SAME secret word… except ONE impostor, who only gets a hint', '💡 Type ONE short clue about the word (don’t say the word!)', '🗣️ Read the clues, debate, then vote for who’s faking it'], scoring: 'Impostor caught: +100 to each correct voter · Impostor escapes: +300' },
  1: { title: 'Warm-Up', emoji: '☕', steps: ['👀 Read the question on screen', '📱 Tap your answer on your phone before the timer ends', '⚡ Everyone with the right answer scores'], scoring: '+100 per correct answer' },
  2: { title: "Sino 'To?", emoji: '👶', steps: ['👶 All the baby photos appear at once (A, B, C…)', '📱 On your phone, pick a teammate name under each baby', '☝️ Each name can only be used once. Change your picks until the reveal'], scoring: '+100 for every correct match' },
  3: { title: 'Halosoft Lore', emoji: '🏆', steps: ['📜 Inside jokes, memes & teammate stories', '🤔 Pick the right teammate or answer', '😂 No wrong vibes, only wrong answers'], scoring: '+100 to +200 per correct answer' },
  4: { title: 'Two Truths & One Lie', emoji: '🕵️', steps: ['📋 Three statements about one teammate', '🤥 One of them is a LIE', '🎯 Spot the lie!'], scoring: '+200 for catching the lie' },
  5: { title: 'Sino pinakamataas?', emoji: '📏', steps: ['📏 A board of teammates and heights', '📱 Match each teammate to their height on your phone'], scoring: '+100 for every correct match' },
  6: { title: 'Sino pinakamatanda?', emoji: '🎂', steps: ['🎂 Match teammates to their ages (only those who said OK!) or birthday months', '📱 Pick on your phone, one board at a time'], scoring: '+100 for every correct match' },
  8: { title: 'Superlative Awards', emoji: '🎖️', steps: ['🎖️ The most prestigious, least serious awards', '🗣️ Guess who won!'], scoring: '+100 per correct guess' },
};
export const isParty = (q) => ['caption', 'oneword', 'impostor', 'showdown'].includes(q?.mode);
export const instructionFor = (q) => INSTRUCTIONS[isParty(q) || q?.mode === 'storyvote' ? q.mode : q?.round] || INSTRUCTIONS[3];
/** Voting counts for a Story Awards question: [{ i, votes }] per story, and the winning indexes. */
export function storyResults(q, answers) {
  const counts = (q.items || []).map((_, i) => answers.filter((a) => a.captionId === String(i)).length);
  const top = Math.max(0, ...counts);
  return { counts, winners: top > 0 ? counts.map((c, i) => (c === top ? i : -1)).filter((i) => i >= 0) : [] };
}

/** Rough seconds each item takes on stage. */
export const estimateSeconds = (q) => (q.mode === 'showdown' ? 360 : q.mode === 'impostor' ? 180 : isParty(q) ? 150 : q.round === 2 && q.type === 'match' ? 30 + 15 * (q.items?.length || 1) : q.minSeconds ? Math.max(q.minSeconds, 15 * (q.items?.length || 1)) : q.type === 'match' ? 90 : q.type === 'photo' ? 45 : 35) + (q.intro ? 15 : 0);

/**
 * Quick Show: a short, randomized Jackbox-style lineup that fits the time budget.
 * Every segment starts with an instruction card. One random party game closes the show.
 */
export function generateQuickShow(config, submissions, minutes = 7) {
  const all = generateRounds(config, submissions).filter((q) => q.enabled !== false);
  const by = (fn) => shuffle(all.filter(fn));
  const pools = {
    1: by((q) => q.round === 1),
    2: by((q) => q.round === 2),
    3: by((q) => q.round === 3 && !isParty(q)),
    4: by((q) => q.round === 4),
    5: by((q) => q.round === 5),
    6: by((q) => q.round === 6),
  };
  const partyModes = shuffle(['caption', 'oneword', 'impostor']);
  const partyPick = (mode) => shuffle(all.filter((q) => q.mode === mode))[0];

  const budget = minutes * 60;
  const per = minutes <= 5 ? 2 : 3;
  // Warm-up always opens; the middle segments are random; party game(s) close.
  const middle = shuffle([2, 3, 4, 5, 6]).filter((r) => pools[r].length);
  const order = [1, ...middle].filter((r) => pools[r].length);
  const show = [];
  let used = 0;
  const parties = [];
  for (const m of partyModes) { const p = partyPick(m); if (p) parties.push(p); if (parties.length >= (minutes >= 10 ? 2 : 1)) break; }
  const partyTime = parties.reduce((t, p) => t + estimateSeconds(p) + 15, 0);

  for (const r of order) {
    const seg = pools[r].slice(0, [2, 4, 5, 6].includes(r) ? 1 : per);
    const segTime = seg.reduce((t, q) => t + estimateSeconds(q), 15);
    if (used + segTime + partyTime > budget) continue;
    seg.forEach((q, i) => show.push({ ...q, id: uid(), seg: `s${r}`, intro: i === 0 }));
    used += segTime;
  }
  parties.forEach((p) => show.push({ ...p, id: uid(), seg: `p${p.mode}${show.length}`, intro: true }));
  return show;
}


/** Game segments the host can mix and match in "Build My Game". */
export const SEGMENTS = [
  { key: 'warmup', label: 'Ice Breaker Warm-Up', emoji: '☕', pick: (q) => q.round === 1, def: 3, max: 15 },
  { key: 'baby', label: "Sino 'To? (Baby Match)", emoji: '👶', pick: (q) => q.round === 2, def: 1, max: 5 },
  { key: 'lore', label: 'Halosoft Lore & Stories', emoji: '🏆', pick: (q) => q.round === 3 && !isParty(q) && q.type !== 'match', def: 3, max: 30 },
  { key: 'ttl', label: 'Two Truths & One Lie', emoji: '🕵️', pick: (q) => q.round === 4, def: 2, max: 10 },
  { key: 'height', label: 'Sino pinakamataas? (Height Match)', emoji: '📏', pick: (q) => q.round === 5, def: 1, max: 2 },
  { key: 'bday', label: 'Sino pinakamatanda? (Age & Birthday Match)', emoji: '🎂', pick: (q) => q.round === 6, def: 1, max: 3 },
  { key: 'emoji', label: 'Sino itong emoji? (Emoji Match)', emoji: '🔮', pick: (q) => q.type === 'match' && q.round === 3, def: 1, max: 2 },
  { key: 'caption', label: 'Caption It!', emoji: '🎤', pick: (q) => q.mode === 'caption', def: 1, max: 5 },
  { key: 'oneword', label: 'One Word', emoji: '💬', pick: (q) => q.mode === 'oneword', def: 1, max: 5 },
  { key: 'showdown', label: 'Story Showdown 🥊', emoji: '🥊', pick: (q) => q.mode === 'showdown', def: 1, max: 2 },
  { key: 'impostor', label: 'Find the Impostor', emoji: '🕵️‍♀️', pick: (q) => q.mode === 'impostor', def: 1, max: 3 },
  { key: 'awards', label: 'Superlative Awards', emoji: '🎖️', pick: (q) => q.category === 'award', def: 1, max: 5 },
];

/** How many items each segment can offer right now (depends on submissions and the question bank). */
export function segmentAvailability(config, submissions) {
  const all = generateRounds(config, submissions, { all: true }).filter((q) => q.enabled !== false);
  return Object.fromEntries(SEGMENTS.map((sg) => [sg.key, all.filter(sg.pick).length]));
}

/** Build a lineup from the host's picks: [{ key, count }] in the order given. */
export function generateCustom(config, submissions, picks, { shuffleOrder = false } = {}) {
  // Every question of each chosen game goes in; the host hides the ones they don't want in Game Rounds
  const all = generateRounds(config, submissions, { all: true }).filter((q) => q.enabled !== false);
  const used = new Set();
  const list = shuffleOrder ? shuffle(picks) : picks;
  const show = [];
  list.forEach(({ key }) => {
    const sg = SEGMENTS.find((x) => x.key === key);
    if (!sg) return;
    const pool = all.filter((q) => sg.pick(q) && !used.has(q));
    const segId = `${key}${show.length}`; // one id for the whole section, so the intro card shows once
    (key === 'baby' ? pool : shuffle(pool)).forEach((q, i) => {
      used.add(q);
      show.push({ ...q, id: uid(), seg: segId, intro: i === 0 });
    });
  });
  return show;
}

/** Upgrade questions saved by older versions: a single baby-photo quiz becomes a 1-photo matching board. */
export const normalizeQ = (q) => (q && q.type === 'photo' && q.photo
  ? { ...q, type: 'match', points: q.points === 200 ? 100 : q.points, items: [{ photo: q.photo, answer: q.answer }], answer: '', note: q.note || '+100 for a correct match 👶' }
  : q);

/** Every question that comes from teammate submissions (no question-bank items), uncapped. */
export const submissionQuestions = (submissions) => generateRounds({ icebreakers: [], lore: [], custom: [] }, submissions, { all: true });

export const MONTH_PROMPT = '🎈 Birthday months! Match each teammate to their birthday month!';
export const AGE_PROMPT = '🎂 Sino pinakamatanda? Match each teammate to their age!';

/** Identity used to tell whether a submission question is already in a lineup. */
export const subKey = (q) => (q.mode === 'storyvote' ? `vote:${q.voteKey}` : q.mode === 'showdown' ? `sd:${q.voteKey}`
  : q.round === 2 && (q.type === 'match' || q.type === 'photo') ? 'baby'
  : q.type === 'match' ? `board:${q.prompt}`
  : q.mode === 'caption' ? `cap:${q.image}`
  : `q:${q.prompt}`);
const itemSig = (q) => (q.items ? q.items.map((it) => it.photo || `${it.label}=${it.answer}`) : q.photo ? [q.photo] : []);

/**
 * Make sure every submission is in a built lineup: add each submission question that isn't in the game yet
 * to its section (if that section is in the game), and rebuild the baby boards so every photo is in.
 * Sections the host left out stay out. Returns { rounds, added }.
 */
export function syncSubmissions(rounds, submissions) {
  const fresh = submissionQuestions(submissions);
  const segOf = (q) => SEGMENTS.find((sg) => sg.pick(q))?.key;
  const sameSection = (a, b) => (a.seg ? a.seg.replace(/\d+$/, '') === segOf(b) : a.round === b.round);
  let out = [...rounds];
  let added = 0;

  // Matching boards: rebuild the whole group when its pairs differ
  // (baby photos only; the other boards are a deliberate sample of up to 6 teammates)
  // (baby photos and the age board hold everyone; the other boards are a deliberate sample of up to 6 teammates)
  const groups = ['baby', `board:${AGE_PROMPT}`, `board:${MONTH_PROMPT}`, ...STORY_VOTES.flatMap(([k]) => [`vote:${k}`, `sd:${k}`])].filter((k) => fresh.some((q) => subKey(q) === k));
  groups.forEach((key) => {
    const at = out.findIndex((q) => subKey(q) === key);
    if (at < 0) return;
    const have = new Set(out.filter((q) => subKey(q) === key).flatMap(itemSig));
    const want = fresh.filter((q) => subKey(q) === key);
    const wantSig = want.flatMap(itemSig);
    if (wantSig.length === have.size && wantSig.every((x) => have.has(x)) && (![`board:${AGE_PROMPT}`, `board:${MONTH_PROMPT}`].includes(key) || out[at].reuse)) return;
    const old = out[at];
    const boards = want.map((q, i) => ({ ...q, ...(old.seg ? { seg: old.seg, intro: i === 0 && !!old.intro } : {}) }));
    out = out.filter((q) => subKey(q) !== key);
    out.splice(at, 0, ...boards);
    added += Math.max(1, wantSig.filter((x) => !have.has(x)).length);
  });

  // Single questions: append new ones at the end of their section
  const inGame = new Set(out.map(subKey));
  fresh.filter((q) => q.type !== 'match' && !inGame.has(subKey(q))).forEach((q) => {
    let last = -1;
    out.forEach((x, i) => { if (sameSection(x, q)) last = i; });
    if (last < 0) return;
    const ref = out[last];
    out.splice(last + 1, 0, { ...q, ...(ref.seg ? { seg: ref.seg, intro: false } : {}) });
    added += 1;
  });
  return { rounds: out, added };
}
