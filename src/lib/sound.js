/** Tiny Web Audio sound board — no audio files needed. */
let ctx;
let muted = false;
export const setMuted = (m) => { muted = m; };
export const isMuted = () => muted;
const ac = () => (ctx ??= new (window.AudioContext || window.webkitAudioContext)());

function tone(freq, dur = 0.15, type = 'sine', vol = 0.2, when = 0) {
  if (muted) return;
  const a = ac();
  const t = a.currentTime + when;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  tick: (urgent = false) => tone(urgent ? 1200 : 800, 0.05, 'square', urgent ? 0.12 : 0.06),
  buzzer: () => { tone(140, 0.7, 'sawtooth', 0.25); tone(146, 0.7, 'sawtooth', 0.2); },
  chime: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, 'triangle', 0.18, i * 0.09)),
  point: () => { tone(880, 0.1, 'triangle', 0.18); tone(1320, 0.18, 'triangle', 0.18, 0.08); },
  whoosh: () => [300, 450, 650].forEach((f, i) => tone(f, 0.12, 'sine', 0.1, i * 0.04)),
  unlock: () => ac().resume?.(),
};
