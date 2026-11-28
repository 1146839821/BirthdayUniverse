import { PerspectiveCamera, Scene, Vector2, WebGLRenderer } from 'three';
import { gsap } from 'gsap';
import { createSpace } from '../effects/Space';
import { QualityManager, qualitySettings } from './QualityManager';
import type { Quality } from './QualityManager';
import type { SceneController, SceneFrame } from './SceneController';

const flightEase = gsap.parseEase('power2.inOut');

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
  #onLost = (event: Event) => {
    event.preventDefault();
    this.unavailable();
  };

  constructor(
    private readonly world: HTMLElement,
    private readonly unavailable: () => void,
    override?: Quality,
  ) {
    const context = this.#canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'default' });
    if (!context) throw new Error('WebGL2 unavailable');
    this.#renderer = new WebGLRenderer({ canvas: this.#canvas, context, alpha: false, antialias: false, stencil: false });
    this.#quality = QualityManager.forDevice(matchMedia('(pointer: coarse)').matches, this.#renderer.capabilities.maxTextureSize, override);
    this.#space = createSpace();
    this.#scene.add(this.#space.backdrop, this.#space.stars, this.#space.origin);
    this.#canvas.addEventListener('webglcontextlost', this.#onLost);
    this.world.replaceChildren(this.#canvas);
    this.world.dataset.quality = this.#quality.level;
    this.resize();
  }

  resize() {
    const w = Math.max(1, this.world.clientWidth), h = Math.max(1, this.world.clientHeight);
    const settings = qualitySettings[this.#quality.level];
    const dpr = Math.min(window.devicePixelRatio || 1, settings.dpr);
    const offset = h * (w > h && h <= 520 ? .19 : .13);
    this.#camera.setViewOffset(w, h, 0, offset, w, h);
    this.#baseDistance = Math.max(15, 8.6 * h / w);
    this.#renderer.setPixelRatio(dpr);
    this.#renderer.setSize(w, h, false);
    this.#center.set(this.#canvas.width * .5, (h / 2 + offset) * dpr);
    this.#space.stars.geometry.setDrawRange(0, settings.stars);
    this.#space.galaxy.geometry.setDrawRange(0, Math.min(1600, Math.floor(settings.stars * .7)));
    for (const points of [this.#space.stars, this.#space.galaxy]) {
      points.material.uniforms.uDpr.value = dpr;
      points.material.uniforms.uCenter.value = this.#center;
    }
  }

  render({ state, elapsed, dt, reduced }: SceneFrame) {
    if (!reduced && this.#quality.sample(dt)) {
      this.world.dataset.quality = this.#quality.level;
      this.resize();
    }
    this.#time += reduced ? 0 : dt;
    const departing = state.act === 'intro' && state.phase === 'exiting' && !reduced;
    const flight = departing ? flightEase(Math.min(1, elapsed / 2.3)) : 0;
    const arrival = state.act === 'intro' || reduced ? 0 : 1 - flightEase(Math.min(elapsed, 1.8) / 1.8);
    const surge = Math.max(flight, arrival);
    this.#camera.position.set(Math.sin(this.#time * .19) * .24, Math.cos(this.#time * .14) * .12, this.#baseDistance - surge * 6);
    this.#camera.lookAt(0, 0, -2);
    this.#space.origin.visible = state.act === 'intro';
    this.#space.galaxy.rotation.y = this.#time * .077 + flight * .39;
    this.#space.beacon.quaternion.copy(this.#camera.quaternion);
    this.#space.beacon.scale.setScalar(1 + flight * .9 + Math.sin(this.#time * 1.2) * .052);
    for (const points of [this.#space.stars, this.#space.galaxy]) {
      points.material.uniforms.uTime.value = this.#time;
      points.material.uniforms.uWarp.value = surge * .9;
    }
    this.#renderer.render(this.#scene, this.#camera);
  }

  dispose() {
    this.#canvas.removeEventListener('webglcontextlost', this.#onLost);
    const { backdrop, stars, galaxy, beacon, texture } = this.#space;
    for (const object of [backdrop, stars, galaxy, beacon]) {
      object.geometry.dispose();
      object.material.dispose();
    }
    texture?.dispose();
    this.#renderer.dispose();
    this.#renderer.forceContextLoss();
    this.#canvas.remove();
  }
}
