// Writes the app's short sound effects (assets/sounds/*.wav): soft sine tones
// with quick attacks and gentle decays, mono 22.05 kHz 16-bit. Run with
// `node scripts/make-sounds.mjs` after changing a sound below.

import { writeFileSync } from 'node:fs';

const RATE = 22050;

/** One note: frequency (Hz), start and length (s), loudness 0..1. */
function render(notes, seconds) {
  const out = new Float32Array(Math.ceil(seconds * RATE));
  for (const { f, at, len, gain = 0.3, bright = 0.25 } of notes) {
    const start = Math.floor(at * RATE);
    const n = Math.floor(len * RATE);
    for (let i = 0; i < n && start + i < out.length; i++) {
      const t = i / RATE;
      const attack = Math.min(1, t / 0.006);
      const decay = Math.exp(-t / (len / 3.5));
      const tone = Math.sin(2 * Math.PI * f * t) + bright * Math.sin(2 * Math.PI * f * 2 * t) + (bright / 3) * Math.sin(2 * Math.PI * f * 3 * t);
      out[start + i] += tone * attack * decay * gain;
    }
  }
  return out;
}

function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), i * 2);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const C6 = 1046.5, E6 = 1318.5, G6 = 1568, C7 = 2093, A5 = 880, E5 = 659.3, G5 = 784;

const sounds = {
  // A soft rising "bloop" for every log.
  log: render([{ f: C6, at: 0, len: 0.12, gain: 0.25 }, { f: G6, at: 0.06, len: 0.16, gain: 0.22 }], 0.24),
  // A bright tick when a quest checks off.
  quest: render([{ f: E6, at: 0, len: 0.09, gain: 0.22, bright: 0.4 }, { f: C7, at: 0.05, len: 0.12, gain: 0.16 }], 0.2),
  // All three quests: a quick rising arpeggio.
  quests: render([C6, E6, G6, C7].map((f, i) => ({ f, at: i * 0.075, len: 0.22, gain: 0.2 })), 0.55),
  // A new level: a little fanfare with a shimmer on top.
  level: render(
    [
      ...[G5, C6, E6, G6].map((f, i) => ({ f, at: i * 0.09, len: 0.28, gain: 0.2 })),
      { f: C7, at: 0.36, len: 0.5, gain: 0.18, bright: 0.15 },
      { f: G6, at: 0.36, len: 0.5, gain: 0.12 },
    ],
    0.95,
  ),
  // A new badge: two bell tones.
  badge: render([{ f: A5, at: 0, len: 0.45, gain: 0.22, bright: 0.5 }, { f: E6, at: 0.12, len: 0.55, gain: 0.2, bright: 0.5 }], 0.75),
  // A day orb opening: the softest pop.
  open: render([{ f: E5, at: 0, len: 0.07, gain: 0.16 }, { f: A5, at: 0.03, len: 0.08, gain: 0.12 }], 0.12),
};

for (const [name, samples] of Object.entries(sounds)) {
  writeFileSync(new URL(`../assets/sounds/${name}.wav`, import.meta.url), wav(samples));
  console.log(`assets/sounds/${name}.wav`, samples.length, 'samples');
}
