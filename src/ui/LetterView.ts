import type { ContentConfig } from '../config/ContentConfig';
import { letterParagraphs } from '../config/defaultLetter';
import type { AudioState } from '../core/AudioManager';
import { element } from './StoryView';

export class LetterView {
  readonly replay = element<HTMLButtonElement>('replay');
  readonly memories = element<HTMLButtonElement>('letter-memories');
  readonly voice = element<HTMLButtonElement>('voice');
  readonly #root = element('letter-reading');
  readonly #body = element('letter-body');
  readonly #title = element('letter-title');

  constructor(content: ContentConfig) {
    this.#title.textContent = content.letter.title;
    for (const text of letterParagraphs(content)) {
      const p = document.createElement('p');
      p.textContent = text;
      this.#body.append(p);
    }
    const signature = content.letter.signature || content.senderName;
    if (signature) {
      const p = document.createElement('p');
      p.className = 'letter-signature';
      p.textContent = signature;
      this.#body.append(p);
    }
  }

  render(open: boolean) {
    if (this.#root.hidden === !open) return;
    this.#root.hidden = !open;
    if (open) {
      this.#body.scrollTop = 0;
      this.#title.focus({ preventScroll: true });
    }
  }

  renderVoice(state: AudioState) {
    this.voice.hidden = state === 'unavailable';
    this.voice.textContent = state === 'playing' ? '暂停语音' : state === 'pending' ? '取消语音' : state === 'blocked' ? '重试语音' : '听语音祝福';
    this.voice.setAttribute('aria-pressed', String(state === 'playing'));
  }
}
