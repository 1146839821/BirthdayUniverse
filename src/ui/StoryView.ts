import { acts } from '../app/storyState';
import type { Act, StoryState } from '../app/storyState';
import type { AudioState } from '../core/AudioManager';

const chapters: Record<Act, { label: string; title: string; description: string; next: string }> = {
  intro: { label: '来自远方的一封信', title: '有一份特别的礼物，正在穿越星海。', description: '今天，有一个很特别的人过生日。虽然我现在不能陪在她身边，但我准备了一份特别的惊喜。', next: '开启惊喜' },
  memories: { label: '属于我们的回忆宇宙', title: '每一颗星，都是关于你', description: '那些平凡却珍贵的瞬间，组成了只属于我们的宇宙。', next: '继续前行' },
  heart: { label: '万千回忆，汇聚成爱', title: '我的世界，因你而完整', description: '即使此刻相隔很远，我的心也一直在你身边。', next: '收下我的心意' },
  portrait: { label: '全世界最特别的你', title: '今天，所有的星光都属于你。', description: '', next: '为你点亮生日星光' },
  wish: { label: '生日许愿仪式', title: '许一个生日愿望吧', description: '愿你永远开心，永远被爱。', next: '许愿并吹灭蜡烛' },
  letter: { label: '迟到两三天的拥抱', title: '还有一份，只写给你的礼物', description: '', next: '打开你的礼物' },
};

export function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const entry = document.getElementById(id);
  if (!entry) throw new Error(`Missing element: ${id}`);
  return entry as T;
}

export class StoryView {
  readonly world = element('world');
  readonly next = element<HTMLButtonElement>('next');
  readonly back = element<HTMLButtonElement>('back');
  readonly skip = element<HTMLButtonElement>('skip');
  readonly sound = element<HTMLButtonElement>('sound');
  readonly gallery = element('gallery');
  readonly photoOpen = element<HTMLButtonElement>('photo-open');
  readonly photoPrev = element<HTMLButtonElement>('photo-prev');
  readonly photoNext = element<HTMLButtonElement>('photo-next');
  readonly #panel = element('panel');
  readonly #graphics = element('graphics-status');
  readonly #chapter = element('chapter');
  readonly #title = element('title');
  readonly #description = element('description');
  readonly #progress = element('progress');
  readonly #ticks = acts.map(() => document.createElement('span'));
  #lastAct?: Act;

  constructor() {
    this.#ticks.forEach((mark) => mark.setAttribute('aria-hidden', 'true'));
    this.#progress.replaceChildren(...this.#ticks);
  }

  render(state: StoryState, allowSkip: boolean, recipient: string, photoCount: number) {
    const content = chapters[state.act];
    const index = acts.indexOf(state.act);
    document.body.dataset.act = state.act;
    document.body.dataset.phase = state.phase;
    document.body.dataset.wish = state.wish;
    document.body.dataset.letter = state.letter;
    this.#progress.setAttribute('aria-label', `第 ${index + 1} 幕，共 ${acts.length} 幕`);
    for (const [i, tick] of this.#ticks.entries()) tick.dataset.reached = String(i <= index);
    const departing = state.act === 'intro' && state.phase === 'exiting';
    const blowing = state.act === 'wish' && state.wish === 'extinguishing';
    const celebrating = state.act === 'wish' && (state.wish === 'fireworks' || state.wish === 'celebrated');
    const opening = state.act === 'letter' && state.letter === 'opening';
    this.#panel.hidden = state.act === 'letter' && state.letter === 'open';
    this.#chapter.textContent = content.label;
    const title = state.act === 'heart' ? `${recipient}，我的心一直在你身边` : state.act === 'portrait' ? `${recipient}，所有的星光都属于你` : celebrating ? 'Happy Birthday' : content.title;
    const description = celebrating ? `${recipient}，生日快乐。` : content.description;
    this.#title.textContent = title;
    this.#description.textContent = description;
    this.#description.hidden = !description;
    this.next.textContent = departing ? '正在穿越星海' : blowing ? '烛光熄灭了' : celebrating ? '还有一份礼物' : opening ? '正在打开礼物' : content.next;
    this.next.hidden = false;
    this.next.disabled = departing || blowing || opening || (state.act === 'wish' && state.wish === 'fireworks');
    this.back.hidden = state.act === 'intro' && !departing;
    const skippable = departing || state.act === 'memories' || state.act === 'heart' || state.act === 'portrait' || blowing || opening || (state.act === 'wish' && state.wish === 'fireworks');
    this.skip.hidden = !allowSkip || !skippable;
    this.skip.textContent = state.act === 'memories' ? '跳过相册' : state.act === 'heart' ? '跳过动画' : '跳过';
    this.gallery.hidden = state.act !== 'memories' || !photoCount;
    this.photoNext.hidden = this.photoPrev.hidden = photoCount < 2;
    if (this.#lastAct && this.#lastAct !== state.act) this.#title.focus({ preventScroll: true });
    this.#lastAct = state.act;
  }

  renderSound(state: AudioState) {
    const labels: Record<AudioState, string> = {
      unavailable: '', paused: '开启音乐', pending: '取消播放', playing: '暂停音乐', blocked: '重试音乐',
    };
    this.sound.hidden = state === 'unavailable';
    this.sound.textContent = labels[state];
    this.sound.setAttribute('aria-pressed', String(state === 'playing'));
  }

  recovering(active: boolean) { this.#graphics.hidden = !active; }
}
