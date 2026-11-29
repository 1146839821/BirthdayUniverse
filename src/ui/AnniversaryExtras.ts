import type { Act } from '../app/storyState';
import { calendarDaysSince } from '../config/ContentConfig';
import type { ContentConfig } from '../config/ContentConfig';
import { element } from './StoryView';

export class AnniversaryExtras {
  readonly #star = element<HTMLButtonElement>('hidden-star');
  readonly #introCounter = element('anniversary-counter');
  readonly #letterCounter = element('letter-counter');
  readonly #puzzle = element<HTMLDialogElement>('puzzle');
  readonly #form = element<HTMLFormElement>('puzzle-form');
  readonly #answer = element<HTMLInputElement>('puzzle-answer');
  readonly #feedback = element('puzzle-feedback');
  readonly #back = element<HTMLButtonElement>('puzzle-back');
  readonly #index: number;

  constructor(
    private readonly content: ContentConfig,
    reveal: (index: number) => void,
    private readonly hold: (held: boolean) => void,
    signal: AbortSignal,
  ) {
    this.#index = content.features.hiddenMemoryPhotoId
      ? content.photos.findIndex((photo) => photo.id === content.features.hiddenMemoryPhotoId)
      : content.photos.length - 1;
    this.#star.addEventListener('click', () => {
      if (content.features.anniversaryPuzzle && content.anniversary) this.#open();
      else reveal(this.#index);
    }, { signal });
    this.#back.addEventListener('click', () => this.close(), { signal });
    this.#puzzle.addEventListener('cancel', (event) => { event.preventDefault(); this.close(); }, { signal });
    this.#puzzle.addEventListener('keydown', (event) => {
      const submit = this.#form.querySelector('button[type=submit]') as HTMLButtonElement;
      if (event.key === 'Escape') { event.preventDefault(); this.close(); }
      if (event.key === 'Tab' && event.shiftKey && document.activeElement === this.#answer) { event.preventDefault(); submit.focus(); }
      if (event.key === 'Tab' && !event.shiftKey && document.activeElement === submit) { event.preventDefault(); this.#answer.focus(); }
    }, { signal });
    this.#form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (this.#answer.value === this.content.anniversary) {
        this.close();
        reveal(this.#index);
      } else {
        this.#feedback.textContent = '再想一想那个特别的日子。';
        this.#answer.focus();
      }
    }, { signal });
  }

  get visible() { return !this.#puzzle.hidden; }

  render(act: Act, letterOpen: boolean) {
    this.#star.hidden = act !== 'memories' || !this.content.features.hiddenMemory || this.#index < 0;
    const days = this.content.features.anniversaryCounter
      ? calendarDaysSince(this.content.anniversary, this.content.timezone) : null;
    const label = days === null ? '' : `从那一天起，已经一起走过 ${days} 天。`;
    this.#introCounter.hidden = days === null || act !== 'intro';
    this.#letterCounter.hidden = days === null || !letterOpen;
    this.#introCounter.textContent = this.#letterCounter.textContent = label;
  }

  #open() {
    this.#answer.value = '';
    this.#feedback.textContent = '';
    this.#puzzle.hidden = false;
    this.#puzzle.setAttribute('aria-modal', 'true');
    if (typeof this.#puzzle.showModal === 'function') this.#puzzle.showModal();
    else this.#puzzle.setAttribute('open', '');
    this.#answer.focus({ preventScroll: true });
    this.hold(true);
  }

  close() {
    if (!this.visible) return;
    if (typeof this.#puzzle.close === 'function') this.#puzzle.close();
    else this.#puzzle.removeAttribute('open');
    this.#puzzle.hidden = true;
    this.hold(false);
    this.#star.focus({ preventScroll: true });
  }
}
