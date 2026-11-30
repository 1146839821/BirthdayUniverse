import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const output = resolve(process.argv[2] ?? fileURLToPath(new URL('../artifacts/music-box/birthday-music-box.wav', import.meta.url)));
const sampleRate = 44_100;
const quarter = 0.40;
const rest = 0.035;
const notes = {
  C4: 261.626, D4: 293.665, E4: 329.628, F4: 349.228, G4: 391.995, A4: 440.000, B4: 493.883,
  C5: 523.251, D5: 587.330, E5: 659.255, F5: 698.456, G5: 783.991,
};
const melody = [
  ['G4', 1], ['G4', 1], ['A4', 2], ['G4', 2], ['C5', 2], ['B4', 3],
  ['G4', 1], ['G4', 1], ['A4', 2], ['G4', 2], ['D5', 2], ['C5', 3],
  ['G4', 1], ['G4', 1], ['G5', 2], ['E5', 2], ['C5', 2], ['B4', 2], ['A4', 3],
  ['F5', 1], ['F5', 1], ['E5', 2], ['C5', 2], ['D5', 2], ['C5', 4],
];
const repeats = 2;
const leadSeconds = melody.reduce((sum, [, beats]) => sum + beats * quarter + rest, 0) * repeats;
const tailSeconds = 1.25;
const length = Math.ceil((leadSeconds + tailSeconds) * sampleRate);
const left = new Float32Array(length);
const right = new Float32Array(length);

function addBell(start, duration, frequency, pan, gain) {
  const startSample = Math.floor(start * sampleRate);
  const endSample = Math.min(length, startSample + Math.ceil((duration + 1.15) * sampleRate));
  for (let i = startSample; i < endSample; i += 1) {
    const t = (i - startSample) / sampleRate;
    if (t > duration + 1.05) continue;
    const attack = Math.min(1, t / 0.006);
    const release = t > duration ? Math.max(0, 1 - (t - duration) / 1.05) : 1;
    const envelope = attack * release * Math.exp(-t * 2.8);
    const wobble = 1 + Math.sin(t * 2.2) * 0.0015;
    const fundamental = Math.sin(2 * Math.PI * frequency * t * wobble);
    const second = Math.sin(2 * Math.PI * frequency * 2.013 * t + 0.25);
    const third = Math.sin(2 * Math.PI * frequency * 3.01 * t + 1.1);
    const fifth = Math.sin(2 * Math.PI * frequency * 5.04 * t + 0.7);
    const tone = envelope * gain * (fundamental * 0.72 + second * 0.19 + third * 0.065 + fifth * 0.025);
    left[i] += tone * (0.86 - pan * 0.12);
    right[i] += tone * (0.86 + pan * 0.12);
  }
}

let cursor = 0.42;
for (let repeat = 0; repeat < repeats; repeat += 1) {
  for (let index = 0; index < melody.length; index += 1) {
    const [name, beats] = melody[index];
    const duration = beats * quarter;
    const pan = Math.sin((index + repeat * melody.length) * 0.73) * 0.72;
    addBell(cursor, duration * 0.95, notes[name], pan, 0.34);
    cursor += duration + rest;
  }
  cursor += 0.35;
}

// Two quiet delayed reflections make the dry synthesized tone feel like a small music box.
for (const [delay, gain] of [[0.16, 0.13], [0.31, 0.065]]) {
  const offset = Math.floor(delay * sampleRate);
  for (let i = length - 1; i >= offset; i -= 1) {
    left[i] += left[i - offset] * gain;
    right[i] += right[i - offset] * gain;
  }
}

let peak = 0;
for (let i = 0; i < length; i += 1) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
const scale = peak > 0.92 ? 0.92 / peak : 1;
const pcm = Buffer.alloc(length * 4);
for (let i = 0; i < length; i += 1) {
  pcm.writeInt16LE(Math.max(-1, Math.min(1, left[i] * scale)) * 0x7fff, i * 4);
  pcm.writeInt16LE(Math.max(-1, Math.min(1, right[i] * scale)) * 0x7fff, i * 4 + 2);
}
const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + pcm.length, 4);
header.write('WAVE', 8);
header.write('fmt ', 12);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(2, 22);
header.writeUInt32LE(sampleRate, 24);
header.writeUInt32LE(sampleRate * 4, 28);
header.writeUInt16LE(4, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(pcm.length, 40);
await mkdir(dirname(output), { recursive: true });
await writeFile(output, Buffer.concat([header, pcm]));
console.log(`Generated ${output} (${(length / sampleRate).toFixed(2)}s)`);
