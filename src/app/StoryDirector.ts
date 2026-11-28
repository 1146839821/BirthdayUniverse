import { initialStory, storyTransition } from './storyState';
import type { Act, StoryAction } from './storyState';
import type { ContentConfig } from '../config/ContentConfig';
import { AudioManager } from '../core/AudioManager';
import { AssetManager } from '../core/AssetManager';
import { InputManager } from '../core/InputManager';
import type { SceneController } from '../core/SceneController';
import { CanvasExperience } from '../fallback/CanvasExperience';
import { StoryView } from '../ui/StoryView';

export class StoryDirector {
  readonly #view = new StoryView();
  readonly #audio: AudioManager;
  readonly #assets = new AssetManager();
  readonly #lifecycle = new AbortController();
  readonly #motion = matchMedia('(prefers-reduced-motion: reduce)');
  readonly #lastAct: Act = 'memories';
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
    this.#view.next.addEventListener('click', () => this.#act('next'), { signal });
    this.#view.back.addEventListener('click', () => this.#act('back'), { signal });
    this.#view.skip.addEventListener('click', () => this.#act('skip'), { signal });
    this.#view.sound.addEventListener('click', () => this.#audio.toggle(), { signal });
    new InputManager(this.#view.world, {
      hold: (held) => this.#renderer?.hold?.(held),
      drag: (dx, dy) => this.#renderer?.drag?.(dx, dy),
      tap: (x, y) => this.#renderer?.pick?.(x, y),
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
        this.#setRenderer(new CanvasExperience(this.#view.world));
      }));
    } catch {
      if (generation === this.#generation && !this.#lifecycle.signal.aborted) {
        this.#setRenderer(new CanvasExperience(this.#view.world));
      }
    }
  }

  #setRenderer(renderer: SceneController) {
    this.#renderer?.dispose();
    this.#renderer = renderer;
    this.#view.world.dataset.renderer = renderer.kind;
    if (renderer.kind !== 'webgl') delete this.#view.world.dataset.quality;
    renderer.render({ state: this.#state, elapsed: this.#elapsed, dt: 0, reduced: this.#motion.matches });
  }

  #updateView() {
    this.#view.render(this.#state, this.#lastAct, this.content.playback.allowSkip);
  }

  #act(action: StoryAction) {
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
    this.#elapsed += dt;
    if (this.#state.act === 'intro' && this.#state.phase === 'exiting' && this.#elapsed >= (this.#motion.matches ? .15 : 2.3)) {
      this.#act('arrive');
    }
    if (this.#dirty || !this.#motion.matches) {
      this.#renderer?.render({ state: this.#state, elapsed: this.#elapsed, dt, reduced: this.#motion.matches });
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
    this.#lifecycle.abort();
    this.#visibility(true);
    this.#renderer?.dispose();
  }
}
