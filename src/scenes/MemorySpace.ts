import {
  BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Raycaster, SRGBColorSpace,
  Texture, Vector2, Vector3,
} from 'three';
import type { PerspectiveCamera } from 'three';
import type { Photo } from '../config/ContentConfig';
import type { AssetManager } from '../core/AssetManager';
import type { SceneFrame } from '../core/SceneController';
import { createHeartParticles } from '../effects/HeartParticles';
import { heartPhotoSlots } from '../effects/heartShape';

const faceWidth = 1.42;
const faceHeight = 1.72;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

interface Frame {
  group: Group;
  photo: Mesh<PlaneGeometry, MeshBasicMaterial>;
  from: Vector3;
  scatter: Vector3;
}

function missingPhoto() {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 224;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const tint = ctx.createLinearGradient(0, 0, 180, 224);
  tint.addColorStop(0, '#604063');
  tint.addColorStop(1, '#19172f');
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 192, 224);
  ctx.fillStyle = '#f5c7de';
  ctx.textAlign = 'center';
  ctx.font = '45px Georgia';
  ctx.fillText('✦', 96, 112);
  ctx.font = '14px sans-serif';
  ctx.fillText('星光回忆', 96, 148);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function photoMap(image: HTMLImageElement, { focus }: Photo) {
  const texture = new Texture(image);
  texture.colorSpace = SRGBColorSpace;
  const ratio = image.naturalWidth / image.naturalHeight;
  const target = faceWidth / faceHeight;
  texture.repeat.set(Math.min(1, target / ratio), Math.min(1, ratio / target));
  texture.offset.set(
    Math.max(0, Math.min(1 - texture.repeat.x, focus.x - texture.repeat.x / 2)),
    Math.max(0, Math.min(1 - texture.repeat.y, 1 - focus.y - texture.repeat.y / 2)),
  );
  texture.needsUpdate = true;
  return texture;
}

export class MemorySpace {
  readonly root = new Group();
  readonly #frames: Frame[] = [];
  readonly #heartSlots;
  readonly #faces: Frame['photo'][] = [];
  readonly #frameGeometry = new BoxGeometry(1.57, 2.01, .075);
  readonly #frameMaterial = new MeshBasicMaterial({ color: '#f4d8d7' });
  readonly #faceGeometry = new PlaneGeometry(faceWidth, faceHeight);
  readonly #missing = missingPhoto();
  readonly #heart = createHeartParticles(49_000);
  readonly #abort = new AbortController();
  readonly #ray = new Raycaster();
  readonly #screen = new Vector2();
  readonly #target = new Vector3();
  #act = '';
  #autoSpin = 0;
  #userSpin = 0;
  #tilt = 0;
  #held = false;
  #rest = 0;
  #loaded = 0;

  constructor(
    private readonly photos: Photo[],
    private readonly assets: AssetManager,
    private readonly changed: () => void,
  ) {
    this.#heartSlots = new Map(heartPhotoSlots(photos.length).map((slot) => [slot.index, slot]));
    this.root.add(this.#heart);
    for (const [index] of photos.entries()) {
      const group = new Group();
      const photo = new Mesh(this.#faceGeometry, new MeshBasicMaterial({
        map: this.#missing, color: this.#missing ? 0xffffff : 0x56324d, toneMapped: false,
      }));
      photo.position.set(0, .066, .045);
      photo.userData.index = index;
      const scatter = new Vector3(Math.cos(index * 2.4) * (4.5 + index % 3), Math.sin(index * 2.4) * 4.3, (index % 5) - 3);
      group.add(new Mesh(this.#frameGeometry, this.#frameMaterial), photo);
      this.root.add(group);
      this.#frames.push({ group, photo, scatter, from: new Vector3() });
      this.#faces.push(photo);
    }
    let cursor = 0;
    const worker = async () => {
      while (!this.#abort.signal.aborted && cursor < photos.length) {
        const index = cursor++;
        const spec = photos[index];
        const image = await this.assets.image(spec.src);
        if (!image || this.#abort.signal.aborted) continue;
        const material = this.#frames[index].photo.material;
        material.map = photoMap(image, spec);
        material.color.set(0xffffff);
        material.needsUpdate = true;
        this.#loaded++;
        this.changed();
      }
    };
    window.setTimeout(() => {
      for (let i = 0; i < Math.min(4, photos.length); i++) void worker();
    }, 0);
  }

  get counts() { return `${this.#loaded}/${this.#frames.length}`; }
  get heartPhotoCount() { return this.#act === 'heart' ? this.#heartSlots.size : 0; }

  resize(particles: number, dpr: number) {
    this.#heart.geometry.setDrawRange(0, Math.min(49_000, particles));
    this.#heart.material.uniforms.uDpr.value = dpr;
    this.#heart.material.uniforms.uStrength.value = particles > 20_000 ? .66 : particles > 5000 ? .95 : 1.2;
  }

  #memoryPoint(index: number, out: Vector3) {
    const count = this.#frames.length;
    if (count === 1) return out.set(0, 0, 1.7);
    const centered = index - (count - 1) * .5;
    const spacing = Math.min(Math.PI * 2 / count, .55) * (count >= 12 ? 1.65 : 1);
    const angle = centered * spacing + this.#userSpin + this.#autoSpin;
    return out.set(
      Math.sin(angle) * (count <= 5 ? 3.25 : 4.4),
      centered / (count - 1) * (count >= 12 ? 4.4 : 3.3) + Math.sin(angle * 1.4) * .32 + this.#tilt,
      Math.cos(angle) * 2.4,
    );
  }

  update({ state, elapsed, dt, reduced }: SceneFrame) {
    const isHeart = state.act === 'heart';
    const newAct = this.#act !== state.act;
    this.root.visible = state.act === 'memories' || isHeart;
    if (!this.root.visible) return;
    this.#heart.visible = isHeart;
    const count = this.#frames.length;
    if (!isHeart) {
      this.#rest = Math.max(0, this.#rest - dt);
      if (!reduced && !this.#held && !this.#rest) this.#autoSpin += dt * .125;
      for (const [index, { group }] of this.#frames.entries()) {
        const entrance = reduced ? 1 : smooth(clamp((elapsed - Math.min(index * .023, .7)) / 1.7));
        const pose = this.#memoryPoint(index, this.#target);
        group.visible = true;
        group.position.set(pose.x * (.65 + .35 * entrance), pose.y, pose.z - (1 - entrance) * (13 + index % 4));
        group.rotation.set(0, pose.x * .084, Math.sin(index * 1.8) * .11);
        group.scale.setScalar((count > 28 ? .83 : 1) * (.6 + entrance * .4));
      }
    } else {
      const morph = reduced ? 1 : smooth(clamp((elapsed - .72) / 4.2));
      const scatter = reduced ? 1 : smooth(clamp(elapsed / .92));
      const yaw = reduced ? -.20 : Math.sin(elapsed * .39) * .35 - .12;
      for (const [index, frame] of this.#frames.entries()) {
        if (newAct) {
          if (this.#act === 'memories') frame.from.copy(frame.group.position);
          else this.#memoryPoint(index, frame.from);
        }
        const slot = this.#heartSlots.get(index);
        frame.group.visible = Boolean(slot) || morph < .93;
        const x = (slot?.x ?? 0) * 3.55;
        const z = .67 + Math.cos((slot?.fraction ?? 0) * Math.PI * 4) * .18;
        this.#target.set(x * Math.cos(yaw) + z * Math.sin(yaw), (slot?.y ?? 0) * 3.55, z * Math.cos(yaw) - x * Math.sin(yaw));
        frame.group.position.copy(frame.from).lerp(frame.scatter, scatter).lerp(this.#target, morph);
        frame.group.rotation.set(0, yaw + (slot?.x ?? 0) * .12, -.19 * (slot?.x ?? 0));
        frame.group.scale.setScalar(1 - morph * (1 - (slot?.scale ?? .01)));
      }
      this.#heart.rotation.y = yaw;
      this.#heart.material.uniforms.uTime.value = reduced ? 0 : elapsed;
      this.#heart.material.uniforms.uProgress.value = reduced ? 1 : clamp(elapsed / 4.8);
    }
    this.#act = state.act;
  }

  hold(held: boolean) {
    this.#held = held;
    if (!held) this.#rest = 2;
  }

  drag(dx: number, dy: number) {
    if (this.#act !== 'memories') return;
    this.#userSpin += dx * .009;
    this.#tilt = Math.max(-.55, Math.min(.55, this.#tilt - dy * .005));
    this.changed();
  }

  select(index: number) {
    const count = this.#frames.length;
    const spacing = Math.min(Math.PI * 2 / count, .55) * (count >= 12 ? 1.65 : 1);
    this.#userSpin = -(index - (count - 1) * .5) * spacing - this.#autoSpin;
    this.#rest = 2;
    this.changed();
  }

  pick(camera: PerspectiveCamera, bounds: DOMRect, x: number, y: number) {
    if (this.#act !== 'memories') return undefined;
    this.#screen.set((x - bounds.left) / bounds.width * 2 - 1, 1 - (y - bounds.top) / bounds.height * 2);
    this.#ray.setFromCamera(this.#screen, camera);
    return this.#ray.intersectObjects(this.#faces, false)[0]?.object.userData.index as number | undefined;
  }

  dispose() {
    this.#abort.abort();
    this.root.removeFromParent();
    for (const { photo } of this.#frames) {
      if (photo.material.map !== this.#missing) photo.material.map?.dispose();
      photo.material.dispose();
    }
    for (const { src } of this.photos) this.assets.release(src);
    this.#missing?.dispose();
    this.#frameMaterial.dispose();
    this.#frameGeometry.dispose();
    this.#faceGeometry.dispose();
    this.#heart.geometry.dispose();
    this.#heart.material.dispose();
  }
}
