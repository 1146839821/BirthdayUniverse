import { assetUrl, defaultContent, parseContent } from '../config/ContentConfig';
import { demoPhotos } from '../config/demoContent';

export async function loadContent() {
  const abort = new AbortController();
  const timer = window.setTimeout(() => abort.abort(), import.meta.env.DEV ? 8_000 : 1800);
  try {
    const response = await fetch(assetUrl('birthday.json'), { signal: abort.signal });
    if (!response.ok) throw new Error(`配置请求失败 (${response.status})`);
    const raw: unknown = await response.json();
    const content = parseContent(raw);
    if (import.meta.env.DEV && import.meta.env.MODE === 'private' && typeof raw === 'object' && raw !== null &&
      'previewDemoAlbum' in raw && raw.previewDemoAlbum === true) {
      return { ...content, photos: [...demoPhotos] };
    }
    if (import.meta.env.MODE !== 'private' && typeof raw === 'object' && raw !== null && 'demo' in raw && raw.demo === true) {
      return { ...content, photos: demoPhotos, heroPortraitId: 'demo-portrait' };
    }
    return content;
  } catch {
    return defaultContent;
  } finally {
    window.clearTimeout(timer);
  }
}

export class AssetManager {
  #images = new Map<string, Promise<HTMLImageElement | null>>();

  constructor(private readonly localUrls?: ReadonlyMap<string, string>) {}

  image(path: string): Promise<HTMLImageElement | null> {
    const existing = this.#images.get(path);
    if (existing) return existing;
    const result = new Promise<HTMLImageElement | null>((resolve) => {
      const load = (retry: boolean) => {
        const image = new Image();
        const finish = (loaded: HTMLImageElement | null, timedOut = false) => {
          window.clearTimeout(timer);
          image.onload = image.onerror = null;
          if (!loaded) image.removeAttribute('src');
          if (timedOut && retry) load(false);
          else resolve(loaded);
        };
        const timer = window.setTimeout(() => {
          const loaded = image.complete && image.naturalWidth > 0;
          finish(loaded ? image : null, !loaded);
        }, 10_000);
        image.decoding = 'async';
        const localUrl = this.localUrls?.get(path);
        if (!localUrl) image.crossOrigin = 'anonymous';
        image.onload = () => finish(image.naturalWidth ? image : null);
        image.onerror = () => finish(null);
        image.src = localUrl ?? assetUrl(path);
      };
      load(true);
    });
    this.#images.set(path, result);
    return result;
  }

  release(path: string) {
    this.#images.delete(path);
  }
}
