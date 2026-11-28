export type Quality = 'high' | 'medium' | 'low';

export const qualitySettings = {
  high: { dpr: 2, stars: 3300, particles: 52_000 },
  medium: { dpr: 1.5, stars: 1500, particles: 12_000 },
  low: { dpr: 1, stars: 620, particles: 3_800 },
} as const;

export class QualityManager {
  #slow = 0;
  #samples = 0;
  #cooldown = 0;
  #exhausted = false;

  constructor(public level: Quality, private readonly locked = false) {}

  static forDevice(coarse: boolean, maxTextureSize: number, override?: Quality): QualityManager {
    return new QualityManager(override ?? (maxTextureSize < 4096 ? 'low' : coarse ? 'medium' : 'high'), !!override);
  }

  sample(seconds: number): boolean {
    if (this.locked || seconds <= 0 || this.#exhausted) return false;
    if (this.#cooldown > 0) {
      this.#cooldown -= seconds;
      return false;
    }
    this.#samples++;
    const limit = this.level === 'high' ? 1 / 35 : this.level === 'medium' ? 1 / 24 : 1 / 16;
    this.#slow += Number(seconds > limit);
    if (this.#samples < 120) return false;
    const downgrade = this.#slow >= 76;
    this.#samples = 0;
    this.#slow = 0;
    if (!downgrade) return false;
    if (this.level === 'low') {
      this.#exhausted = true;
      return false;
    }
    this.level = this.level === 'high' ? 'medium' : 'low';
    this.#cooldown = 5;
    return true;
  }

  get exhausted() { return this.#exhausted; }

  resetSample() {
    this.#slow = 0;
    this.#samples = 0;
  }
}
