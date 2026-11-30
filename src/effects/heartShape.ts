import { randomFrom } from './random';

export function heartOutline(angle: number) {
  return {
    x: Math.sin(angle) ** 3,
    y: (13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle) + 2.7) / 16,
  };
}

const contour = Array.from({ length: 161 }, (_, index) => heartOutline(index / 160 * Math.PI * 2));
const arc: number[] = [0];
const area: number[] = [0];
for (let i = 1; i < contour.length; i++) {
  const a = contour[i - 1], b = contour[i];
  arc.push(arc[i - 1] + Math.hypot(a.x - b.x, a.y - b.y));
  area.push(area[i - 1] + Math.abs(a.x * b.y - a.y * b.x));
}

function atFraction(cumulative: number[], fraction: number) {
  const target = cumulative[cumulative.length - 1] * fraction;
  let low = 0, high = contour.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (cumulative[middle] <= target) low = middle;
    else high = middle;
  }
  const p = (target - cumulative[low]) / (cumulative[high] - cumulative[low]);
  const a = contour[low], b = contour[high];
  return { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p };
}

export function heartPerimeter(fraction: number) {
  return atFraction(arc, fraction);
}

export function heartPhotoSlots(photoCount: number) {
  const count = Math.min(photoCount, 40);
  const scale = Math.min(.43, 8.4 / Math.max(count, 1));
  return Array.from({ length: count }, (_, slot) => {
    const fraction = (slot + .34) / count;
    return { index: Math.floor(slot * photoCount / count), fraction, scale, ...heartPerimeter(fraction) };
  });
}

export function heartPointCloud(count: number, seed = 4108) {
  const random = randomFrom(seed);
  const targets = new Float32Array(count * 3);
  const starts = new Float32Array(count * 3);
  const warmth = new Float32Array(count);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const edge = i % 4 === 0;
    const { x, y } = atFraction(edge ? arc : area, random());
    const r = edge ? .90 + random() * .10 : Math.sqrt(random());
    const depth = Math.sqrt(1 - r ** 2) * (.47 + .53 * random());
    const offset = i * 3;
    targets.set([x * r * 3.05, y * r * 3.05, (i % 2 ? 1 : -1) * depth * .96], offset);
    starts.set([(random() - .5) * 24, (random() - .5) * 16, (random() - .5) * 14], offset);
    warmth[i] = random();
    phases[i] = random() * 22;
  }
  return { targets, starts, warmth, phases };
}
