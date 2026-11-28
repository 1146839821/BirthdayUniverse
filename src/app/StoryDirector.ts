import { initialStory, storyTransition } from './storyState';
import type { Act, StoryAction } from './storyState';
import type { ContentConfig } from '../config/ContentConfig';
import { AudioManager } from '../core/AudioManager';
import { AssetManager } from '../core/AssetManager';
import { InputManager } from '../core/InputManager';
import type { SceneController } from '../core/SceneController';
import { CanvasExperience } from '../fallback/CanvasExperience';
import { StoryView } from '../ui/StoryView';
import { PhotoDialog } from '../ui/PhotoDialog';

export class StoryDirector {
  readonly #view = new StoryView();
  readonly #audio: AudioManager;
  readonly #assets = new AssetManager();
  readonly #lifecycle = new AbortController();
  readonly #motion = matchMedia('(prefers-reduced-motion: reduce)');
  readonly #lastAct: Act = 'portrait';
  readonly #dialog: PhotoDialog;
  #photoIndex = 0;
  #renderer?: SceneController;
  #state = initialStory;
  #elapsed = 0;
  #previous = 0;
  #request = 0;
  #suspended = false;
  #generation = 0;
  #dirty = true;

  constructor(private readonly content: ContentConfig) {
    this.#audio = new AudioManager(content.audio);
    this.#audio.onchange = () => this.#view.renderSound(this.#audio.state);
    const { signal } = this.#lifecycle;
    this.#dialog = new PhotoDialog(content.photos, this.#assets, (open, index) => {
      this.#photoIndex = index;
      this.#renderer?.hold?.(open);
      document.body.dataset.photoOpen = String(open);
      this.#dirty = true;
    }, signal);
    this.#view.next.addEventListener('click', () => this.#act('next'), { signal });
    this.#view.back.addEventListener('click', () => this.#act('back'), { signal });
    this.#view.skip.addEventListener('click', () => this.#act('skip'), { signal });
    this.#view.sound.addEventListener('click', () => this.#audio.toggle(), { signal });
    this.#view.photoOpen.addEventListener('click', () => this.#dialog.open(this.#photoIndex), { signal });
    this.#view.photoPrev.addEventListener('click', () => this.#selectPhoto(-1), { signal });
    this.#view.photoNext.addEventListener('click', () => this.#selectPhoto(1), { signal });
    new InputManager(this.#view.world, {
      hold: (held) => this.#renderer?.hold?.(held),
      drag: (dx, dy) => this.#renderer?.drag?.(dx, dy),
      tap: (x, y) => {
        const index = this.#renderer?.pick?.(x, y);
        if (typeof index === 'number' && this.#state.act === 'memories') this.#dialog.open(index);
      },
    }, signal);
    document.addEventListener('visibilitychange', () => this.#visibility(document.hidden), { signal });
    window.addEventListener('pagehide', (event) => {
      if (event.persisted) this.#visibility(true);
      else this.dispose();
    }, { signal });
    window.addEventListener('pageshow', () => this.#visibility(document.hidden), { signal });
    window.addEventListener('resize', () => { this.#renderer?.resize(); this.#dirty = true; }, { signal, passive: true });
    this.#view.renderSound(this.#audio.state);
    this.#updateView();
    this.#visibility(document.hidden);
    this.#schedule();
    void this.#mountWebGl();
  }

  get assets() { return this.#assets; }

  async #mountWebGl() {
    const generation = ++this.#generation;
    try {
      const { RenderEngine } = await import('../core/RenderEngine');
      if (generation !== this.#generation || this.#lifecycle.signal.aborted) return;
      this.#setRenderer(new RenderEngine(this.#view.world, () => {
        this.#setRenderer(new CanvasExperience(this.#view.world, this.content, this.#assets, () => { this.#dirty = true; }));
      }, this.content, this.#assets, () => { this.#dirty = true; }, this.#qualityOverride()));
    } catch {
      if (generation === this.#generation && !this.#lifecycle.signal.aborted) {
        this.#setRenderer(new CanvasExperience(this.#view.world, this.content, this.#assets, () => { this.#dirty = true; }));
      }
    }
  }

  #qualityOverride() {
    if (!import.meta.env.DEV && import.meta.env.VITE_E2E !== '1') return undefined;
    const quality = new URLSearchParams(location.search).get('quality');
    return quality === 'high' || quality === 'medium' || quality === 'low' ? quality : undefined;
  }

  #setRenderer(renderer: SceneController) {
    this.#renderer?.dispose();
    this.#renderer = renderer;
    this.#view.world.dataset.renderer = renderer.kind;
    if (renderer.kind !== 'webgl') delete this.#view.world.dataset.quality;
    renderer.render({ state: this.#state, elapsed: this.#elapsed, dt: 0, reduced: this.#motion.matches });
  }

  #updateView() {
    this.#view.render(this.#state, this.#lastAct, this.content.playback.allowSkip, this.content.recipientName, this.content.photos.length);
    if (this.#state.act === 'heart') this.#view.next.disabled = !this.#motion.matches && this.#elapsed < 4.8;
  }

  #selectPhoto(delta: number) {
    const count = this.content.photos.length;
    if (count < 2) return;
    this.#photoIndex = (this.#photoIndex + delta + count) % count;
    this.#renderer?.select?.(this.#photoIndex);
    this.#view.photoOpen.textContent = `查看照片 ${this.#photoIndex + 1} / ${count}`;
    this.#dirty = true;
  }

  #act(action: StoryAction) {
    if (this.#dialog.visible) return;
    if (action === 'next' && this.#state.act === 'heart' && !this.#motion.matches && this.#elapsed < 4.8) return;
    const next = storyTransition(this.#state, action, this.#lastAct);
    if (next === this.#state) return;
    if (action === 'next' && this.#state.act === 'intro') this.#audio.start();
    if (action === 'replay') this.#audio.rewind();
    this.#state = next;
    this.#elapsed = 0;
    this.#dirty = true;
    this.#updateView();
  }

  #schedule() {
    if (!this.#request && !this.#suspended) this.#request = requestAnimationFrame(this.#tick);
  }

  #tick = (now: number) => {
    this.#request = 0;
    const dt = this.#previous ? Math.min((now - this.#previous) / 1000, .08) : 0;
    this.#previous = now;
    if (!this.#dialog.visible) this.#elapsed += dt;
    if (this.#state.act === 'intro' && this.#state.phase === 'exiting' && this.#elapsed >= (this.#motion.matches ? .15 : 2.3)) {
      this.#act('arrive');
    }
    if (this.#state.act === 'heart' && this.#view.next.disabled && (this.#motion.matches || this.#elapsed >= 4.8)) this.#view.next.disabled = false;
    if (this.#dirty || (!this.#motion.matches && !this.#dialog.visible)) {
      this.#renderer?.render({ state: this.#state, elapsed: this.#elapsed, dt: this.#dirty && this.#motion.matches ? 0 : dt, reduced: this.#motion.matches });
      this.#dirty = false;
    }
    this.#schedule();
  };

  #visibility(hidden: boolean) {
    this.#suspended = hidden;
    this.#audio.visibility(hidden);
    if (hidden) {
      cancelAnimationFrame(this.#request);
      this.#request = 0;
      this.#previous = 0;
    } else {
      this.#schedule();
    }
  }

  dispose() {
    this.#dialog.close();
    this.#lifecycle.abort();
    this.#visibility(true);
    this.#renderer?.dispose();
  }
}
