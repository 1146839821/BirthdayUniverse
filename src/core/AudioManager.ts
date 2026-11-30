import { assetUrl } from '../config/ContentConfig';
import type { ContentConfig } from '../config/ContentConfig';

export type AudioState = 'unavailable' | 'paused' | 'pending' | 'playing' | 'blocked';

export class AudioManager {
  readonly bgm?: HTMLAudioElement;
  readonly voice?: HTMLAudioElement;
  #state: AudioState;
  #voiceState: AudioState;
  #attempt = 0;
  #voiceAttempt = 0;
  #wanted = false;
  #hidden = false;
  #started = false;
  #volume: number;
  readonly #hardwareVolume: boolean;
  onchange?: () => void;

  constructor(config: ContentConfig['audio'], makeAudio = () => new Audio()) {
    this.#state = config.bgm ? 'paused' : 'unavailable';
    this.#voiceState = config.voice ? 'paused' : 'unavailable';
    this.#volume = config.bgmVolume;
    this.#hardwareVolume = typeof navigator !== 'undefined' &&
      (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
    if (config.bgm) {
      this.bgm = makeAudio();
      this.bgm.preload = 'none';
      this.bgm.loop = true;
      this.bgm.volume = config.bgmVolume;
      this.bgm.src = assetUrl(config.bgm);
      this.bgm.addEventListener('error', () => {
        this.#attempt++;
        this.#wanted = false;
        this.#setState('blocked');
      });
    }
    if (config.voice) {
      this.voice = makeAudio();
      this.voice.preload = 'none';
      this.voice.volume = config.voiceVolume;
      this.voice.src = assetUrl(config.voice);
      this.voice.addEventListener('ended', () => this.pauseVoice(true));
      this.voice.addEventListener('error', () => {
        this.#voiceAttempt++;
        this.#setVoice('blocked');
      });
    }
  }

  get state() { return this.#state; }
  get voiceState() { return this.#voiceState; }

  #setState(state: AudioState) {
    this.#state = state;
    this.onchange?.();
  }

  #setVoice(state: AudioState) {
    this.#voiceState = state;
    if (this.bgm && this.#hardwareVolume) this.bgm.muted = state === 'playing' || state === 'pending';
    this.onchange?.();
  }

  start() {
    if (this.#started) {
      if (this.state === 'blocked') this.play();
      return;
    }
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
    if (hidden && (this.voiceState === 'playing' || this.voiceState === 'pending')) this.pauseVoice();
    if (!hidden && this.#wanted && this.state === 'paused') this.play();
  }

  rewind() {
    this.pause();
    this.pauseVoice(true);
    this.#started = false;
    if (this.bgm) this.bgm.currentTime = 0;
  }

  toggleVoice() {
    if (!this.voice || this.#hidden) return;
    if (this.voiceState === 'playing' || this.voiceState === 'pending') {
      this.pauseVoice();
      return;
    }
    const ticket = ++this.#voiceAttempt;
    this.#setVoice('pending');
    try {
      void Promise.resolve(this.voice.play()).then(
        () => { if (ticket === this.#voiceAttempt) this.#setVoice('playing'); },
        () => { if (ticket === this.#voiceAttempt) this.#setVoice('blocked'); },
      );
    } catch {
      this.#setVoice('blocked');
    }
  }

  pauseVoice(rewind = false) {
    if (!this.voice) return;
    this.#voiceAttempt++;
    this.voice.pause();
    if (rewind) this.voice.currentTime = 0;
    this.#setVoice('paused');
  }

  update(dt: number) {
    if (!this.bgm || this.#hardwareVolume) return;
    const duck = this.voiceState === 'playing' || this.voiceState === 'pending';
    const target = this.#volume * (duck ? .24 : 1);
    const gain = this.bgm.volume;
    this.bgm.volume = Math.abs(gain - target) < .001 ? target : gain + (target - gain) * (1 - Math.exp(-dt * 7.5));
  }
}
