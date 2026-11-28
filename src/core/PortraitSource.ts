import type { Photo } from '../config/ContentConfig';
import type { AssetManager } from './AssetManager';

export interface ResolvedPortrait {
  image: HTMLImageElement;
  photo: Photo;
  isPrimary: boolean;
}

export async function resolvePortrait(photos: Photo[], heroId: string | null, assets: AssetManager, signal: AbortSignal, deadline = 8500): Promise<ResolvedPortrait | null> {
  const primary = photos.find((photo) => photo.id === heroId);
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
  const limit = new Promise<null>((resolve) => { timer = window.setTimeout(() => resolve(null), deadline); });
  try {
    return await Promise.race([work(), limit]);
  } finally {
    active = false;
    window.clearTimeout(timer);
  }
}
