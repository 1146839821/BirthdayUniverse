import type { Photo } from '../config/ContentConfig';
import type { AssetManager } from '../core/AssetManager';
import { element } from './StoryView';

export class PhotoDialog {
  readonly #dialog = element<HTMLDialogElement>('photo-dialog');
  readonly #image = element<HTMLImageElement>('photo-image');
  readonly #caption = element('photo-caption');
  readonly #date = element<HTMLTimeElement>('photo-date');
  readonly #counter = element('photo-counter');
  readonly #status = element('photo-status');
  readonly #close = element<HTMLButtonElement>('photo-close');
  readonly #next = element<HTMLButtonElement>('detail-next');
  readonly #prev = element<HTMLButtonElement>('detail-prev');
  #generation = 0;
  #previousFocus?: HTMLElement;
  #currentPath?: string;
  #index = 0;
  #native = false;

  constructor(
    private readonly photos: Photo[],
    private readonly assets: AssetManager,
    private readonly change: (open: boolean, index: number) => void,
    signal: AbortSignal,
  ) {
    this.#prev.addEventListener('click', () => this.open(this.#index - 1), { signal });
    this.#next.addEventListener('click', () => this.open(this.#index + 1), { signal });
    this.#close.addEventListener('click', () => this.close(), { signal });
    this.#dialog.addEventListener('cancel', (event) => { event.preventDefault(); this.close(); }, { signal });
    this.#dialog.addEventListener('click', (event) => { if (event.target === this.#dialog) this.close(); }, { signal });
    this.#dialog.addEventListener('keydown', (event) => {
      switch (event.key) {
        case 'Escape': event.preventDefault(); this.close(); break;
        case 'ArrowLeft': event.preventDefault(); this.open(this.#index - 1); break;
        case 'ArrowRight': event.preventDefault(); this.open(this.#index + 1); break;
        case 'Tab': {
          const list = [this.#close, this.#prev, this.#next].filter((button) => !button.hidden);
          const first = list[0], last = list[list.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
          break;
        }
      }
    }, { signal });
  }

  get visible() { return !this.#dialog.hidden; }

  open(index: number) {
    if (!this.photos.length) return;
    this.#index = (index % this.photos.length + this.photos.length) % this.photos.length;
    const photo = this.photos[this.#index];
    const opening = !this.visible;
    if (opening) {
      this.#previousFocus = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement : element('photo-open');
      this.#dialog.hidden = false;
      this.#native = typeof this.#dialog.showModal === 'function';
      if (this.#native) this.#dialog.showModal();
      else this.#dialog.setAttribute('open', '');
      this.#dialog.setAttribute('aria-modal', 'true');
      this.#close.focus({ preventScroll: true });
    }
    this.change(true, this.#index);
    this.#caption.textContent = photo.caption || photo.alt;
    this.#date.hidden = !photo.date;
    this.#date.dateTime = photo.date ?? '';
    this.#date.textContent = photo.date ?? '';
    this.#counter.textContent = `${this.#index + 1} / ${this.photos.length}`;
    this.#prev.hidden = this.#next.hidden = this.photos.length < 2;
    this.#image.hidden = true;
    this.#image.removeAttribute('src');
    this.#status.hidden = false;
    this.#status.textContent = '正在打开照片';
    if (this.#currentPath && this.#currentPath !== photo.detail) this.assets.release(this.#currentPath);
    this.#currentPath = photo.detail;
    const ticket = ++this.#generation;
    void this.#load(photo, ticket);
  }

  async #load(photo: Photo, ticket: number) {
    const detail = photo.detail ? await this.assets.image(photo.detail) : null;
    if (ticket !== this.#generation) return;
    const image = detail ?? await this.assets.image(photo.src);
    if (ticket !== this.#generation) return;
    if (image) {
      this.#image.alt = photo.alt;
      this.#image.src = image.src;
      this.#image.hidden = false;
      this.#status.hidden = true;
    } else {
      this.#status.textContent = '这张照片暂时无法打开';
    }
  }

  close() {
    if (!this.visible) return;
    this.#generation++;
    this.#image.removeAttribute('src');
    if (this.#currentPath) this.assets.release(this.#currentPath);
    this.#currentPath = undefined;
    if (this.#native) this.#dialog.close();
    else this.#dialog.removeAttribute('open');
    this.#dialog.hidden = true;
    this.change(false, this.#index);
    this.#previousFocus?.focus({ preventScroll: true });
  }
}
