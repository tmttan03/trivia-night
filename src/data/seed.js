import { uid } from '../lib/storage.js';

const mc = (category, prompt, options, answer, note, points = 100) => ({ id: uid(), category, type: 'mc', prompt, options, answer, note, points, enabled: true });

export const ICEBREAKERS = [
  mc('coffee', 'Kapeng Barako, the bold coffee of Batangas, comes mainly from which coffee species?', ['Arabica', 'Robusta', 'Liberica', 'Excelsa'], 'Liberica', 'Barako is Coffea liberica — big beans, smoky-strong flavor. The Philippines is one of the few places that grows it commercially.'),
  mc('coffee', 'Which has MORE caffeine per bean?', ['Arabica', 'Robusta', 'They are equal', 'Depends on the roast only'], 'Robusta', 'Robusta has roughly double the caffeine of Arabica — it’s a natural pest defense!'),
  mc('coffee', 'Myth or fact: dark roast coffee has much more caffeine than light roast.', ['Fact — way more', 'Myth — roughly the same, light is slightly higher by weight', 'Fact — double', 'Only for espresso'], 'Myth — roughly the same, light is slightly higher by weight', 'Roasting longer doesn’t add caffeine; dark roast just tastes bolder.'),
  mc('coffee', 'A classic espresso shot uses roughly what brew ratio (coffee : liquid)?', ['1 : 2', '1 : 8', '1 : 16', '1 : 1'], '1 : 2', 'E.g. 18g in → ~36g out in about 25–30 seconds.'),
  mc('hiking', 'What is the highest mountain in the Philippines?', ['Mt. Pulag', 'Mt. Apo', 'Mt. Dulang-Dulang', 'Mt. Kitanglad'], 'Mt. Apo', 'Mt. Apo stands about 2,954 m in Davao/Cotabato. Mt. Pulag (~2,928 m) is the highest in Luzon.'),
  mc('hiking', 'Mt. Pulag is famous for its “sea of clouds” and sits mainly in which province?', ['Benguet', 'Bukidnon', 'Rizal', 'Batangas'], 'Benguet', 'It borders Benguet, Ifugao and Nueva Vizcaya — sunrise above the clouds is the classic payoff.'),
  mc('hiking', 'The trail principle “Leave No Trace” means you should…', ['Pack out everything you pack in', 'Bury trash under rocks', 'Burn leftover food', 'Only leave biodegradable trash'], 'Pack out everything you pack in', 'Even orange peels take months to years to break down on a mountain.'),
  mc('anime', 'In Japan, which is considered BAD etiquette?', ['Sticking chopsticks upright in rice', 'Slurping ramen', 'Bowing when greeting', 'Removing shoes indoors'], 'Sticking chopsticks upright in rice', 'Upright chopsticks resemble a funeral offering. Slurping ramen is totally fine!'),
  mc('anime', 'In “One Piece,” what does Luffy want to become?', ['Hokage', 'King of the Pirates', 'Pokémon Master', 'Hunter'], 'King of the Pirates', '“I’m gonna be King of the Pirates!” — since 1997.'),
  mc('anime', 'Which Tokyo district is the famous hub for anime, manga, and electronics?', ['Shibuya', 'Akihabara', 'Ginza', 'Asakusa'], 'Akihabara', 'Akiba — Electric Town!'),
  mc('travel', 'Which country has the MOST islands in the world?', ['Philippines', 'Indonesia', 'Sweden', 'Japan'], 'Sweden', 'Sweden has ~267,000 islands! The Philippines has ~7,641.'),
  mc('math', 'A coffee and a pandesal cost ₱110 total. The coffee costs ₱100 more than the pandesal. How much is the pandesal?', ['₱10', '₱5', '₱15', '₱1'], '₱5', 'Pandesal = ₱5, coffee = ₱105. (The classic bat-and-ball trick!)'),
  mc('math', 'If 5 devs fix 5 bugs in 5 minutes, how long do 100 devs take to fix 100 bugs?', ['100 minutes', '5 minutes', '20 minutes', '1 minute'], '5 minutes', 'Each dev fixes one bug in 5 minutes — scaling is parallel.'),
  mc('english', 'Which spelling is correct?', ['Accomodate', 'Acommodate', 'Accommodate', 'Acomodate'], 'Accommodate', 'Double c, double m — it “accommodates” both!'),
  mc('english', '“I could care less” vs “I couldn’t care less” — which means you truly don’t care at all?', ['I could care less', 'I couldn’t care less', 'Both are identical', 'Neither'], 'I couldn’t care less', 'If you couldn’t care less, your caring is already at zero.'),
];

export const LORE = [
  { id: uid(), category: 'lore', type: 'mc', points: 200, enabled: true, prompt: "Who holds the legendary title of 'Best Project Manager Before' at Halosoft PH?", answer: 'Matt', options: ['Matt', 'MJ', 'Alex', 'JT'], note: '👑 A title earned, never revoked. Respect.' },
  { id: uid(), category: 'lore', type: 'mc', points: 200, enabled: true, prompt: "In the Halosoft PH cinematic universe, who is officially crowned our 'Greatest Team Enemy'?", answer: 'MJ', options: ['Matt', 'MJ', 'Alex', 'JT'], note: '😈 Every great story needs a worthy rival.' },
  { id: uid(), category: 'lore', type: 'mc', points: 200, enabled: true, prompt: "Who wins the prestigious Jollibee Award for being Halosoft PH's ultimate 'Bida-Bida'?", answer: 'Alex', options: ['Matt', 'MJ', 'Alex', 'JT'], note: 'Bida ang Saya! 🐝' },
  { id: uid(), category: 'lore', type: 'mc', points: 200, enabled: true, prompt: 'During one iconic Halosoft PH meeting, who sounded like they were reporting live from the middle of a typhoon while delivering their report because their mic was acting up?', answer: 'JT', options: ['Matt', 'MJ', 'Alex', 'JT'], note: '🌪️ Live from Signal #5!' },
];

const PH = ['Earvin', 'Restie', 'Kevin', 'Sam', 'Ronald', 'Aldrin', 'Angelica', 'Theressa', 'Steve', 'Jerome', 'Grah', 'Jan Reb', 'JT', 'Kenji', 'Renz', 'MJ', 'Matt', 'Alex'];
const pick = (answer, others) => [answer, ...others].sort(() => Math.random() - 0.5);
const lq = (prompt, answer, options, note = '', extra = {}) => ({ id: uid(), category: 'lore', type: 'mc', points: 200, enabled: true, prompt, answer, options, note, ...extra });

/** PH team lore pack — fun facts + "Meet the PH Team" + memes (images live in /public/memes). */
export const PH_LORE = [
  lq('Gordon has an uncanny resemblance to which TV character?', 'Walter White (Breaking Bad)', ['Walter White (Breaking Bad)', 'Michael Scott (The Office)', 'Sheldon Cooper', 'Tony Stark'], '🧪 Say my name.'),
  lq('Halosoft was once sabotaged by the Russian team… who came in and fixed it?', 'Earvin', pick('Earvin', ['Restie', 'Kevin', 'Matt']), '🛠️ Hero arc unlocked.'),
  lq('Who are the legendary “Three Kings” of Halosoft PH?', 'MJ, Alex & Ash', ['MJ, Alex & Ash', 'Matt, Kevin & JT', 'Earvin, Restie & Sam', 'Grah, Renz & Kenji'], '👑👑👑'),
  lq('What is MJ’s favorite word?', 'Happiness', ['Happiness', 'Noted', 'Blocker', 'Deployment'], '😊 Spread the happiness!'),
  lq('How does MJ pronounce “UAT”?', 'You-at', ['You-at', 'Wat', 'U-A-T', 'Oo-ah-tee'], '🗣️ Where you-at?'),
  lq('What is the official favorite snack of the PH team?', 'Pancit Canton', ['Pancit Canton', 'Chippy', 'Turon', 'Siopao'], '🍜 Extra hot chili, of course.'),
  lq('What is the team’s MOST FEARED ringtone?', 'Microsoft Teams call', ['Microsoft Teams call', 'Slack knock-knock', 'Zoom chime', 'Alarm clock'], '📞 *dun dun dun dun dun*'),
  lq('What does a GOOD DAY at Halosoft look like?', 'A smiling Matt during the meeting', ['A smiling Matt during the meeting', 'Zero bugs in UAT', 'No meetings at all', 'Free pancit canton'], '😁 Rare. Precious. Screenshot it.', { revealImage: '/memes/smiling-matt.png', category: 'meme' }),
  lq('CHOOSE YOUR FIGHTER! 🥊 Who wins?', 'Matt forever', ['Matt forever', 'MJ'], '🏆 Matt forevr. The people have spoken.', { image: '/memes/choose-your-fighter.png', category: 'meme' }),
  lq('Who is the PH Team’s “Team Player of the Year”?', 'Claude', ['Claude', 'Matt', 'Kevin', 'JT'], '🤖 Never sleeps, never complains, always says “You’re absolutely right!”'),
  lq('Who is the official PH team channel manager?', 'Restie', pick('Restie', ['Earvin', 'Grah', 'Theressa'])),
  lq('Meet the papi culo 😏 Who is this?', 'Renz', pick('Renz', ['Grah', 'Kenji', 'Jerome']), '🕺 Business analyst by day, papi culo always.', { image: '/memes/renz-papi-culo.png', category: 'meme' }),
  lq('Who is busting these moves? 🕺', 'JT', pick('JT', ['Kevin', 'Jan Reb', 'Ronald']), '💃 QA by day, dancer by night.', { image: '/memes/jt-dancer.png', category: 'meme' }),
  // Meet the PH Team
  lq('Who leads the PH software team, now based in Australia, and misses riding his motorcycle back home?', 'Earvin', pick('Earvin', ['Aldrin', 'Restie', 'Ronald']), '🏍️ Referred by Restie!'),
  lq('Who was the very FIRST person accepted into Halosoft?', 'Restie', pick('Restie', ['Earvin', 'Ronald', 'Kevin']), '🎨 Head of Design, now based in Australia.'),
  lq('Matt calls him “Master K” — the master of deployments and Matt’s favorite pick during refinements. Who?', 'Kevin', pick('Kevin', ['Kenji', 'Steve', 'Jerome']), '🐱 Also: loves his cats SO much.'),
  lq('Sam Patterson calls him “SamB” or “SB.” He hiked in Japan. Who is he?', 'Sam', pick('Sam', ['Ronald', 'Aldrin', 'Steve']), '🗻 Great team player, greater hiker.'),
  lq('Who is fondly called “Tags” — the next web-team hire after Earvin?', 'Ronald', pick('Ronald', ['Renz', 'Jan Reb', 'Kevin']), '🥾 Loves hiking too!'),
  lq('Second only to Matt at finding frontend bugs, and rides after every workday. Who?', 'Aldrin', pick('Aldrin', ['Steve', 'Sam', 'Jerome']), '🚴 Pixel-perfect and road-ready.'),
  lq('Which designer crafts the Figma UI/UX after Restie AND conquered Mt. Apo?', 'Angelica', pick('Angelica', ['Theressa', 'Restie', 'Grah']), '⛰️ Highest peak in the PH — respect!'),
  lq('Who is the only girl in the PH dev team?', 'Theressa', pick('Theressa', ['Angelica', 'Kenji', 'Jan Reb']), '👩‍💻 Also the one who built this game!'),
  lq('Who “owns Apple” and is the master of iOS development?', 'Steve', pick('Steve', ['Jerome', 'Kevin', 'Aldrin']), '🍎 Steve Jobs who?'),
  lq('Master of Android development, famous for his tank-top meeting fits. Who?', 'Jerome', pick('Jerome', ['Steve', 'Renz', 'Ronald']), '💪 Sleeveless and fearless.'),
  lq('Which business analyst goes to coffee shops… to brew his OWN coffee?', 'Grah', pick('Grah', ['Renz', 'Kenji', 'Sam']), '☕ Certified coffee connoisseur.'),
  lq('Very silent at first, now throws the funniest jokes and finds every edge case. Who?', 'Jan Reb', pick('Jan Reb', ['JT', 'Kenji', 'Renz']), '🐞 …except the one where MJ wasn’t part of the distinguished bug.'),
  lq('Kabayan QA with a bird’s-eye-view camera who sounds like a podcaster. Who?', 'JT', pick('JT', ['Jan Reb', 'Kevin', 'Grah']), '🎙️ Live from Signal #5!'),
  lq('Who is MJ’s best friend?', 'Kenji', pick('Kenji', ['Renz', 'Grah', 'Alex']), '🤝 Ride or die.'),
  lq('MYSTERY MEME 🕵️ Who is this? (Host: edit the answer!)', 'Host to fill in', ['Host to fill in', 'Kenji', 'Renz', 'Jan Reb'], '', { image: '/memes/mystery-meme.png', category: 'meme', enabled: false }),
];

/** Pack 2 — Jollibee memes + JT's ant view */
export const PH_LORE_2 = [
  lq('POV: Jollibee said “Dance break!” 🐝 Who is this Jollibee?', 'Ash', pick('Ash', ['MJ', 'Matt', 'Alex']), '🕺 Bida ang saya!', { image: '/memes/ash-jollibee-dance.png', category: 'meme' }),
  lq('Halo Delivery is here! 🛵 Which Halosoft legend is riding as Jollibee?', 'MJ', pick('MJ', ['Ash', 'Matt', 'Alex']), '📦 Delivering happiness — his favorite word!', { image: '/memes/mj-halo-jollibee.png', category: 'meme' }),
  lq('Whose camera is famous for the legendary “ant view” 🐜 angle?', 'JT', pick('JT', ['Jan Reb', 'Kevin', 'Kenji']), '🐜 Ant view, live from Signal #5!', { revealImage: '/memes/jt-ant-view.png', category: 'meme' }),
];

/** Pack 3 — the other side of the good-day coin */
export const PH_LORE_3 = [
  lq('And what does a BAD day at Halosoft look like? 😬', 'A not-pleased Matt in the meeting', ['A not-pleased Matt in the meeting', 'Prod is down', 'UAT is “you-at” again', 'Out of pancit canton'], '😐 Side-eye activated. Mute yourself and pray.', { revealImage: '/memes/not-pleased-matt.png', category: 'meme' }),
];

/** Pack 4 — Matt Mood Meter (vote-style: team with the funniest/most-agreed answer gets the points) */
export const PH_LORE_4 = [
  lq('🎭 MATT MOOD METER: What just happened to cause THIS look? Write the best caption!', '', [], '🤨 The glare that launched a thousand hotfixes.', { image: '/memes/matt-glare.png', category: 'meme', mode: 'caption', hideImage: false, points: 0 }),
  lq('🎭 MATT MOOD METER: Caption this facepalm!', '', [], '🤦 We’ve all been there, Matt. We’ve all been there.', { image: '/memes/matt-facepalm.png', category: 'meme', mode: 'caption', hideImage: false, points: 0 }),
];

/** Pack 5 — AI glow-up */
export const PH_LORE_5 = [
  lq('🤖 AI GLOW-UP: Nick ran a teammate through an AI headshot generator. Who is this supposed to be?', 'Sir Earvin', pick('Sir Earvin', ['Kevin', 'Steve', 'Kenji']), '📸 Studio-lit, black-and-white, LinkedIn-ready. Sir Earvin, the AI version. Courtesy of Nick!', { image: '/memes/earvin-ai-headshot.png', category: 'meme' }),
];

/** Pack 6 — party games (round 7) */
const party = (mode, prompt, extra = {}) => ({ id: uid(), category: mode === 'impostor' ? 'custom' : 'meme', type: 'mc', mode, round: 7, points: 0, enabled: true, prompt, answer: '', options: [], note: '', hideImage: false, ...extra });
export const PARTY_PACK = [
  party('oneword', '💬 ONE WORD: Describe Matt’s face during refinement.', { image: '/memes/matt-glare.png' }),
  party('oneword', '💬 ONE WORD: Describe the 2 AM “it was staging the whole time” moment.'),
  party('oneword', '💬 ONE WORD: Describe JT’s mic during the typhoon report. 🌪️'),
  party('oneword', '💬 ONE WORD: Describe the Halosoft PH team in 2026.'),
  party('impostor', '🕵️ FIND THE IMPOSTOR: Round 1'),
  party('impostor', '🕵️ FIND THE IMPOSTOR: Round 2'),
];

export const DEFAULT_TEAMS = [
  { id: 't1', name: 'Team Barako', emoji: '☕', score: 0 },
  { id: 't2', name: 'Mt. Apo Climbers', emoji: '🏔️', score: 0 },
  { id: 't3', name: 'Akihabara Devs', emoji: '⛩️', score: 0 },
  { id: 't4', name: 'Pandesal Pushers', emoji: '🥖', score: 0 },
];

/** Session templates: 'halosoft' = everything, 'generic' = warm-up bank + party games only (for other groups). */
export const configFor = (template = 'halosoft', name = '') => {
  const c = defaultConfig();
  if (template === 'generic') {
    c.lore = [];
    c.custom = PARTY_PACK.filter((q) => q.mode === 'impostor').map((q) => ({ ...q, id: uid() }));
    c.teams = [
      { id: 't1', name: 'Team Kape', emoji: '☕', score: 0 }, { id: 't2', name: 'Team Bundok', emoji: '🏔️', score: 0 },
      { id: 't3', name: 'Team Anime', emoji: '⛩️', score: 0 }, { id: 't4', name: 'Team Pandesal', emoji: '🥖', score: 0 },
    ];
  }
  return { ...c, template, sessionName: name };
};

export const defaultConfig = () => ({
  teams: DEFAULT_TEAMS.map((t) => ({ ...t })),
  icebreakers: ICEBREAKERS.map((q) => ({ ...q })),
  lore: [...LORE, ...PH_LORE, ...PH_LORE_2, ...PH_LORE_3, ...PH_LORE_4, ...PH_LORE_5].map((q) => ({ ...q })),
  packs: { ph1: true, ph2: true, ph3: true, ph4: true, ph5: true, ph4c: true, ph6: true },
  custom: [
    ...PARTY_PACK.map((q) => ({ ...q })),
    { id: uid(), category: 'award', type: 'mc', points: 100, enabled: true, round: 8, prompt: '🎖️ Halosoft Superlative: “Most Likely to Reply ‘Noted’ at 2 AM”', answer: 'Alex', options: [], note: 'Host can edit this award in the Question Forge!' },
  ],
  rounds: [],
  settings: { timer: 30 },
});

const babySvg = (bg, face, emoji) => 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><radialGradient id="g"><stop offset="0" stop-color="${face}"/><stop offset="1" stop-color="${bg}"/></radialGradient></defs><rect width="200" height="200" fill="url(#g)"/><circle cx="100" cy="105" r="58" fill="#f6d2b4"/><circle cx="78" cy="98" r="7" fill="#3b2a20"/><circle cx="122" cy="98" r="7" fill="#3b2a20"/><path d="M80 128 Q100 145 120 128" stroke="#c0574b" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="68" cy="118" r="8" fill="#f9a8a8" opacity=".7"/><circle cx="132" cy="118" r="8" fill="#f9a8a8" opacity=".7"/><text x="100" y="52" font-size="38" text-anchor="middle">${emoji}</text></svg>`);

export const DEMO_TEAMMATES = [
  { fullName: 'Juan Miguel Santos', nickname: 'Migs', team: 'Backend', heightCm: 172, birthdate: '1996-03-14', shareAge: true, coffee: 'Barako, black, no sugar — the stronger the better', emojis: '☕🧩🎧', ownQ: 'What was my first programming language?', ownA: 'Visual Basic', ownW1: 'Java', ownW2: 'Python', ownW3: 'C++', photo: babySvg('#7c3aed', '#c4b5fd', '🍼'), weird: 'Accidentally presented my Spotify Wrapped instead of the sprint demo in front of the client.', memory: 'Midnight lugaw run after we finally shipped the v2 release.', fact: 'I can solve a Rubik’s cube in under 40 seconds.', lie: 'I once hiked Mt. Apo in slippers.' },
  { fullName: 'Bea Reyes', nickname: 'Bea', team: 'QA', heightCm: 158, birthdate: '1999-12-02', shareAge: false, coffee: 'Iced Spanish latte, less sweet', emojis: '🐞🔍💅', dreamTrip: 'Hokkaido in winter — snow + ramen', guilty: 'Rewatching Crash Landing on You', photo: babySvg('#db2777', '#fbcfe8', '🎀'), weird: 'Filed a bug against myself because my own test caught my own typo.', memory: 'The team karaoke night where everyone sang “Bohemian Rhapsody” — badly.', fact: 'I’ve visited 9 prefectures in Japan.', lie: 'I’ve never had a single cup of coffee.' },
  { fullName: 'Paolo Dela Cruz', nickname: 'Pao', team: 'Frontend', heightCm: 168, birthdate: '1995-03-28', shareAge: true, coffee: 'Caramel macchiato, extra drizzle', emojis: '🎨🛵🍜', firstDay: 'Got lost looking for the Zoom link for 20 minutes', photo: babySvg('#0d9488', '#99f6e4', '🧢'), weird: 'Joined a standup from a jeepney and my mic picked up the barker shouting “Cubao!”', memory: 'Surprise lechon for the team when we hit 1,000 users.', fact: 'I brew my own cold brew every Sunday.', lie: 'I was a child actor in a shampoo commercial.' },
  { fullName: 'Kimberly Tan', nickname: 'Kim', team: 'Design', heightCm: 155, birthdate: '2000-07-09', shareAge: true, coffee: 'Matcha latte — sorry coffee people', emojis: '🌸✏️😴', dreamTrip: 'Ghibli Park in Nagoya', photo: babySvg('#ca8a04', '#fef08a', '🌼'), weird: 'Spent 3 hours aligning a button that turned out to be 1 pixel off in Figma only.', memory: 'Team trip to Batangas — the sunrise coffee by the beach.', fact: 'I’ve watched every Studio Ghibli film at least twice.', lie: 'I’m allergic to rice.' },
  { fullName: 'Rina Villanueva', nickname: 'Rina', team: 'Product', heightCm: 163, birthdate: '1997-12-20', shareAge: false, coffee: 'Americano, double shot', emojis: '🥾🏔️📋', ownQ: 'How many times have I climbed Mt. Pulag?', ownA: '2', ownW1: '1', ownW2: '3', ownW3: '5', photo: babySvg('#2563eb', '#bfdbfe', '⭐'), weird: 'My cat walked on my keyboard and approved a merge request.', memory: 'Winning the inter-company Mobile Legends tourney.', fact: 'I summited Mt. Pulag twice in one year.', lie: 'I can speak fluent Korean.' },
  { fullName: 'Jose Antonio Ramos', nickname: 'Jojo', team: 'DevOps', heightCm: 178, birthdate: '1993-05-05', shareAge: true, coffee: 'Whatever is free at the pantry', emojis: '🚀🔥🧯', guilty: 'Watching server dashboards for fun', memes: ['/memes/jt-ant-view.png'], photo: babySvg('#16a34a', '#bbf7d0', '🚀'), weird: 'Restarted production at 3 AM… it was the staging server the whole time.', memory: 'When the whole team stayed online to help me debug my first outage.', fact: 'I’m a certified scuba diver.', lie: 'I’ve never once used Stack Overflow.' },
  { fullName: 'Joy Mercado', nickname: 'Joy', team: 'HR & Ops', heightCm: 160, birthdate: '1998-01-17', shareAge: true, coffee: 'Hot chocolate, I don’t do coffee', emojis: '🎈🎤🍰', firstDay: 'Accidentally added myself to every Slack channel', photo: babySvg('#e11d48', '#fecdd3', '🎈'), weird: 'Sent the “Happy Birthday!” email to the whole company… for the wrong person.', memory: 'Christmas party exchange gift where I got three identical mugs.', fact: 'I play the ukulele at church every Sunday.', lie: 'I was born on a plane.' },
  { fullName: 'Carlo Mendoza', nickname: 'Caloy', team: 'Mobile', heightCm: 175, birthdate: '1996-08-30', shareAge: false, coffee: 'Cold brew with sea salt cream', emojis: '⌨️🦖📱', guilty: 'Mechanical keyboard ASMR videos', photo: babySvg('#9333ea', '#e9d5ff', '🦖'), weird: 'Debugged for a whole day — the phone was on airplane mode.', memory: 'The office ube cake that mysteriously disappeared in 4 minutes.', fact: 'I’ve built 3 mechanical keyboards from scratch.', lie: 'I hate anime.' },
  { fullName: 'Andrea Lim', nickname: 'Andi', team: 'Design', heightCm: 152, birthdate: '1999-03-03', shareAge: true, coffee: 'Ube latte, no questions asked', emojis: '🎀🖌️🍠', dreamTrip: 'Seoul in spring for the cherry blossoms', photo: babySvg('#0891b2', '#a5f3fc', '🌈'), weird: 'Designed a whole onboarding flow and then found out the feature was cancelled… in the demo.', memory: 'The team surprise birthday video with everyone’s pets.', fact: 'I can draw anyone’s portrait in under 5 minutes.', lie: 'I have never been late to a standup.', memes: ['/memes/mystery-meme.png'] },
  { fullName: 'Marco Bautista', nickname: 'Marco', team: 'Backend', heightCm: 181, birthdate: '1994-11-11', shareAge: false, coffee: 'Barako with a spoon of condensed milk', emojis: '🏍️🐍☕', guilty: 'Watching cooking shows I will never cook from', photo: babySvg('#b45309', '#fde68a', '🏀'), weird: 'My laptop died mid-demo and I finished presenting from my phone.', memory: 'The rainy-day team lugaw marathon during a typhoon WFH day.', fact: 'I’ve ridden my motorcycle from Manila to Sagada.', lie: 'I’ve memorized all of the Python standard library.', ownQ: 'Which language do I secretly love the most?', ownA: 'Python', ownW1: 'Rust', ownW2: 'Go', ownW3: 'PHP', memes: ['/memes/choose-your-fighter.png'] },
];
