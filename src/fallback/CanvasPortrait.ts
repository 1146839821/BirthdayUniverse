import type { ContentConfig } from '../config/ContentConfig';
import type { AssetManager } from '../core/AssetManager';
import { mountPortraitPhoto, resolvePortrait } from '../core/PortraitSource';
import type { ResolvedPortrait } from '../core/PortraitSource';
import { fitPortrait, samplePortrait } from '../effects/portraitPixels';

export class CanvasPortrait {
  readonly #abort = new AbortController();
  #portrait?: ResolvedPortrait | null;
  #pixels?: ReturnType<typeof samplePortrait>;
  #time = 0;
  #image?: HTMLImageElement;
  #photoFrame?: HTMLElement;

  constructor(
    private readonly world: HTMLElement,
    readonly content: ContentConfig,
    private readonly assets: AssetManager,
    changed: () => void,
  ) {
    void resolvePortrait(content.photos, content.heroPortraitId, assets, this.#abort.signal, content.portraitPhoto).then((entry) => {
      if (this.#abort.signal.aborted) return;
      this.#portrait = entry;
      if (entry && content.portraitMode === 'particles') this.#pixels = samplePortrait(entry.image, 1400);
      changed();
    });
  }

  render(ctx: CanvasRenderingContext2D | null, x: number, y: number, w: number, h: number, dt: number, reduced: boolean) {
    if (this.#portrait === undefined) {
      this.world.dataset.portrait = 'loading';
      this.#halo(ctx, x, y, Math.min(w, h) * .20);
      return;
    }
    if (this.#portrait && this.content.portraitMode === 'photo') {
      this.#photoFrame ??= mountPortraitPhoto(this.world, this.#portrait);
      this.world.dataset.portrait = 'revealed';
      return;
    }
    this.#time += dt;
    const phase = reduced || !ctx ? 1 : Math.min(1, this.#time / 4.8);
    this.world.dataset.portrait = this.#portrait ? phase === 1 ? 'revealed' : 'forming' : 'halo';
    if (!this.#portrait) {
      this.#halo(ctx, x, y, Math.min(w, h) * .20);
      return;
    }
    const { image, photo } = this.#portrait;
    if (!ctx) {
      if (this.#image) return;
      this.#image = document.createElement('img');
      this.#image.className = 'static-portrait';
      this.#image.src = image.src;
      this.#image.alt = photo.alt;
      this.world.append(this.#image);
      return;
    }
    const fit = fitPortrait(image.naturalWidth / image.naturalHeight, w * .75, h * .51);
    const reveal = this.#pixels?.count ? Math.max(0, (phase - .72) / .28) : Math.min(1, phase * 3);
    const build = Math.min(1, phase / .76);
    const progress = build * build * (3 - 2 * build);
    if (this.#pixels && reveal < 1) {
      const { count, target, source, color, energy } = this.#pixels;
      for (let i = 0; i < count; i++) {
        const index = i * 3;
        const dx = source[index] * w * .09 * (1 - progress) + target[index] * fit.width * progress;
        const dy = source[index + 1] * h * .07 * (1 - progress) + target[index + 1] * fit.height * progress;
        ctx.fillStyle = `rgb(${Math.round(255 * color[index])},${Math.round(255 * color[index + 1])},${Math.round(255 * color[index + 2])})`;
        ctx.globalAlpha = (1 - reveal) * (.52 + energy[i] * .48);
        ctx.fillRect(x + dx, y - dy, 2.5, 2.5);
      }
    }
    if (reveal > 0) {
      ctx.globalAlpha = reveal;
      ctx.drawImage(image, x - fit.width / 2, y - fit.height / 2, fit.width, fit.height);
    }
    ctx.globalAlpha = 1;
  }

  #halo(ctx: CanvasRenderingContext2D | null, x: number, y: number, radius: number) {
    if (!ctx) return;
    ctx.strokeStyle = '#edafd97b';
    for (let offset = 0; offset < 3; offset++) {
      ctx.beginPath();
      ctx.ellipse(x, y, radius * (1 + offset * .1), radius * (1 - offset * .16), offset * .4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  dispose() {
    this.#abort.abort();
    this.#photoFrame?.remove();
    this.#image?.remove();
    if (this.#portrait) {
      this.assets.release(this.#portrait.photo.src);
      if (this.#portrait.photo.detail) this.assets.release(this.#portrait.photo.detail);
    }
    delete this.world.dataset.portrait;
  }
}
