import { uid } from './storage.js';

export const ROUNDS = {
  1: 'Ice Breaker Warm-Up',
  2: "Sino 'To? (Baby Edition)",
  3: 'Halosoft Lore & Weirdest Moments',
  4: 'Two Truths & One Lie',
  5: 'Sukatan Showdown 📏 (Who’s the Tallest?)',
  6: 'Birthday Bash 🎂',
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

function choicesFor(correct, pool, n = 4) {
  const others = shuffle([...new Set(pool.filter((p) => p !== correct))]);
  const fill = shuffle(FILLER.filter((f) => f !== correct && !others.includes(f)));
  return shuffle([correct, ...[...others, ...fill].slice(0, n - 1)]);
}

/** Transform bank + submissions into ordered playable questions. */
export function generateRounds({ icebreakers, lore, custom }, submissions) {
  const names = submissions.map(nameOf);
  const out = [];

  // Round 1 — warm-up from the bank
  icebreakers.filter((q) => q.enabled !== false).forEach((q) => out.push({ ...q, id: uid(), round: 1, source: 'bank' }));

  // Round 2 — baby photos
  shuffle(submissions.filter((s) => s.photo)).forEach((s) => {
    out.push({
      id: uid(), round: 2, category: 'baby', type: 'photo', points: 200,
      prompt: "Sino 'To? Who is this adorable baby?",
      photo: s.photo, answer: nameOf(s), options: choicesFor(nameOf(s), names),
      note: s.team ? `${s.fullName || nameOf(s)} — ${s.team}` : s.fullName, enabled: true,
    });
  });

  // Round 3 — weird / good-times stories + lore
  shuffle(submissions.filter((s) => s.weird?.trim())).forEach((s) => out.push({
    id: uid(), round: 3, category: 'lore', type: 'mc', points: 100,
    prompt: `Whose weirdest Halosoft moment is this?\n“${s.weird.trim()}”`,
    answer: nameOf(s), options: choicesFor(nameOf(s), names), note: s.memory ? `Bonus memory: “${s.memory}”` : '', enabled: true,
  }));
  shuffle(submissions.filter((s) => s.memory?.trim())).slice(0, 6).forEach((s) => out.push({
    id: uid(), round: 3, category: 'lore', type: 'mc', points: 100,
    prompt: `Who shared this “good times” memory?\n“${s.memory.trim()}”`,
    answer: nameOf(s), options: choicesFor(nameOf(s), names), note: '', enabled: true,
  }));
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
    ['emojis', '🔮 Who describes themselves with these 3 emojis?', 'lore'],
  ];
  WHOSE.forEach(([k, label, category]) => {
    shuffle(submissions.filter((s) => s[k]?.trim())).slice(0, 4).forEach((s) => out.push({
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

  // Round 5 — Sukatan Showdown (heights)
  const tall = submissions.filter((s) => Number(s.heightCm) > 0).map((s) => ({ name: nameOf(s), h: Number(s.heightCm) }));
  if (tall.length >= 3) {
    const byH = [...tall].sort((a, b) => b.h - a.h);
    const list = (arr) => arr.map((x) => `${x.name} — ${x.h} cm`).join(' • ');
    const q4 = (prompt, answer, others, note) => out.push({ id: uid(), round: 5, category: 'height', type: 'mc', points: 200, prompt, answer, options: shuffle([answer, ...others]), note, enabled: true });
    q4('📏 Who is the TALLEST in the whole team?', byH[0].name, shuffle(byH.slice(1).map((x) => x.name)).slice(0, 3), `🦒 ${byH[0].name} at ${byH[0].h} cm! Top 3: ${list(byH.slice(0, 3))}`);
    q4('🐭 Who is the most fun-sized teammate (shortest)?', byH.at(-1).name, shuffle(byH.slice(0, -1).map((x) => x.name)).slice(0, 3), `💖 ${byH.at(-1).name} at ${byH.at(-1).h} cm — small but terrible… ly awesome.`);
    shuffle(tall).slice(0, 4).forEach((p) => {
      const opts = shuffle([-12, -6, 6, 12]).slice(0, 3).map((d) => `${p.h + d} cm`);
      q4(`How tall is ${p.name}?`, `${p.h} cm`, opts, `Closest guess wins!`);
    });
    if (tall.length >= 4) {
      const four = shuffle(tall).slice(0, 4);
      const order = [...four].sort((a, b) => b.h - a.h);
      out.push({ id: uid(), round: 5, category: 'height', type: 'mc', points: 300, prompt: `Line them up! Who is tallest among: ${four.map((x) => x.name).join(', ')}?`, answer: order[0].name, options: four.map((x) => x.name), note: `Tallest → shortest: ${list(order)}`, enabled: true });
    }
    out.push({ id: uid(), round: 5, category: 'height', type: 'reveal', points: 0, prompt: '📊 The Official Halosoft PH Height Chart', answer: 'See the full lineup below!', options: [], note: byH.map((x, i) => `${i + 1}. ${x.name} — ${x.h} cm`).join('\n'), enabled: true });
  }

  // Round 6 — Birthday Bash (month/day for everyone; age only for opt-ins)
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const bdays = submissions.filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s.birthdate || '')).map((s) => {
    const [y, m, d] = s.birthdate.split('-').map(Number);
    const now = new Date();
    const age = now.getFullYear() - y - (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d) ? 1 : 0);
    return { name: nameOf(s), y, m, d, age, showAge: !!s.shareAge };
  });
  const bq = (prompt, answer, options, note, points = 100) => out.push({ id: uid(), round: 6, category: 'birthday', type: 'mc', points, prompt, answer, options, note, enabled: true });
  if (bdays.length >= 3) {
    shuffle(bdays).slice(0, 4).forEach((p) => {
      const others = shuffle(MONTHS.filter((_, i) => i !== p.m - 1)).slice(0, 3);
      bq(`🎈 In which month was ${p.name} born?`, MONTHS[p.m - 1], shuffle([MONTHS[p.m - 1], ...others]), `🎂 ${p.name}'s birthday: ${MONTHS[p.m - 1]} ${p.d}!`);
    });
    const today = new Date();
    const daysUntil = (p) => { let t = new Date(today.getFullYear(), p.m - 1, p.d); if (t < new Date(today.toDateString())) t = new Date(today.getFullYear() + 1, p.m - 1, p.d); return Math.round((t - new Date(today.toDateString())) / 864e5); };
    const next = [...bdays].sort((a, b) => daysUntil(a) - daysUntil(b));
    bq('🎁 Whose birthday is coming up NEXT?', next[0].name, shuffle([next[0].name, ...shuffle(next.slice(1)).slice(0, 3).map((x) => x.name)]), `🥳 ${next[0].name} — ${MONTHS[next[0].m - 1]} ${next[0].d} (${daysUntil(next[0])} days to go). Plan the cake!`);
    const byMonth = {};
    bdays.forEach((p) => (byMonth[p.m] ??= []).push(p.name));
    const twins = Object.entries(byMonth).find(([, n]) => n.length >= 2);
    if (twins) bq(`👯 ${twins[1][0]} has a “birthday-month twin” — who is it?`, twins[1][1], shuffle([twins[1][1], ...shuffle(bdays.map((x) => x.name).filter((n) => !twins[1].includes(n))).slice(0, 3)]), `Both born in ${MONTHS[twins[0] - 1]}!`);
  }
  const agers = shuffle(bdays.filter((p) => p.showAge));
  agers.slice(0, 4).forEach((p) => {
    const opts = shuffle([p.age, ...shuffle([-4, -2, 2, 3, 5]).slice(0, 3).map((d) => p.age + d)]).map(String);
    bq(`🕯️ Guess the age! How old is ${p.name}?`, String(p.age), opts, `Closest guess wins! (${p.name} said it's okay to share 😄)`, 200);
  });
  if (agers.length >= 3) {
    const young = [...agers].sort((a, b) => b.y - a.y || b.m - a.m || b.d - a.d);
    bq('🍼 Among these teammates, who is the YOUNGEST?', young[0].name, shuffle(young.slice(0, 4).map((x) => x.name)), `Baby of the group: ${young[0].name}!`, 200);
  }

  // Round 7 — Caption It! (teammate-submitted memes → phone caption battles)
  shuffle(submissions.flatMap((s) => (s.memes || []).map((img) => ({ img, by: nameOf(s) })))).forEach(({ img, by }) => out.push({
    id: uid(), round: 7, category: 'meme', type: 'mc', mode: 'caption', points: 0, hideImage: false,
    prompt: '🎤 CAPTION IT! Write the funniest caption for this meme.', image: img, answer: '', options: [],
    note: `Meme submitted by ${by} 📸`, enabled: true,
  }));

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
  impostor: { title: 'Find the Impostor 🕵️', emoji: '🕵️', steps: ['🤫 Everyone gets a secret word, except ONE impostor', '💡 Type ONE clue that proves you know it', '🗳️ Vote out the faker!'], scoring: 'Catch them: +100 for each correct voter · Impostor escapes: +300' },
  1: { title: 'Warm-Up', emoji: '☕', steps: ['👀 Read the question on screen', '📱 Tap your answer on your phone before the timer ends', '⚡ Everyone with the right answer scores'], scoring: '+100 per correct answer' },
  2: { title: "Sino 'To?", emoji: '👶', steps: ['👶 A blurry baby photo appears', '🔍 It gets clearer step by step', '🙋 Guess which teammate it is. Earlier guesses are riskier!'], scoring: '+200 for the right name' },
  3: { title: 'Halosoft Lore', emoji: '🏆', steps: ['📜 Inside jokes, memes & teammate stories', '🤔 Pick the right teammate or answer', '😂 No wrong vibes, only wrong answers'], scoring: '+100 to +200 per correct answer' },
  4: { title: 'Two Truths & One Lie', emoji: '🕵️', steps: ['📋 Three statements about one teammate', '🤥 One of them is a LIE', '🎯 Spot the lie!'], scoring: '+200 for catching the lie' },
  5: { title: 'Sukatan Showdown', emoji: '📏', steps: ['📏 Who’s the tallest? Who’s the shortest?', '🎯 Guess heights. Closest wins!'], scoring: '+200 per correct answer' },
  6: { title: 'Birthday Bash', emoji: '🎂', steps: ['🎈 Guess birthday months & who’s next', '🕯️ Guess the age (only for those who said OK!)'], scoring: '+100 to +200' },
  8: { title: 'Superlative Awards', emoji: '🎖️', steps: ['🎖️ The most prestigious, least serious awards', '🗣️ Guess who won!'], scoring: '+100 per correct guess' },
};
export const isParty = (q) => ['caption', 'oneword', 'impostor'].includes(q?.mode);
export const instructionFor = (q) => INSTRUCTIONS[isParty(q) ? q.mode : q.round] || INSTRUCTIONS[3];

/** Rough seconds each item takes on stage. */
export const estimateSeconds = (q) => (q.mode === 'impostor' ? 180 : isParty(q) ? 150 : q.type === 'photo' ? 45 : 35) + (q.intro ? 15 : 0);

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
    5: by((q) => q.round === 5 && q.type !== 'reveal'),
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
    const seg = pools[r].slice(0, r === 4 ? 1 : per);
    const segTime = seg.reduce((t, q) => t + estimateSeconds(q), 15);
    if (used + segTime + partyTime > budget) continue;
    seg.forEach((q, i) => show.push({ ...q, id: uid(), seg: `s${r}`, intro: i === 0 }));
    used += segTime;
  }
  parties.forEach((p) => show.push({ ...p, id: uid(), seg: `p${p.mode}${show.length}`, intro: true }));
  return show;
}
