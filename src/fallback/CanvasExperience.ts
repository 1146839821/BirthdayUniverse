import type { SceneController, SceneFrame } from '../core/SceneController';
import { randomFrom } from '../effects/random';

export class CanvasExperience implements SceneController {
  readonly kind: 'canvas' | 'static';
  readonly #canvas = document.createElement('canvas');
  readonly #ctx = this.#canvas.getContext('2d');
  readonly #stars;
  #width = 1;
  #height = 1;
  #time = 0;
  #drawAfter = 0;

  constructor(private readonly world: HTMLElement) {
    const random = randomFrom(64);
    this.#stars = Array.from({ length: 270 }, () => ({
      x: random(), y: random(), size: .3 + random() ** 3 * 1.4, pulse: random() * 8,
    }));
    this.kind = this.#ctx ? 'canvas' : 'static';
    if (this.#ctx) this.world.replaceChildren(this.#canvas);
    this.resize();
  }

  resize() {
    this.#width = Math.max(1, this.world.clientWidth);
    this.#height = Math.max(1, this.world.clientHeight);
    this.#canvas.width = this.#width;
    this.#canvas.height = this.#height;
    this.#drawAfter = 0;
  }

  render(frame: SceneFrame) {
    const ctx = this.#ctx;
    if (!ctx) return;
    this.#time += frame.dt;
    if (this.#time < this.#drawAfter && frame.dt !== 0) return;
    this.#drawAfter = this.#time + 1 / 27;
    const { state, elapsed, reduced } = frame;
    const t = reduced ? 0 : this.#time;
    const w = this.#width, h = this.#height;
    const cx = w * .5, cy = h * (w > h && h <= 520 ? .31 : .37);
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

  dispose() {
    this.#canvas.remove();
  }
}
