import { randomFrom } from './random';

export function fitPortrait(aspect: number, width: number, height: number) {
  const h = Math.min(height, width / aspect);
  return { width: h * aspect, height: h };
}

export function samplePortraitPixels(pixels: Uint8ClampedArray, width: number, height: number) {
  const target = new Float32Array(width * height * 3);
  const source = new Float32Array(target.length);
  const color = new Float32Array(target.length);
  const energy = new Float32Array(width * height);
  const random = randomFrom(71854);
  let count = 0;
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const cell = (row * width + col) * 4;
      const alpha = pixels[cell + 3] / 255;
      if (alpha < .10) continue;
      const i = count * 3;
      target.set([(col + .5) / width - .5, .5 - (row + .5) / height, (random() - .5) * .24], i);
      source.set([(random() - .5) * 15, (random() - .5) * 11, (random() - .5) * 7], i);
      const r = pixels[cell] / 255, g = pixels[cell + 1] / 255, b = pixels[cell + 2] / 255;
      color.set([r, g, b], i);
      energy[count] = (.26 + .74 * (.21 * r + .72 * g + .07 * b)) * alpha;
      count++;
    }
  }
  for (let i = count - 1; i > 0; i--) {
    const other = Math.floor(random() * (i + 1));
    for (const attribute of [target, source, color]) {
      for (let channel = 0; channel < 3; channel++) {
        const a = i * 3 + channel, b = other * 3 + channel;
        const previous = attribute[a];
        attribute[a] = attribute[b];
        attribute[b] = previous;
      }
    }
    const previous = energy[i];
    energy[i] = energy[other];
    energy[other] = previous;
  }
  return {
    target: target.subarray(0, count * 3), source: source.subarray(0, count * 3),
    color: color.subarray(0, count * 3), energy: energy.subarray(0, count), count,
  };
}

export function samplePortrait(image: HTMLImageElement, budget: number) {
  const canvas = document.createElement('canvas');
  const aspect = image.naturalWidth / image.naturalHeight;
  const fit = fitPortrait(aspect, Math.min(512, image.naturalWidth), Math.min(512, image.naturalHeight, Math.sqrt(budget / aspect)));
  canvas.width = Math.max(1, Math.floor(fit.width));
  canvas.height = Math.max(1, Math.floor(fit.height));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  try {
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return samplePortraitPixels(pixels.data, pixels.width, pixels.height);
  } catch {
    return null;
  }
}
