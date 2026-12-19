// 効果音（仮）を WAV で生成する。本番の音源ができたら assets/sounds/ を差し替える。
// 実行: node scripts/gen-sounds.mjs
import { mkdir, writeFile } from 'node:fs/promises';

const RATE = 22050;

function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.max(-1, Math.min(1, s)) * 32767, i * 2));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

function render(seconds, fn) {
  const n = Math.floor(seconds * RATE);
  const out = new Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const { freq, amp, square } = fn(t);
    phase += (2 * Math.PI * freq) / RATE;
    const s = square ? Math.sign(Math.sin(phase)) * 0.6 : Math.sin(phase);
    out[i] = s * amp;
  }
  return out;
}

// 警報：ハイ・ロー交互のサイレン
const alarm = render(2.4, (t) => ({
  freq: Math.floor(t / 0.3) % 2 === 0 ? 1320 : 880,
  amp: 0.35 * Math.min(1, (2.4 - t) * 4),
  square: true,
}));

// 病み：低くうねる音
const yami = render(1.6, (t) => ({
  freq: 110 + 15 * Math.sin(2 * Math.PI * 3 * t),
  amp: 0.5 * Math.sin((Math.PI * t) / 1.6),
}));

// デレ：上がっていくチャイム
const notes = [784, 988, 1175, 1568];
const dere = render(1.2, (t) => {
  const k = Math.min(notes.length - 1, Math.floor(t / 0.18));
  const local = t - k * 0.18;
  return { freq: notes[k], amp: 0.4 * Math.exp(-local * 6) };
});

const dir = new URL('../assets/sounds/', import.meta.url);
await mkdir(dir, { recursive: true });
await writeFile(new URL('alarm.wav', dir), wav(alarm));
await writeFile(new URL('yami.wav', dir), wav(yami));
await writeFile(new URL('dere.wav', dir), wav(dere));
console.log('wrote sounds to', dir.pathname);
