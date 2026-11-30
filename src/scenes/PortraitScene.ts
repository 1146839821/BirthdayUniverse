import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry,
  Points, ShaderMaterial, SRGBColorSpace, Texture, TorusGeometry, Vector2,
} from 'three';
import type { ContentConfig } from '../config/ContentConfig';
import type { AssetManager } from '../core/AssetManager';
import { mountPortraitPhoto, resolvePortrait } from '../core/PortraitSource';
import type { ResolvedPortrait } from '../core/PortraitSource';
import type { SceneFrame } from '../core/SceneController';
import { fitPortrait, samplePortrait } from '../effects/portraitPixels';

export type PortraitPhase = 'loading' | 'forming' | 'revealed' | 'halo';
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => value * value * (3 - 2 * value);

export class PortraitScene {
  readonly root = new Group();
  readonly #abort = new AbortController();
  readonly #plane = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ opacity: 0, transparent: true, toneMapped: false, depthWrite: false }));
  readonly #ring = new Group();
  readonly #haloGeometry = new TorusGeometry(2.64, .009, 6, 120);
  readonly #haloMaterial = new MeshBasicMaterial({ color: '#edafd9', transparent: true, opacity: .48 });
  #pixels?: Points<BufferGeometry, ShaderMaterial>;
  #resolved: ResolvedPortrait | null | undefined;
  #photoFrame?: HTMLElement;
  #budget = 11_000;
  #dpr = 1;
  #width = 6.7;
  #height = 5.4;
  #time = 0;
  phase: PortraitPhase = 'loading';

  constructor(content: ContentConfig, private readonly assets: AssetManager, private readonly changed: () => void, world: HTMLElement) {
    this.#plane.visible = false;
    this.#plane.renderOrder = 3;
    this.root.add(this.#plane, this.#ring);
    for (let i = 0; i < 3; i++) {
      const ring = new Mesh(this.#haloGeometry, this.#haloMaterial);
      ring.rotation.set((i - 1) * .69, (i - 1) * .37, .1);
      ring.scale.setScalar(1 + i * .085);
      this.#ring.add(ring);
    }
    window.setTimeout(() => {
      if (this.#abort.signal.aborted) return;
      void resolvePortrait(content.photos, content.heroPortraitId, this.assets, this.#abort.signal, content.portraitPhoto).then((result) => {
        if (this.#abort.signal.aborted) return;
        this.#resolved = result;
        if (result) {
          if (content.portraitMode === 'photo') this.#photoFrame = mountPortraitPhoto(world, result);
          else this.#build(result.image);
        }
        this.changed();
      });
    }, 0);
  }

  get summary() {
    const position = this.#pixels?.geometry.getAttribute('position');
    const drawn = this.#pixels?.geometry.drawRange.count ?? 0;
    return {
      phase: this.phase,
      count: Math.min(position?.count ?? 0, drawn),
      selected: this.#resolved?.photo.id ?? '',
      ratio: this.#photoFrame && this.#resolved
        ? this.#resolved.image.naturalWidth / this.#resolved.image.naturalHeight
        : this.#plane.scale.x / this.#plane.scale.y,
    };
  }

  #build(image: HTMLImageElement) {
    const map = new Texture(image);
    map.colorSpace = SRGBColorSpace;
    map.needsUpdate = true;
    this.#plane.material.map = map;
    this.#plane.material.needsUpdate = true;
    const cloud = samplePortrait(image, this.#budget);
    if (cloud?.count) {
      const geometry = new BufferGeometry()
        .setAttribute('position', new BufferAttribute(cloud.target, 3))
        .setAttribute('aSource', new BufferAttribute(cloud.source, 3))
        .setAttribute('aColor', new BufferAttribute(cloud.color, 3))
        .setAttribute('aEnergy', new BufferAttribute(cloud.energy, 1));
      const material = new ShaderMaterial({
        uniforms: { uFit: { value: new Vector2() }, uProgress: { value: 0 }, uOpacity: { value: 1 }, uDpr: { value: this.#dpr } },
        vertexShader: `
          attribute vec3 aSource, aColor;
          attribute float aEnergy;
          uniform vec2 uFit;
          uniform float uProgress, uDpr, uOpacity;
          varying vec3 vColor;
          varying float vAlpha;
          void main() {
            float t = clamp(uProgress * 1.3 - .3 * fract(aSource.x * 6.), 0., 1.);
            float f = smoothstep(0.,1.,t);
            float angle = (1. - f) * 1.8;
            mat2 spin = mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
            vec3 target = vec3(position.xy * uFit, position.z * (1. - f));
            vec3 origin = vec3(spin * aSource.xy, aSource.z);
            vec4 eye = modelViewMatrix * vec4(mix(origin, target, f), 1.);
            gl_Position = projectionMatrix * eye;
            gl_PointSize = uDpr * clamp((24. + 37. * aEnergy) / -eye.z, 1.7, 7.);
            vColor = mix(vec3(.93,.60,.78), aColor, .36 + .64 * f);
            vAlpha = uOpacity * (.33 + aEnergy*.56);
          }`,
        fragmentShader: `
          varying vec3 vColor;
          varying float vAlpha;
          void main() {
            float d = length(gl_PointCoord - .5)*2.;
            float a = exp(-d*d*4.4) * (1. - smoothstep(.7,1.,d));
            gl_FragColor = vec4(vColor, a * vAlpha);
          }`,
        blending: AdditiveBlending, depthWrite: false, transparent: true,
      });
      this.#pixels = new Points(geometry, material);
      this.#pixels.frustumCulled = false;
      this.#pixels.renderOrder = 2;
      this.root.add(this.#pixels);
    }
    this.resize(this.#budget, this.#dpr, this.#width, this.#height);
  }

  resize(budget: number, dpr: number, width: number, height: number) {
    this.#budget = Math.min(48_000, budget);
    this.#dpr = dpr;
    this.#width = width;
    this.#height = height;
    if (!this.#resolved) return;
    const { naturalWidth, naturalHeight } = this.#resolved.image;
    const fit = fitPortrait(naturalWidth / naturalHeight, width, height);
    this.#plane.scale.set(fit.width, fit.height, 1);
    if (!this.#pixels) return;
    const count = this.#pixels.geometry.getAttribute('position').count;
    this.#pixels.geometry.setDrawRange(0, Math.min(count, this.#budget));
    this.#pixels.material.uniforms.uFit.value.set(fit.width, fit.height);
    this.#pixels.material.uniforms.uDpr.value = dpr;
  }

  update({ dt, reduced }: SceneFrame) {
    if (this.#resolved === undefined) {
      this.phase = 'loading';
      return;
    }
    if (this.#photoFrame) {
      this.#ring.visible = false;
      this.phase = 'revealed';
      return;
    }
    this.#time += dt;
    const p = reduced ? 1 : clamp(this.#time / 5.6);
    const reveal = smooth(clamp((p - .70) / .30));
    this.#ring.rotation.z = reduced ? .1 : this.#time * .074;
    this.#haloMaterial.opacity = this.#resolved ? .42 * (1 - reveal) : .58;
    this.#ring.visible = !this.#resolved || reveal < 1;
    this.#plane.visible = !!this.#resolved && reveal > 0;
    this.#plane.material.opacity = reveal;
    if (this.#pixels) {
      this.#pixels.visible = reveal < .996;
      this.#pixels.material.uniforms.uProgress.value = clamp(p / .75);
      this.#pixels.material.uniforms.uOpacity.value = 1 - reveal;
    }
    this.phase = !this.#resolved ? 'halo' : p >= 1 ? 'revealed' : 'forming';
  }

  dispose() {
    this.#abort.abort();
    this.#photoFrame?.remove();
    const photo = this.#resolved?.photo;
    if (photo) {
      this.assets.release(photo.src);
      if (photo.detail) this.assets.release(photo.detail);
    }
    this.root.removeFromParent();
    this.#plane.material.map?.dispose();
    this.#plane.material.dispose();
    this.#plane.geometry.dispose();
    this.#haloGeometry.dispose();
    this.#haloMaterial.dispose();
    this.#pixels?.geometry.dispose();
    this.#pixels?.material.dispose();
  }
}
