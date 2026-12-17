import React, { useState } from 'react';
import { Gamepad2, Send, Settings2, Tv, Smartphone, Trophy, PenLine, Vote, Camera, HelpCircle } from 'lucide-react';

const Step = ({ n, title, children }) => (
  <div className="flex gap-4">
    <span className="shrink-0 w-10 h-10 rounded-full bg-gradient-to-br from-electric to-teal-500 grid place-items-center font-display text-lg">{n}</span>
    <div><p className="font-bold text-lg">{title}</p><div className="text-white/70">{children}</div></div>
  </div>
);

const ROUNDS = [
  ['☕', 'Ice Breaker Warm-Up', 'Coffee, hiking, anime/Japan, travel, quick math and English brain-teasers.'],
  ['👶', "Sino 'To? (Baby Edition)", 'All the baby photos appear at once. Match each baby to the right teammate on your phone!'],
  ['🏆', 'Halosoft Lore & Weirdest Moments', 'Inside jokes, memes, “whose story is this?”, and questions written by teammates.'],
  ['🕵️', 'Two Truths & One Lie', 'Three statements about a teammate. Spot the lie.'],
  ['📏', 'Sukatan Showdown', 'Who’s the tallest? Who’s the most fun-sized? Guess the heights.'],
  ['🎂', 'Birthday Bash', 'Birthday months, whose birthday is next, and (only if they said OK) guess the age.'],
  ['🎉', 'Party Games', 'Caption It! (funniest meme caption), One Word (describe a moment in one word), and Find the Impostor. All played on your phone.'],
  ['🎖️', 'Superlative Awards', 'Halosoft’s most prestigious (and least serious) awards.'],
];

export default function HowToView({ nav }) {
  const [tab, setTab] = useState('players');
  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-8">
      <div className="text-center">
        <HelpCircle className="mx-auto text-neon mb-2" size={48} />
        <h1 className="font-display text-4xl sm:text-6xl neon-title">How to Play</h1>
        <p className="text-white/70 mt-2 text-lg">Halosoft PH Trivia Night: your stories, your baby photos, your memes… turned into a game show.</p>
        <div className="inline-flex mt-6 rounded-2xl bg-white/5 p-1">
          {[['players', '🙋 For Players'], ['host', '🎙️ For the Host']].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`btn px-6 ${tab === k ? 'bg-electric text-white' : 'text-white/60'}`}>{l}</button>
          ))}
        </div>
      </div>

      {tab === 'players' ? (
        <>
          <section className="grid md:grid-cols-2 gap-5">
            <div className="card p-6 space-y-5">
              <h2 className="font-display text-2xl text-neon flex items-center gap-2"><Send /> Before the event</h2>
              <Step n="1" title="Open the Submit page">Use the link the host shared (it ends in <code className="text-teal-300">#submit</code>). Works on phone or laptop.</Step>
              <Step n="2" title="Fill in your basics">Name, nickname, team/department, height and (optionally) birthday. Tick the box only if you’re okay with your age being guessed.</Step>
              <Step n="3" title="Upload your baby photo 👶">It’s shrunk automatically on your device. The cuter (or more chaotic), the better.</Step>
              <Step n="4" title="Answer the Big 5 (required)">Weirdest Halosoft moment, favorite team memory, a surprising true fact, a believable lie, and your coffee order.</Step>
              <Step n="6" title="Changed your mind? ✏️">You can come back and edit your answers (same browser, or use the edit link shown after submitting) until the host starts the game. Then submissions lock.</Step>
              <Step n="5" title="Bonus (optional)">First-day story, guilty pleasure, dream trip, 3 emojis, your OWN trivia question, and up to 3 work-friendly memes to caption.</Step>
              <button className="btn-gold w-full" onClick={() => nav('submit')}><Send size={18} /> Go to Submit</button>
            </div>
            <div className="card p-6 space-y-5">
              <h2 className="font-display text-2xl text-teal-300 flex items-center gap-2"><Gamepad2 /> During the event</h2>
              <Step n="1" title="Join the call & watch the shared screen">The host runs the game on the big screen. Answer out loud or in the chat with your team.</Step>
              <Step n="2" title="Open the Play link on your phone 📱">Scan the QR code on screen or open your team’s link (<code className="text-teal-300">#play</code>). Enter your name (and pick a team if the host is using team scoring).</Step>
              <Step n="3" title="Caption battles ✍️">When a meme pops up, your phone shows a text box. Write your funniest caption, then hit Submit.</Step>
              <Step n="4" title="Vote 🗳️">Captions show up anonymously. Tap your favorite (you can’t vote for your own). Every vote = +100 for the writer, and the top caption gets +200!</Step>
              <Step n="5" title="One Word 💬 & Find the Impostor 🕵️">One Word: describe the moment in a single word, then vote; the reveal shows a word cloud. Impostor: everyone gets the same secret Halosoft word except one impostor, who only gets a hint. Give ONE clue, then vote for who’s faking. Catch them = +100 for each correct voter; impostor escapes = +300 for the impostor.</Step>
              <Step n="6" title="Cheer loudly 🎉">Points land on the leaderboard live (scoring is per person by default). Highest score at the end wins bragging rights.</Step>
              <button className="btn-teal w-full" onClick={() => nav('play')}><Smartphone size={18} /> Go to Play</button>
            </div>
          </section>

          <section className="card p-6">
            <h2 className="font-display text-2xl neon-title mb-4">🎬 The Rounds</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {ROUNDS.map(([e, t, d], i) => (
                <div key={t} className="rounded-2xl bg-black/30 border border-white/10 p-4">
                  <div className="text-3xl">{e}</div>
                  <p className="text-xs text-neon font-bold mt-1">ROUND {i + 1}</p>
                  <p className="font-bold">{t}</p>
                  <p className="text-sm text-white/60 mt-1">{d}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="grid md:grid-cols-3 gap-5">
            <div className="card p-5"><Trophy className="text-neon mb-2" /><p className="font-bold">Scoring</p><p className="text-sm text-white/70">Regular questions: tap the right answer on your phone to score its points. Caption battles: +100 per vote, +200 for the winning caption.</p></div>
            <div className="card p-5"><Camera className="text-neon mb-2" /><p className="font-bold">Your privacy</p><p className="text-sm text-white/70">Only the host (with the PIN) sees all the answers. Your age is used only if you ticked the box. The host can remove anything before the game.</p></div>
            <div className="card p-5"><HelpCircle className="text-neon mb-2" /><p className="font-bold">House rules</p><p className="text-sm text-white/70">Keep it kind and work-friendly. No Googling during trivia. The host’s ruling is final (bribes accepted in pancit canton 🍜).</p></div>
          </section>
        </>
      ) : (
        <section className="grid md:grid-cols-2 gap-5">
          <div className="card p-6 space-y-5">
            <h2 className="font-display text-2xl text-neon flex items-center gap-2"><Settings2 /> Prep (Host Forge, PIN required)</h2>
            <Step n="1" title="Share the links">Teams &amp; Backup → Share Links. Send the Submit link a few days before, and the Play links (or the Slack-ready message) on the day.</Step>
            <Step n="2" title="Review submissions">Check entries, baby photos and memes. Edit or delete anything that isn’t right for the big screen.</Step>
            <Step n="3" title="Tune the question bank">Edit ice breakers, Halosoft lore, custom questions and Superlative Awards. Use the Mode dropdown to turn any question into a caption battle.</Step>
            <Step n="4" title="Short on time? 🎲 Quick Show">Click <b>Quick Show · 5 min</b> or <b>10 min</b> for a random Jackbox-style lineup: a warm-up, a few random segments, then a party game to close. Each game opens with an instruction card that counts down automatically. Click it again for a fresh random lineup.</Step>
            <Step n="5" title="Or the full game ⚡">One click turns everything into Rounds 1 to 8. Reorder with the arrows; hide any question with the eye icon.</Step>
            <Step n="6" title="Reset 🔄">Host Forge → Teams &amp; Backup → <b>Restart game</b> (scores 0, back to Q1, players stay) or <b>Restart + kick players</b>. There’s also a <b>Restart</b> button on the Live Stage.</Step>
            <Step n="7" title="Set teams & back up">Rename teams, choose the default timer, and download a .json backup before the event.</Step>
            <button className="btn-primary w-full" onClick={() => nav('host')}><Settings2 size={18} /> Open Host Forge</button>
          </div>
          <div className="card p-6 space-y-5">
            <h2 className="font-display text-2xl text-teal-300 flex items-center gap-2"><Tv /> Running the show (Live Stage)</h2>
            <Step n="1" title="Screen-share the Live Stage">Open <code className="text-teal-300">#stage</code>, go fullscreen (⛶), and share that window. Unmute for the sound effects.</Step>
            <Step n="2" title="Each question">Space = start the timer · “Clearer” = sharpen blurred photos and memes step by step · R = reveal (with confetti) · ← → = previous and next.</Step>
            <Step n="3" title="Award points">Use +100 / +200 / +Q / custom on the scoreboard. “−” undoes 100.</Step>
            <Step n="4" title={<span className="flex items-center gap-2"><PenLine size={16} /> Caption battles</span>}>Phones open for writing automatically when the prompt appears → wait for the counter → Start voting <Vote size={14} className="inline" /> → Show results. Points are added automatically, once.</Step>
            <Step n="5" title="Finale 🏁">The last reveal crowns the champion team. Download a backup after for the memories.</Step>
            <button className="btn-teal w-full" onClick={() => nav('stage')}><Tv size={18} /> Open Live Stage</button>
          </div>
        </section>
      )}
    </div>
  );
}
