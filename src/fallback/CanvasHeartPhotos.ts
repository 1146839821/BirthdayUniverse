import type { Photo } from '../config/ContentConfig';
import type { AssetManager } from '../core/AssetManager';
import { heartPhotoSlots } from '../effects/heartShape';

export class CanvasHeartPhotos {
  readonly #slots;
  readonly #images = new Map<number, HTMLImageElement>();
  #active = true;

  constructor(private readonly photos: Photo[], private readonly assets: AssetManager, changed: () => void) {
    this.#slots = heartPhotoSlots(photos.length);
    let next = 0;
    const worker = async () => {
      while (this.#active && next < this.#slots.length) {
        const { index } = this.#slots[next++];
        const image = await assets.image(photos[index].src);
        if (image && this.#active) {
          this.#images.set(index, image);
          changed();
        }
      }
    };
    for (let i = 0; i < Math.min(4, this.#slots.length); i++) void worker();
  }

  draw(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, progress: number) {
    for (const { index, x, y, scale } of this.#slots) {
      const image = this.#images.get(index);
      if (!image) continue;
      const width = size * scale * .67;
      const height = width * 1.23;
      const pad = Math.max(1, width * .055);
      const fit = Math.min((width - 2 * pad) / image.naturalWidth, (height - 2 * pad) / image.naturalHeight);
      const a = image.naturalWidth * fit, b = image.naturalHeight * fit;
      const radius = size * (1.14 + (1 - progress) ** 2 * .68);
      const left = cx + x * radius;
      const top = cy - y * radius;
      ctx.save();
      ctx.translate(left, top);
      ctx.rotate(-x * .19);
      ctx.globalAlpha = Math.min(1, progress * 1.7);
      ctx.fillStyle = '#f4d8d7';
      ctx.fillRect(-width / 2, -height / 2, width, height);
      ctx.drawImage(image, -a / 2, -b / 2, a, b);
      ctx.restore();
    }
  }

  dispose() {
    this.#active = false;
    for (const { index } of this.#slots) this.assets.release(this.photos[index].src);
    this.#images.clear();
  }
}
