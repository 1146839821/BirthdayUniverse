import { PerspectiveCamera, Scene, Vector2, WebGLRenderer } from 'three';
import { gsap } from 'gsap';
import { createSpace } from '../effects/Space';
import { QualityManager, qualitySettings } from './QualityManager';
import type { Quality } from './QualityManager';
import type { SceneController, SceneFrame } from './SceneController';
import { defaultContent } from '../config/ContentConfig';
import type { ContentConfig } from '../config/ContentConfig';
import type { AssetManager } from './AssetManager';
import { MemorySpace } from '../scenes/MemorySpace';
import { PortraitScene } from '../scenes/PortraitScene';
import { RitualScene } from '../scenes/RitualScene';

const flightEase = gsap.parseEase('power2.inOut');
gsap.ticker.sleep();
export type GraphicsEvent = 'lost' | 'restored' | 'unstable';

export class RenderEngine implements SceneController {
  readonly kind = 'webgl';
  readonly #canvas = document.createElement('canvas');
  readonly #renderer: WebGLRenderer;
  readonly #scene = new Scene();
  readonly #camera = new PerspectiveCamera(43, 1, .1, 200);
  readonly #space: ReturnType<typeof createSpace>;
  readonly #quality: QualityManager;
  #baseDistance = 15;
  #time = 0;
  #center = new Vector2();
  #memories?: MemorySpace;
  #portrait?: PortraitScene;
  #ritual?: RitualScene;
  #dpr = 1;
  #aspect = 1;
  #arrival = 0;
  #arrivalAmplitude = 0;
  #lastFlight = 0;
  #lastAct = 'intro';
  #onLost = (event: Event) => {
    event.preventDefault();
    this.graphics('lost');
  };
  #onRestored = () => this.graphics('restored');

  constructor(
    private readonly world: HTMLElement,
    private readonly graphics: (event: GraphicsEvent) => void,
    private readonly content: ContentConfig,
    private readonly assets: AssetManager,
    private readonly changed: () => void,
    override?: Quality,
  ) {
    const context = this.#canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'default' });
    if (!context) throw new Error('WebGL2 unavailable');
    this.#renderer = new WebGLRenderer({ canvas: this.#canvas, context, alpha: false, antialias: false, stencil: false });
    this.#quality = QualityManager.forDevice(matchMedia('(pointer: coarse)').matches, this.#renderer.capabilities.maxTextureSize, override);
    this.#space = createSpace();
    this.#scene.add(this.#space.backdrop, this.#space.stars, this.#space.origin);
    this.#canvas.addEventListener('webglcontextlost', this.#onLost);
    this.#canvas.addEventListener('webglcontextrestored', this.#onRestored);
    this.world.replaceChildren(this.#canvas);
    this.world.dataset.quality = this.#quality.level;
    this.resize();
  }

  resize() {
    const w = Math.max(1, this.world.clientWidth), h = Math.max(1, this.world.clientHeight);
    const settings = qualitySettings[this.#quality.level];
    const dpr = Math.min(window.devicePixelRatio || 1, settings.dpr);
    this.#dpr = dpr;
    const offset = h * (w > h && h <= 520 ? .19 : .13);
    this.#camera.setViewOffset(w, h, 0, offset, w, h);
    this.#baseDistance = Math.max(15, 8.6 * h / w);
    this.#aspect = w / h;
    this.#renderer.setPixelRatio(dpr);
    this.#renderer.setSize(w, h, false);
    this.#center.set(this.#canvas.width * .5, (h / 2 + offset) * dpr);
    this.#space.stars.geometry.setDrawRange(0, settings.stars);
    this.#space.galaxy.geometry.setDrawRange(0, Math.min(1600, Math.floor(settings.stars * .7)));
    for (const points of [this.#space.stars, this.#space.galaxy]) {
      points.material.uniforms.uDpr.value = dpr;
      points.material.uniforms.uCenter.value = this.#center;
    }
    this.#memories?.resize(settings.particles, dpr);
    this.#resizePortrait();
    this.#ritual?.resize(w, this.#aspect, dpr, settings.particles);
  }

  #resizePortrait() {
    const worldHeight = 2 * this.#baseDistance * Math.tan(43 * Math.PI / 360);
    this.#portrait?.resize(qualitySettings[this.#quality.level].particles, this.#dpr, Math.min(8.7, worldHeight * this.#aspect * .77), Math.min(6.1, worldHeight * .55));
  }

  render({ state, elapsed, dt, reduced }: SceneFrame) {
    if (!reduced && this.#quality.sample(dt)) {
      this.world.dataset.quality = this.#quality.level;
      this.resize();
    }
    if (this.#quality.exhausted) {
      this.graphics('unstable');
      return;
    }
    this.#time += reduced ? 0 : dt;
    const departing = state.act === 'intro' && state.phase === 'exiting' && !reduced;
    const flight = departing ? flightEase(Math.min(1, elapsed / 2.3)) : 0;
    if (state.act === 'memories' && this.#lastAct === 'intro') {
      this.#arrival = 1.8;
      this.#arrivalAmplitude = this.#lastFlight;
    }
    this.#lastAct = state.act;
    this.#lastFlight = flight;
    this.#arrival = state.act === 'intro' || reduced ? 0 : Math.max(0, this.#arrival - dt);
    const surge = Math.max(flight, flightEase(this.#arrival / 1.8) * this.#arrivalAmplitude);
    const heartDistance = state.act === 'heart' ? Math.max(0, (.76 - this.#aspect) * 10) * (reduced ? 1 : flightEase(Math.min(elapsed / 4.8, 1))) : 0;
    this.#camera.position.set(Math.sin(this.#time * .19) * .24, Math.cos(this.#time * .14) * .12, this.#baseDistance - surge * 6 + heartDistance);
    this.#camera.lookAt(0, 0, -2);
    this.#space.origin.visible = state.act === 'intro';
    this.#space.galaxy.rotation.y = this.#time * .077 + flight * .39;
    this.#space.beacon.quaternion.copy(this.#camera.quaternion);
    this.#space.beacon.scale.setScalar(1 + flight * .9 + Math.sin(this.#time * 1.2) * .052);
    for (const points of [this.#space.stars, this.#space.galaxy]) {
      points.material.uniforms.uTime.value = this.#time;
      points.material.uniforms.uWarp.value = surge * .9;
    }
    if (state.act === 'memories' || state.act === 'heart' || departing) {
      if (!this.#memories) {
        this.#memories = new MemorySpace(this.content.photos, this.assets, this.changed);
        this.#memories.resize(qualitySettings[this.#quality.level].particles, this.#dpr);
        this.#scene.add(this.#memories.root);
      }
      this.#memories.update({ state, elapsed, dt, reduced });
    } else {
      this.#memories?.dispose();
      this.#memories = undefined;
    }
    if (state.act === 'portrait') {
      if (!this.#portrait) {
        this.#portrait = new PortraitScene(this.content, this.assets, this.changed);
        this.#scene.add(this.#portrait.root);
        this.#resizePortrait();
      }
      this.#portrait.root.quaternion.copy(this.#camera.quaternion);
      this.#portrait.update({ state, elapsed, dt, reduced });
      this.world.dataset.portrait = this.#portrait.phase;
    } else if (this.#portrait) {
      this.#portrait.dispose();
      this.#portrait = undefined;
      delete this.world.dataset.portrait;
    }
    if (state.act === 'wish' || state.act === 'letter') {
      if (this.#ritual?.act !== state.act) {
        this.#ritual?.dispose();
        const nickname = this.content.features.nicknameFireworks && this.content.recipientName !== defaultContent.recipientName ? this.content.recipientName : '';
        this.#ritual = new RitualScene(state.act, this.content.wish.candleCount, nickname);
        this.#scene.add(this.#ritual.root);
        this.#ritual.resize(this.world.clientWidth, this.#aspect, this.#dpr, qualitySettings[this.#quality.level].particles);
      }
      this.#ritual.update({ state, elapsed, dt, reduced });
    } else if (this.#ritual) {
      this.#ritual.dispose();
      this.#ritual = undefined;
    }
    const dimmed = state.act === 'wish' && state.wish === 'extinguishing';
    this.#space.backdrop.material.color.setScalar(dimmed ? 1 - .59 * Math.sin(Math.PI * Math.min(1, elapsed / (reduced ? .3 : 1.35))) : 1);
    this.#renderer.render(this.#scene, this.#camera);
    if (import.meta.env.VITE_E2E === '1') {
      this.world.dataset.resources = `${this.#renderer.info.memory.geometries}/${this.#renderer.info.memory.textures}`;
      this.world.dataset.frames = this.#memories?.counts ?? '';
      this.world.dataset.portraitEvidence = JSON.stringify(this.#portrait?.summary ?? null);
      this.world.dataset.ritual = JSON.stringify(this.#ritual?.summary ?? null);
      const { calls, triangles, points } = this.#renderer.info.render;
      this.world.dataset.renderStats = JSON.stringify({ calls, triangles, points, dpr: this.#dpr });
    }
  }

  hold(held: boolean) { this.#memories?.hold(held); }
  drag(dx: number, dy: number) { this.#memories?.drag(dx, dy); }
  pick(x: number, y: number) { return this.#memories?.pick(this.#camera, this.#canvas.getBoundingClientRect(), x, y); }
  select(index: number) { this.#memories?.select(index); }
  suspend() { this.#quality.resetSample(); }

  dispose() {
    this.#canvas.removeEventListener('webglcontextlost', this.#onLost);
    this.#canvas.removeEventListener('webglcontextrestored', this.#onRestored);
    const { backdrop, stars, galaxy, beacon, texture } = this.#space;
    for (const object of [backdrop, stars, galaxy, beacon]) {
      object.geometry.dispose();
      object.material.dispose();
    }
    texture?.dispose();
    this.#memories?.dispose();
    this.#portrait?.dispose();
    this.#ritual?.dispose();
    this.#renderer.dispose();
    this.#renderer.forceContextLoss();
    this.#canvas.remove();
  }
}
