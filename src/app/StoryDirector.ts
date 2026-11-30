import { initialStory, storyTransition } from './storyState';
import type { Act, StoryAction } from './storyState';
import type { ContentConfig } from '../config/ContentConfig';
import { AudioManager } from '../core/AudioManager';
import { AssetManager } from '../core/AssetManager';
import { InputManager } from '../core/InputManager';
import type { SceneController } from '../core/SceneController';
import type { GraphicsEvent } from '../core/RenderEngine';
import { CanvasExperience } from '../fallback/CanvasExperience';
import { StoryView } from '../ui/StoryView';
import { PhotoDialog } from '../ui/PhotoDialog';
import { LetterView } from '../ui/LetterView';
import { AnniversaryExtras } from '../ui/AnniversaryExtras';

export class StoryDirector {
  readonly #view = new StoryView();
  readonly #audio: AudioManager;
  readonly #assets: AssetManager;
  readonly #lifecycle = new AbortController();
  readonly #motion = matchMedia('(prefers-reduced-motion: reduce)');
  readonly #lastAct: Act = 'letter';
  readonly #dialog: PhotoDialog;
  readonly #letter: LetterView;
  readonly #extras: AnniversaryExtras;
  #photoIndex = 0;
  #renderer?: SceneController;
  #state = initialStory;
  #elapsed = 0;
  #previous = 0;
  #request = 0;
  #suspended = false;
  #generation = 0;
  #dirty = true;
  #portraitHold = 0;
  #recoveryTimer = 0;
  #recovering = false;
  #recoveryAttempted = false;

  constructor(private readonly content: ContentConfig, assets = new AssetManager()) {
    this.#assets = assets;
    this.#audio = new AudioManager(content.audio);
    this.#letter = new LetterView(content);
    this.#audio.onchange = () => {
      this.#view.renderSound(this.#audio.state);
      this.#letter.renderVoice(this.#audio.voiceState);
    };
    const { signal } = this.#lifecycle;
    this.#dialog = new PhotoDialog(content.photos, this.#assets, (open, index) => {
      this.#photoIndex = index;
      this.#renderer?.hold?.(open);
      document.body.dataset.photoOpen = String(open);
      this.#state = storyTransition(this.#state, open ? 'photo-open' : 'photo-close', this.#lastAct);
      this.#updateView();
      this.#dirty = true;
    }, signal);
    this.#extras = new AnniversaryExtras(content, (index) => this.#dialog.open(index), (held) => this.#renderer?.hold?.(held), signal);
    this.#view.next.addEventListener('click', () => this.#act('next'), { signal });
    this.#view.back.addEventListener('click', () => this.#act('back'), { signal });
    this.#view.skip.addEventListener('click', () => this.#act('skip'), { signal });
    this.#view.sound.addEventListener('click', () => this.#audio.toggle(), { signal });
    this.#letter.replay.addEventListener('click', () => this.#act('replay'), { signal });
    this.#letter.memories.addEventListener('click', () => this.#act('memories'), { signal });
    this.#letter.voice.addEventListener('click', () => this.#audio.toggleVoice(), { signal });
    this.#view.photoOpen.addEventListener('click', () => this.#dialog.open(this.#photoIndex), { signal });
    this.#view.photoPrev.addEventListener('click', () => this.#selectPhoto(-1), { signal });
    this.#view.photoNext.addEventListener('click', () => this.#selectPhoto(1), { signal });
    new InputManager(this.#view.world, {
      hold: (held) => this.#renderer?.hold?.(held),
      drag: (dx, dy) => {
        const chosen = this.#renderer?.drag?.(dx, dy);
        if (typeof chosen === 'number') {
          this.#photoIndex = chosen;
          this.#view.photoOpen.textContent = `查看照片 ${chosen + 1} / ${this.content.photos.length}`;
        }
      },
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
    window.addEventListener('resize', this.#resize, { signal, passive: true });
    window.visualViewport?.addEventListener('resize', this.#resize, { signal, passive: true });
    this.#motion.addEventListener?.('change', () => { this.#dirty = true; }, { signal });
    this.#view.renderSound(this.#audio.state);
    this.#letter.renderVoice(this.#audio.voiceState);
    this.#updateView();
    this.#resize();
    this.#visibility(document.hidden);
    if (!document.hidden) this.#audio.start();
    this.#schedule();
    void this.#mountWebGl();
  }

  get assets() { return this.#assets; }

  async #mountWebGl() {
    const generation = ++this.#generation;
    try {
      const { RenderEngine } = await import('../core/RenderEngine');
      if (generation !== this.#generation || this.#lifecycle.signal.aborted) return;
      this.#setRenderer(new RenderEngine(this.#view.world, this.#graphics, this.content, this.#assets, () => { this.#dirty = true; }, this.#qualityOverride()));
    } catch {
      if (generation === this.#generation && !this.#lifecycle.signal.aborted) {
        this.#fallback();
      }
    }
  }

  #resize = () => {
    document.documentElement.style.setProperty('--app-height', `${window.innerHeight}px`);
    if (!this.#recovering) this.#renderer?.resize();
    this.#dirty = true;
  };

  #fallback() {
    this.#finishRecovery();
    this.#setRenderer(new CanvasExperience(this.#view.world, this.content, this.#assets, () => { this.#dirty = true; }));
  }

  #finishRecovery() {
    window.clearTimeout(this.#recoveryTimer);
    this.#recovering = false;
    this.#view.recovering(false);
    this.#previous = 0;
    this.#dirty = true;
    this.#schedule();
  }

  #graphics = (event: GraphicsEvent) => {
    if (this.#renderer?.kind !== 'webgl') return;
    if (event === 'restored') {
      if (!this.#recovering) return;
      this.#finishRecovery();
      this.#view.world.dataset.renderer = 'webgl';
      this.#renderer.resize();
      return;
    }
    if (event === 'unstable' || this.#recoveryAttempted) {
      this.#fallback();
      return;
    }
    this.#recoveryAttempted = true;
    this.#recovering = true;
    this.#renderer.suspend?.();
    this.#view.world.dataset.renderer = 'recovering';
    this.#view.recovering(true);
    cancelAnimationFrame(this.#request);
    this.#request = 0;
    this.#recoveryTimer = window.setTimeout(() => this.#fallback(), 3000);
  };

  #qualityOverride() {
    if (!import.meta.env.DEV && import.meta.env.VITE_E2E !== '1') return undefined;
    const quality = new URLSearchParams(location.search).get('quality');
    return quality === 'high' || quality === 'medium' || quality === 'low' ? quality : undefined;
  }

  #setRenderer(renderer: SceneController) {
    this.#renderer?.dispose();
    this.#renderer = renderer;
    this.#view.world.dataset.renderer = renderer.kind;
    if (renderer.kind !== 'webgl') {
      delete this.#view.world.dataset.quality;
      delete this.#view.world.dataset.renderStats;
      delete this.#view.world.dataset.ritual;
      delete this.#view.world.dataset.portrait;
    }
    if (this.#state.act === 'memories') renderer.select?.(this.#photoIndex);
    renderer.render({ state: this.#state, elapsed: this.#elapsed, dt: 0, reduced: this.#motion.matches });
  }

  #updateView() {
    this.#view.render(this.#state, this.content.playback.allowSkip, this.content.recipientName, this.content.photos.length);
    this.#syncControls();
    const opened = this.#state.act === 'letter' && this.#state.letter === 'open';
    this.#letter.render(opened);
    this.#extras.render(this.#state.act, opened);
  }

  #syncControls() {
    const { act, phase, wish, letter } = this.#state;
    const settling = act !== 'intro' && this.#elapsed < .20;
    const departing = act === 'intro' && phase === 'exiting';
    const readyToArrive = departing && !this.content.playback.autoAdvance && this.#elapsed >= (this.#motion.matches ? .15 : 2.3);
    const busy = (departing && !readyToArrive) ||
      (act === 'heart' && !this.#motion.matches && this.#elapsed < 4.8) ||
      (act === 'portrait' && !this.#portraitReady()) ||
      (act === 'wish' && (wish === 'extinguishing' || wish === 'fireworks')) ||
      (act === 'letter' && letter === 'opening');
    if (this.#view.next.disabled !== (busy || settling)) this.#view.next.disabled = busy || settling;
    if (this.#view.skip.disabled !== settling) this.#view.skip.disabled = settling;
    if (readyToArrive && this.#view.next.textContent !== '走进回忆') this.#view.next.textContent = '走进回忆';
  }

  #portraitReady() {
    return this.#portraitHold >= (this.#motion.matches ? .08 : 1.8);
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
    if (this.#dialog.visible || this.#extras.visible) return;
    if (action === 'next' && this.#view.next.disabled) return;
    if (action === 'skip' && (!this.content.playback.allowSkip || this.#view.skip.disabled)) return;
    if (action === 'next' && this.#state.act === 'intro' && this.#state.phase === 'exiting' && !this.content.playback.autoAdvance) {
      if (this.#elapsed >= (this.#motion.matches ? .15 : 2.3)) this.#act('arrive');
      return;
    }
    const next = storyTransition(this.#state, action, this.#lastAct);
    if (next === this.#state) return;
    if (action === 'next' && this.#state.act === 'intro') this.#audio.start();
    if (this.#state.act === 'letter' && next.act !== 'letter') this.#audio.pauseVoice(true);
    if (action === 'replay') this.#audio.rewind();
    this.#state = next;
    this.#elapsed = 0;
    this.#portraitHold = 0;
    this.#dirty = true;
    this.#updateView();
  }

  #schedule() {
    if (!this.#request && !this.#suspended && !this.#recovering) this.#request = requestAnimationFrame(this.#tick);
  }

  #tick = (now: number) => {
    this.#request = 0;
    const dt = this.#previous ? Math.min((now - this.#previous) / 1000, .08) : 0;
    this.#previous = now;
    this.#audio.update(dt);
    const examining = this.#dialog.visible || this.#extras.visible;
    if (!examining) this.#elapsed += dt;
    if (this.#state.act === 'intro' && this.#state.phase === 'exiting' && this.#elapsed >= (this.#motion.matches ? .15 : 2.3)) {
      if (this.content.playback.autoAdvance) this.#act('arrive');
    }
    if (this.#state.act === 'portrait') {
      const portrait = this.#view.world.dataset.portrait;
      if (portrait === 'revealed' || portrait === 'halo') this.#portraitHold += dt;
    }
    if (this.#state.act === 'wish') {
      if (this.#state.wish === 'extinguishing' && this.#elapsed >= (this.#motion.matches ? .3 : 1.35)) this.#act('blow-done');
      else if (this.#state.wish === 'fireworks' && this.#elapsed >= (this.#motion.matches ? 1 : 5.3)) this.#act('fireworks-done');
    }
    if (this.#state.act === 'letter' && this.#state.letter === 'opening' && this.#elapsed >= (this.#motion.matches ? .4 : 2.4)) this.#act('open-done');
    this.#syncControls();
    if (this.#dirty || (!this.#motion.matches && !examining)) {
      try {
        this.#renderer?.render({ state: this.#state, elapsed: this.#elapsed, dt: this.#dirty && this.#motion.matches ? 0 : dt, reduced: this.#motion.matches });
      } catch (error) {
        if (this.#renderer?.kind !== 'webgl') throw error;
        this.#fallback();
      }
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
      this.#renderer?.suspend?.();
    } else {
      this.#schedule();
    }
  }

  dispose() {
    this.#dialog.close();
    this.#extras.close();
    window.clearTimeout(this.#recoveryTimer);
    this.#lifecycle.abort();
    this.#visibility(true);
    this.#renderer?.dispose();
  }
}
