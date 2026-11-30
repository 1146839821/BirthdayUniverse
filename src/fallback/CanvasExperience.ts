import type { SceneController, SceneFrame } from '../core/SceneController';
import { randomFrom } from '../effects/random';
import { heartOutline } from '../effects/heartShape';
import type { ContentConfig } from '../config/ContentConfig';
import type { AssetManager } from '../core/AssetManager';
import { CanvasPortrait } from './CanvasPortrait';
import { CanvasHeartPhotos } from './CanvasHeartPhotos';
import { drawCanvasRitual } from './CanvasRitual';

export class CanvasExperience implements SceneController {
  readonly kind: 'canvas' | 'static';
  readonly #canvas = document.createElement('canvas');
  readonly #ctx = this.#canvas.getContext('2d');
  readonly #stars;
  #width = 1;
  #height = 1;
  #time = 0;
  #drawAfter = 0;
  #index = 0;
  #act = '';
  #image?: HTMLImageElement | null;
  #disposed = false;
  #portrait?: CanvasPortrait;
  #heartPhotos?: CanvasHeartPhotos;
  #drag = 0;
  #staticImage?: HTMLImageElement;
  readonly #heart;

  constructor(
    private readonly world: HTMLElement,
    private readonly content: ContentConfig,
    private readonly assets: AssetManager,
    private readonly changed: () => void,
  ) {
    const random = randomFrom(64);
    this.#stars = Array.from({ length: 270 }, () => ({
      x: random(), y: random(), size: .3 + random() ** 3 * 1.4, pulse: random() * 8,
    }));
    this.#heart = Array.from({ length: 1150 }, (_, index) => ({
      ...heartOutline(random() * Math.PI * 2), scale: index % 5 ? Math.sqrt(random()) : .95, phase: random() * 6.28,
    }));
    this.kind = this.#ctx ? 'canvas' : 'static';
    if (this.#ctx) this.world.replaceChildren(this.#canvas);
    else {
      this.#staticImage = document.createElement('img');
      this.#staticImage.className = 'static-portrait static-memory';
      this.#staticImage.alt = '';
      this.#staticImage.hidden = true;
      this.world.append(this.#staticImage);
      if (this.content.wish.numberCandle !== null) this.world.dataset.numberCandle = String(this.content.wish.numberCandle);
    }
    this.resize();
  }

  get photos() { return this.content.photos; }

  resize() {
    this.#width = Math.max(1, this.world.clientWidth);
    this.#height = Math.max(1, this.world.clientHeight);
    this.#canvas.width = this.#width;
    this.#canvas.height = this.#height;
    this.#drawAfter = 0;
  }

  render(frame: SceneFrame) {
    const ctx = this.#ctx;
    const { state, elapsed, reduced } = frame;
    const w = this.#width, h = this.#height;
    const cx = w * .5, cy = h * (w > h && h <= 520 ? .31 : .37);
    if (this.#act !== state.act) {
      const lastPhoto = this.#act === 'memories' ? this.photos[this.#index] : null;
      if (lastPhoto) this.assets.release(lastPhoto.src);
      this.#act = state.act;
      if (this.#staticImage) this.#staticImage.hidden = true;
      this.#portrait?.dispose();
      this.#portrait = undefined;
      this.#heartPhotos?.dispose();
      this.#heartPhotos = undefined;
      if (this.#act === 'memories') this.select(this.#index);
      if (this.#act === 'heart' && ctx) this.#heartPhotos = new CanvasHeartPhotos(this.photos, this.assets, this.changed);
      if (this.#act === 'portrait') this.#portrait = new CanvasPortrait(this.world, this.content, this.assets, this.changed);
    }
    if (!ctx) {
      this.#portrait?.render(null, cx, cy, w, h, frame.dt, reduced);
      return;
    }
    this.#time += frame.dt;
    if (this.#time < this.#drawAfter && frame.dt !== 0) return;
    this.#drawAfter = this.#time + 1 / 27;
    const t = reduced ? 0 : this.#time;
    ctx.clearRect(0, 0, w, h);
    const flight = state.act === 'intro' && state.phase === 'exiting' && !reduced ? Math.min(1, elapsed / 2.3) : 0;
    for (const [index, star] of this.#stars.entries()) {
      const scale = 1 + flight * (index % 7) * .20;
      const x = cx + (star.x * w - cx) * scale;
      const y = cy + (star.y * h - cy) * scale;
      ctx.globalAlpha = .27 + .45 * (.5 + .5 * Math.sin(star.pulse + t * .8));
      ctx.fillStyle = index % 5 === 0 ? '#ffc5d9' : '#e8dbfc';
      ctx.fillRect(x, y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
    this.#portrait?.render(ctx, cx, cy, w, h, Math.max(frame.dt, reduced ? 0 : 1 / 27), reduced);
    if (state.act === 'wish' || state.act === 'letter') drawCanvasRitual(ctx, w, h, this.content.wish, frame);
    if (state.act === 'memories' && this.photos.length) {
      const width = Math.min(w * .55, h * .42, 310), height = width * 1.24;
      ctx.fillStyle = '#f4d8d7';
      ctx.fillRect(cx - width / 2, cy - height / 2, width, height);
      if (this.#image) {
        const scale = Math.min((width - 14) / this.#image.width, (height - 24) / this.#image.height);
        const a = this.#image.width * scale, b = this.#image.height * scale;
        ctx.drawImage(this.#image, cx - a / 2, cy - b / 2 - 4, a, b);
      } else {
        ctx.fillStyle = '#503456';
        ctx.fillRect(cx - width / 2 + 7, cy - height / 2 + 7, width - 14, height - 24);
      }
    }
    if (state.act === 'heart') {
      const size = Math.min(w * .37, h * .24);
      const p = reduced ? 1 : Math.min(1, elapsed / 4);
      const extent = (1 - p) ** 2 * size;
      for (const [i, dot] of this.#heart.entries()) {
        const x = cx + dot.x * dot.scale * size + Math.sin(dot.phase) * extent;
        const y = cy - dot.y * dot.scale * size + Math.cos(dot.phase) * extent;
        ctx.fillStyle = i % 6 ? '#eda1c8' : '#ffe4ad';
        ctx.globalAlpha = .42 + .42 * (reduced ? .7 : Math.sin(t + dot.phase) ** 2);
        ctx.fillRect(x, y, 1.5, 1.5);
      }
      ctx.globalAlpha = 1;
      this.#heartPhotos?.draw(ctx, cx, cy, size, p);
    }
    if (state.act !== 'intro') return;
    const radius = Math.min(w, h) * (.18 + flight * .20);
    const light = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    light.addColorStop(0, '#fff3d7');
    light.addColorStop(.03, '#ffd7acc9');
    light.addColorStop(.19, '#f292b376');
    light.addColorStop(1, '#f292b300');
    ctx.fillStyle = light;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.fillStyle = '#ffebcd';
    const ray = radius * .27;
    ctx.fillRect(cx - ray, cy - .5, ray * 2, 1);
    ctx.fillRect(cx - .5, cy - ray, 1, ray * 2);
  }

  select(index: number) {
    const previous = this.photos[this.#index]?.src;
    if (previous && this.#index !== index) this.assets.release(previous);
    this.#index = index;
    this.#image = undefined;
    if (this.#staticImage) this.#staticImage.hidden = true;
    const photo = this.photos[index];
    if (!photo) return;
    void this.assets.image(photo.src).then((image) => {
      if (this.#index !== index || this.#act !== 'memories' || this.#disposed) return;
      this.#image = image;
      if (this.#staticImage && image) {
        this.#staticImage.src = image.src;
        this.#staticImage.hidden = false;
      }
      this.changed();
    });
  }

  hold(held: boolean) { if (!held) this.#drag = 0; }

  drag(dx: number) {
    if (this.#act !== 'memories' || this.photos.length < 2) return;
    this.#drag += dx;
    if (Math.abs(this.#drag) < 55) return;
    const next = (this.#index - Math.sign(this.#drag) + this.photos.length) % this.photos.length;
    this.#drag = 0;
    this.select(next);
    return next;
  }

  pick(x: number, y: number) {
    if (this.#act !== 'memories' || !this.photos.length) return undefined;
    const bounds = this.world.getBoundingClientRect();
    if (Math.abs(x - bounds.left - bounds.width / 2) < bounds.width * .28 && Math.abs(y - bounds.top - bounds.height * .37) < bounds.height * .22) return this.#index;
    return undefined;
  }

  dispose() {
    this.#disposed = true;
    this.#portrait?.dispose();
    this.#heartPhotos?.dispose();
    this.#staticImage?.remove();
    this.#canvas.remove();
  }
}
