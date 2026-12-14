import { mkdirSync, writeFileSync } from 'node:fs';

// Our own instrumental performance of the traditional public-domain chorus.
// Run from the project root: node scripts/generate-jingle-bells.mjs
const rate = 22050;
const beat = 60 / 108;
const E = 659.25, G = 783.99, C = 523.25, D = 587.33, F = 698.46;
const first = [[E,1],[E,1],[E,2],[E,1],[E,1],[E,2],[E,1],[G,1],[C,1.5],[D,.5],[E,4],[F,1],[F,1],[F,1],[F,1],[F,1],[E,1],[E,1],[E,.5],[E,.5],[E,1],[D,1],[D,1],[E,1],[D,2],[G,2]];
const second = [[E,1],[E,1],[E,2],[E,1],[E,1],[E,2],[E,1],[G,1],[C,1.5],[D,.5],[E,4],[F,1],[F,1],[F,1],[F,1],[F,1],[E,1],[E,1],[E,1],[G,1],[G,1],[F,1],[D,1],[C,4],[0,2]];
const notes = [...first, ...second];
const duration = notes.reduce((sum, [, length]) => sum + length * beat, 0) + 1;
const samples = new Float64Array(Math.ceil(duration * rate));

function tone(frequency, start, seconds, volume, bass = false) {
  const from = Math.floor(start * rate);
  const length = Math.min(Math.ceil(seconds * rate), samples.length - from);
  for (let i = 0; i < length; i++) {
    const time = i / rate;
    const attack = Math.min(1, time / .012);
    const release = Math.min(1, (seconds - time) / .18);
    const decay = Math.exp(-time * (bass ? 2.6 : 3.1) / Math.max(.45, seconds));
    const wave = Math.sin(2 * Math.PI * frequency * time)
      + .19 * Math.sin(2 * Math.PI * frequency * 2 * time) * Math.exp(-time * 3)
      + .07 * Math.sin(2 * Math.PI * frequency * 3 * time) * Math.exp(-time * 5);
    samples[from + i] += wave * attack * release * decay * volume;
  }
}

let at = .12;
for (let i = 0; i < notes.length; i++) {
  const [frequency, beats] = notes[i];
  if (frequency) {
    tone(frequency, at, Math.max(.3, beats * beat * 1.1), .52);
    if (i % 3 === 0) tone(frequency / 2, at, beat * 1.8, .085, true);
  }
  at += beats * beat;
}
let peak = 0;
for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
const pcm = Buffer.alloc(samples.length * 2);
for (let i = 0; i < samples.length; i++) {
  const fade = Math.min(1, i / (rate * .03), (samples.length - i) / (rate * .2));
  pcm.writeInt16LE(Math.round(samples[i] / peak * .72 * fade * 32767), i * 2);
}
const header = Buffer.alloc(44);
header.write('RIFF', 0); header.writeUInt32LE(36 + pcm.length, 4); header.write('WAVE', 8);
header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
header.write('data', 36); header.writeUInt32LE(pcm.length, 40);
mkdirSync('public/audio', { recursive: true });
writeFileSync('public/audio/jingle-bells.wav', Buffer.concat([header, pcm]));
console.log('Created public/audio/jingle-bells.wav');
