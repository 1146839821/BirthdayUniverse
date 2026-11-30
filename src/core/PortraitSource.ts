import type { Photo } from '../config/ContentConfig';
import type { AssetManager } from './AssetManager';

export interface ResolvedPortrait {
  image: HTMLImageElement;
  photo: Photo;
  isPrimary: boolean;
}

const frameStars = [
  ['-12px', '12%', '3px', ''], ['-23px', '24%', '9px', 'cross'],
  ['-10px', '36%', '2px', ''], ['-18px', '50%', '4px', ''],
  ['-14px', '71%', '15px', 'cross twinkle'], ['-24px', '78%', '2px', ''],
  ['-8px', '88%', '3px', ''], ['calc(100% + 13px)', '9%', '12px', 'cross twinkle'],
  ['calc(100% + 23px)', '18%', '2px', ''], ['calc(100% + 9px)', '27%', '4px', ''],
  ['calc(100% + 20px)', '45%', '9px', 'cross'], ['calc(100% + 14px)', '57%', '2px', ''],
  ['calc(100% + 22px)', '75%', '3px', ''], ['calc(100% + 9px)', '89%', '6px', 'cross'],
  ['9%', 'calc(100% + 9px)', '3px', ''], ['23%', 'calc(100% + 16px)', '7px', 'cross'],
  ['37%', 'calc(100% + 22px)', '2px', ''], ['51%', 'calc(100% + 24px)', '13px', 'cross twinkle'],
  ['66%', 'calc(100% + 20px)', '3px', ''], ['78%', 'calc(100% + 16px)', '9px', 'cross'],
  ['91%', 'calc(100% + 8px)', '2px', ''],
  ['-5px', '22%', '2px', ''], ['-25px', '42%', '4px', 'cross'], ['-31px', '61%', '2px', ''],
  ['-24px', '90%', '7px', 'cross'], ['calc(100% + 31px)', '34%', '2px', ''],
  ['calc(100% + 26px)', '62%', '11px', 'cross twinkle'], ['calc(100% + 31px)', '83%', '2px', ''],
  ['15%', 'calc(100% + 27px)', '2px', ''], ['31%', 'calc(100% + 36px)', '4px', 'cross'],
  ['46%', 'calc(100% + 42px)', '2px', ''], ['59%', 'calc(100% + 37px)', '3px', ''],
  ['72%', 'calc(100% + 32px)', '2px', ''], ['86%', 'calc(100% + 23px)', '4px', 'cross'],
] as const;

export function mountPortraitPhoto(world: HTMLElement, { image, photo }: ResolvedPortrait) {
  const frame = document.createElement('figure');
  frame.className = 'portrait-photo';
  const photoImage = document.createElement('img');
  photoImage.src = image.src;
  photoImage.alt = photo.alt;
  photoImage.width = image.naturalWidth;
  photoImage.height = image.naturalHeight;
  const starlight = document.createElement('span');
  starlight.className = 'frame-starlight';
  starlight.setAttribute('aria-hidden', 'true');
  for (const side of ['left', 'right', 'below']) {
    const orbit = document.createElement('span');
    orbit.className = `frame-orbit frame-orbit-${side}`;
    starlight.append(orbit);
  }
  for (const [index, [x, y, size, style]] of frameStars.entries()) {
    const star = document.createElement('span');
    star.className = `frame-star ${style}`;
    star.style.setProperty('--x', x);
    star.style.setProperty('--y', y);
    star.style.setProperty('--size', size);
    starlight.append(star);
    if (style.includes('twinkle')) star.style.setProperty('--delay', `${-(index % 5) * 1.15}s`);
  }
  frame.append(photoImage, starlight);
  world.append(frame);
  return frame;
}

export async function resolvePortrait(photos: Photo[], heroId: string | null, assets: AssetManager, signal: AbortSignal, portraitPhoto?: Photo | null): Promise<ResolvedPortrait | null> {
  const primary = portraitPhoto ?? photos.find((photo) => photo.id === heroId);
  let active = true;
  const loadDetail = async (detail?: string) => {
    if (!detail) return null;
    let timeout = 0;
    try {
      return await Promise.race([assets.image(detail), new Promise<null>((resolve) => { timeout = window.setTimeout(() => resolve(null), 3800); })]);
    } finally {
      window.clearTimeout(timeout);
    }
  };
  const work = async (): Promise<ResolvedPortrait | null> => {
    if (primary) {
      const thumb = assets.image(primary.src);
      const image = await loadDetail(primary.detail) ?? await thumb;
      if (image && !signal.aborted) return { image, photo: primary, isPrimary: true };
    }
    const candidates = photos.filter((photo) => photo !== primary);
    for (let index = 0; index < candidates.length && active && !signal.aborted; index += 4) {
      const loaded = await Promise.all(candidates.slice(index, index + 4).map(async (photo) => ({ photo, image: await assets.image(photo.src) })));
      const first = loaded.find((entry) => entry.image);
      if (first?.image && !signal.aborted) {
        const detail = await loadDetail(first.photo.detail);
        return { image: detail ?? first.image, photo: first.photo, isPrimary: false };
      }
    }
    return null;
  };
  let timer = 0;
  const limit = new Promise<null>((resolve) => { timer = window.setTimeout(() => resolve(null), 8500); });
  try {
    return await Promise.race([work(), limit]);
  } finally {
    active = false;
    window.clearTimeout(timer);
  }
}
