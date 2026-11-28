import { assetUrl } from '../config/ContentConfig';
import type { ContentConfig } from '../config/ContentConfig';

export type AudioState = 'unavailable' | 'paused' | 'pending' | 'playing' | 'blocked';

export class AudioManager {
  readonly bgm?: HTMLAudioElement;
  #state: AudioState;
  #attempt = 0;
  #wanted = false;
  #hidden = false;
  #started = false;
  onchange?: () => void;

  constructor(config: ContentConfig['audio'], makeAudio = () => new Audio()) {
    this.#state = config.bgm ? 'paused' : 'unavailable';
    if (config.bgm) {
      this.bgm = makeAudio();
      this.bgm.preload = 'none';
      this.bgm.loop = true;
      this.bgm.volume = config.bgmVolume;
      this.bgm.src = assetUrl(config.bgm);
      this.bgm.addEventListener('error', () => this.#setState('blocked'));
    }
  }

  get state() { return this.#state; }

  #setState(state: AudioState) {
    this.#state = state;
    this.onchange?.();
  }

  start() {
    if (this.#started) return;
    this.#started = true;
    this.play();
  }

  toggle() {
    if (this.state === 'playing' || this.state === 'pending') this.pause();
    else this.play();
  }

  play() {
    if (!this.bgm || this.#hidden || this.state === 'pending' || this.state === 'playing') return;
    const id = ++this.#attempt;
    this.#wanted = true;
    this.#setState('pending');
    try {
      const playback = this.bgm.play();
      void Promise.resolve(playback).then(
        () => { if (id === this.#attempt) this.#setState('playing'); },
        () => { if (id === this.#attempt) this.#setState('blocked'); },
      );
    } catch {
      this.#setState('blocked');
    }
  }

  pause(remember = false) {
    if (!this.bgm) return;
    this.#attempt++;
    if (!remember) this.#wanted = false;
    this.bgm.pause();
    this.#setState('paused');
  }

  visibility(hidden: boolean) {
    if (hidden === this.#hidden) return;
    this.#hidden = hidden;
    if (hidden && this.state !== 'blocked') this.pause(true);
    if (!hidden && this.#wanted && this.state === 'paused') this.play();
  }

  rewind() {
    this.pause();
    this.#started = false;
    if (this.bgm) this.bgm.currentTime = 0;
  }
}
