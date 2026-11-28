import { assetUrl, defaultContent, parseContent } from '../config/ContentConfig';

export async function loadContent() {
  const abort = new AbortController();
  const timer = window.setTimeout(() => abort.abort(), 1800);
  try {
    const response = await fetch(assetUrl('birthday.json'), { signal: abort.signal });
    if (!response.ok) throw new Error(`配置请求失败 (${response.status})`);
    return parseContent(await response.json());
  } catch {
    return defaultContent;
  } finally {
    window.clearTimeout(timer);
  }
}

export class AssetManager {
  #images = new Map<string, Promise<HTMLImageElement | null>>();

  image(path: string): Promise<HTMLImageElement | null> {
    const existing = this.#images.get(path);
    if (existing) return existing;
    const result = new Promise<HTMLImageElement | null>((resolve) => {
      const image = new Image();
      const finish = (loaded: HTMLImageElement | null) => {
        window.clearTimeout(timer);
        image.onload = image.onerror = null;
        if (!loaded) image.removeAttribute('src');
        resolve(loaded);
      };
      const timer = window.setTimeout(() => finish(null), 6500);
      image.decoding = 'async';
      image.onload = () => finish(image.naturalWidth ? image : null);
      image.onerror = () => finish(null);
      image.src = assetUrl(path);
    });
    this.#images.set(path, result);
    return result;
  }

  release(path: string) {
    this.#images.delete(path);
  }
}
