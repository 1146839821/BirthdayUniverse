import { AmbientLight, DirectionalLight, Group } from 'three';
import type { ContentConfig } from '../config/ContentConfig';
import type { SceneFrame } from '../core/SceneController';
import { disposeParticles, ritualParticles } from '../effects/RitualParticles';
import { nicknameFireworks } from '../effects/NicknameFireworks';
import { BirthdayCake } from '../objects/BirthdayCake';
import { GiftBox } from '../objects/GiftBox';

const cap = (value: number) => Math.min(1, Math.max(0, value));
const ease = (value: number) => { const x = cap(value); return x * x * (3 - 2 * x); };

export class RitualScene {
  readonly root = new Group();
  readonly #key = new DirectionalLight('#ffe1ca', 2.75);
  readonly #rim = new DirectionalLight('#ae96fc', 2.15);
  readonly #subject: BirthdayCake | GiftBox;
  readonly #sparks;
  readonly #smoke;
  readonly #name;
  #age = 0;
  #shift = 0;
  #width = 0;
  #aspect = 1;
  #flame = 0;
  #open = 0;
  #nameEnabled = false;

  constructor(readonly act: 'wish' | 'letter', wish: ContentConfig['wish'], nickname: string) {
    this.#key.position.set(-3, 4, 6);
    this.#rim.position.set(4, 3, -4);
    const ambient = new AmbientLight('#f4dceb', .68);
    if (act === 'wish') {
      this.#key.color.set('#ffe0ca');
      this.#key.intensity = 3.45;
      this.#key.position.set(4.4, 6.2, 2.6);
      this.#rim.color.set('#a99de9');
      this.#rim.intensity = 1.48;
      this.#rim.position.set(-4.5, 2.3, 1.0);
      ambient.color.set('#beb5f0');
      ambient.intensity = .52;
      const fill = new DirectionalLight('#e895b9', .56);
      fill.position.set(-2.0, .15, 5);
      this.root.add(fill);
    }
    this.root.add(ambient, this.#key, this.#rim);
    this.#subject = act === 'wish' ? new BirthdayCake(wish.candleCount, wish.numberCandle) : new GiftBox();
    this.#sparks = ritualParticles(act === 'wish' ? 5700 : 1900, act === 'wish' ? 'fireworks' : 'gift');
    this.#smoke = this.#subject instanceof BirthdayCake
      ? ritualParticles(140, { smokeFrom: this.#subject.wickPositions })
      : undefined;
    this.#name = act === 'wish' ? nicknameFireworks(nickname) : null;
    this.root.add(this.#subject.root, this.#sparks);
    if (this.#smoke) this.#subject.root.add(this.#smoke);
    if (this.#name) this.root.add(this.#name);
  }

  get summary() {
    return { flame: this.#flame, open: this.#open, sparks: this.#sparks.visible, sparkTime: this.#sparks.material.uniforms.uTime.value, nameVisible: this.#name?.visible ?? false };
  }

  resize(width: number, aspect: number, dpr: number, budget: number) {
    this.#width = width;
    this.#aspect = aspect;
    this.#sparks.material.uniforms.uDpr.value = dpr;
    this.#sparks.material.uniforms.uScale.value = Math.min(1, Math.max(.54, aspect * 1.29));
    this.#sparks.geometry.setDrawRange(0, Math.min(budget / 2, this.#sparks.geometry.getAttribute('position').count));
    if (this.#smoke) this.#smoke.material.uniforms.uDpr.value = dpr;
    if (this.#name) {
      this.#nameEnabled = budget > 5000;
      this.#name.scale.setScalar(Math.min(1, Math.max(.64, aspect * 1.45)));
      this.#name.material.uniforms.uDpr.value = dpr;
    }
  }

  update({ state, elapsed, dt, reduced }: SceneFrame) {
    this.#age += reduced ? 0 : dt;
    const arrival = reduced ? 1 : ease(this.#age / 2.1);
    const subject = this.#subject.root;
    const t = reduced ? 0 : this.#age;
    const cake = this.#subject instanceof BirthdayCake;
    const height = this.#width / this.#aspect;
    const shortLandscape = cake && height <= 520 && this.#aspect >= 1.45;
    const portrait = this.#aspect < .85;
    subject.position.x = shortLandscape ? -1.62 * this.#aspect : 0;
    subject.position.y = (shortLandscape ? -1.19 : cake && portrait ? -.56 : -.08)
      - (1 - arrival) * 2.6 + Math.sin(t * 1.22) * .052;
    const subjectScale = cake ? (shortLandscape ? 1.39 : portrait ? .99 : 1.27) : (this.#aspect < .65 ? .93 : 1);
    subject.scale.setScalar((.75 + arrival * .25) * subjectScale);
    subject.rotation.set(cake ? shortLandscape ? .33 : .285 : .135,
      cake ? .035 + Math.sin(t * .33) * .089 : -.28 + Math.sin(t * .38) * .21, 0);
    const { uTime } = this.#sparks.material.uniforms;
    if (this.#subject instanceof BirthdayCake) {
      const blowing = state.wish === 'extinguishing';
      this.#flame = state.wish === 'lit' ? 1 : blowing ? 1 - ease(elapsed / (reduced ? .28 : .48)) : 0;
      this.#subject.update(t, this.#flame);
      this.#sparks.position.x = shortLandscape ? subject.position.x : 0;
      if (this.#name) this.#name.position.x = this.#sparks.position.x;
      this.#sparks.visible = state.wish === 'fireworks' || state.wish === 'celebrated';
      uTime.value = reduced || state.wish === 'celebrated' ? 2.08 : Math.max(0, elapsed + .05);
      if (state.wish === 'celebrated' && !reduced) this.#sparks.visible = false;
      if (this.#smoke) {
        this.#smoke.visible = blowing && !reduced;
        this.#smoke.material.uniforms.uTime.value = elapsed;
      }
      if (this.#name) {
        this.#name.visible = this.#nameEnabled && !reduced && state.wish === 'fireworks' && elapsed > 1.95 && elapsed < 4.75;
        this.#name.material.uniforms.uTime.value = Math.max(0, elapsed - 1.95);
      }
    } else {
      this.#open = state.letter === 'open' ? 1 : state.letter === 'opening' ? ease(elapsed / (reduced ? .34 : 2.23)) : 0;
      this.#subject.update(this.#open, t);
      const reading = state.letter === 'open';
      this.#shift += (Number(reading) - this.#shift) * (reduced ? 1 : Math.min(1, dt * 5));
      subject.position.x = this.#width >= 770 ? -3.05 * this.#shift : 0;
      subject.position.y += this.#width < 770 ? .93 * this.#shift : 0;
      subject.scale.multiplyScalar(1 - this.#shift * .16);
      this.#sparks.position.copy(subject.position);
      this.#sparks.visible = state.letter !== 'sealed' && (reduced || state.letter === 'opening' || elapsed < 1.3);
      uTime.value = reduced ? 1.46 : reading ? elapsed + 2.4 : elapsed;
    }
  }

  dispose() {
    this.root.removeFromParent();
    if (this.#smoke) disposeParticles(this.#smoke);
    if (this.#name) disposeParticles(this.#name);
    disposeParticles(this.#sparks);
    this.#subject.dispose();
  }
}
