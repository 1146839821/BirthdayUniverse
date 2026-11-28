import { mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const width = 760;
const height = 960;
const palettes = [
  [[8, 12, 36], [154, 87, 136], [252, 190, 151], [34, 26, 64]],
  [[9, 19, 47], [91, 104, 147], [203, 217, 214], [30, 45, 73]],
  [[20, 13, 42], [178, 94, 116], [255, 209, 153], [66, 28, 53]],
  [[10, 16, 37], [64, 113, 137], [218, 231, 212], [26, 50, 67]],
  [[26, 11, 33], [141, 83, 133], [253, 192, 180], [46, 30, 69]],
];
const directory = fileURLToPath(new URL('../public/demo/photos/', import.meta.url));
mkdirSync(directory, { recursive: true });

function landscape(id) {
  let seed = id * 743 + 59;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const mix = (a, b, f) => a + (b - a) * f;
  const table = Float32Array.from({ length: 4096 }, random);
  const noise = (x, y = 0) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const f = x - ix, g = y - iy;
    const xw = f * f * (3 - 2 * f), yw = g * g * (3 - 2 * g);
    const a = table[((iy & 63) << 6) + (ix & 63)];
    const b = table[((iy & 63) << 6) + ((ix + 1) & 63)];
    const c = table[(((iy + 1) & 63) << 6) + (ix & 63)];
    const d = table[(((iy + 1) & 63) << 6) + ((ix + 1) & 63)];
    return mix(mix(a, b, xw), mix(c, d, xw), yw);
  };
  const [night, sunset, moon, land] = palettes[id % palettes.length];
  const moonX = .22 + random() * .54, moonY = .19 + random() * .18, moonR = .031 + random() * .044;
  const dunes = id % 4 === 2, ocean = id % 4 === 1;
  const curves = Array.from({ length: 5 }, (_, layer) => Array.from({ length: width }, (_, px) => {
    const x = px / width, lane = id + layer * 8;
    const ridge = dunes ? noise(x * 3.2 + lane) : noise(x * (4 + layer) + lane) * .70 + noise(x * 21 + lane) * .22 + noise(x * 51 + lane) * .08;
    return .58 + layer * .073 + (ridge - .5) * (ocean ? .088 : .24);
  }));
  const dust = new Map();
  for (let i = 0; i < 320; i++) {
    const x = Math.floor(random() * width), y = Math.floor(random() * height * .56);
    dust.set(y * width + x, random() ** 2 * 144);
  }
  const rgb = Buffer.alloc(width * height * 3);
  for (let py = 0; py < height; py++) {
    const y = py / height;
    for (let px = 0; px < width; px++) {
      const x = px / width, offset = py * width + px;
      const distance = Math.hypot(x - moonX, (y - moonY) * height / width);
      const haze = Math.exp(-Math.pow((y - .59) / .28, 2)) * .88;
      const glow = Math.exp(-distance * (id % 3 === 1 ? 12 : 18)) * .45;
      const wisps = noise(x * 4 + id, y * 36) * noise(x * 16, y * 16 + id);
      const cloud = Math.max(0, wisps - .21) * (.38 + haze) * 46;
      const lunarMask = (id % 5 === 3 && Math.hypot(x - moonX + moonR * .47, (y - moonY) * height / width + moonR * .15) < moonR * .91);
      const disc = distance < moonR && !lunarMask;
      const ground = curves.findLastIndex((line, layer) => y > line[px] && (!ocean || layer <= 1 || y > .78));
      const grain = (random() - .5) * 5;
      const star = dust.get(offset) ?? 0;
      for (let channel = 0; channel < 3; channel++) {
        let value = mix(night[channel], sunset[channel], haze) + moon[channel] * glow + cloud + star + grain;
        if (disc) value = moon[channel] * (.79 + noise(x * 91, y * 98) * .21) + 16;
        if (ocean && y > .61 && ground < 2) {
          const reflection = Math.max(0, 1 - Math.abs(x - moonX) * (7 - y * 3));
          const ripple = Math.pow(noise(x * 19, y * 270), 4);
          value = land[channel] * 1.55 + reflection * ripple * moon[channel] * .65 + grain;
        }
        if (ground >= 0 && (!ocean || ground >= 2 || y < .65)) {
          const profile = curves[ground];
          const rim = Math.max(0, 1 - (y - profile[px]) * 81);
          const depth = Math.max(0.3, 1.03 - ground * .145);
          const texture = noise(x * 62, y * 30) * (dunes ? 11 : 6);
          value = land[channel] * depth + (4 - ground) * sunset[channel] * .065 + rim * moon[channel] * .13 + texture + grain;
        }
        const vignette = 1 - (Math.pow((x - .5) * 2, 2) + Math.pow((y - .5) * 2, 2)) * .13;
        rgb[offset * 3 + channel] = Math.min(255, Math.max(0, value * vignette));
      }
    }
  }
  return rgb;
}

for (let id = 1; id <= 20; id++) {
  const rgb = landscape(id);
  const name = String(id).padStart(2, '0');
  for (const [size, suffix] of [[400, ''], [760, '-detail']]) {
    const result = spawnSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pixel_format', 'rgb24', '-video_size', `${width}x${height}`, '-i', 'pipe:0', '-vf', `scale=${size}:-2`, '-frames:v', '1', '-q:v', '4', `${directory}${name}${suffix}.jpg`], { input: rgb });
    if (result.status !== 0) throw new Error(result.error?.message ?? result.stderr.toString());
  }
}
