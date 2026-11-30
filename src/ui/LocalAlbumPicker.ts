import type { ContentConfig, Photo } from '../config/ContentConfig';

const limit = 40;

async function makeThumbnail(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const scale = Math.min(1, 800 / Math.max(image.naturalWidth, image.naturalHeight));
  if (scale === 1) return null;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', .86));
}

export function mountLocalAlbumPicker(content: ContentConfig, apply: (photos: Photo[], urls: Map<string, string>) => void) {
  const container = document.createElement('div');
  container.className = 'local-album-picker';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '选择我的照片';
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.multiple = true;
  input.hidden = true;
  input.setAttribute('aria-label', '选择本地相册照片');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.textContent = content.photos.every((photo) => photo.src.startsWith('demo/'))
    ? '当前为演示相册。可多选照片，建议 20–40 张。'
    : '可多选照片，本次预览有效。';
  container.append(button, input, status);
  document.querySelector('#panel .actions')?.before(container);

  let activeUrls = new Map<string, string>();
  let closed = false;
  const release = (urls: Map<string, string>) => new Set(urls.values()).forEach((url) => URL.revokeObjectURL(url));
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    closed = true;
    release(activeUrls);
  });

  button.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length || button.disabled) return;
    button.disabled = true;
    status.textContent = '正在读取本地照片…';
    const photos: Photo[] = [];
    const urls = new Map<string, string>();
    for (const [index, file] of files.slice(0, limit).entries()) {
      if (closed) break;
      const original = URL.createObjectURL(file);
      try {
        const thumbnail = await makeThumbnail(original);
        const id = `local-${index + 1}`;
        const src = `local-album/${id}-thumb`;
        const detail = `local-album/${id}-detail`;
        urls.set(src, thumbnail ? URL.createObjectURL(thumbnail) : original);
        urls.set(detail, original);
        photos.push({ id, src, detail, caption: '', alt: `回忆照片 ${photos.length + 1}`, date: null, focus: { x: .5, y: .5 } });
      } catch {
        URL.revokeObjectURL(original);
      }
    }
    if (closed) { release(urls); return; }
    button.disabled = false;
    if (!photos.length) {
      status.textContent = '这些文件无法打开，请试试 JPG、PNG 或 WebP。';
      return;
    }
    apply(photos, urls);
    release(activeUrls);
    activeUrls = urls;
    const missed = Math.min(files.length, limit) - photos.length;
    status.textContent = `已就绪 ${photos.length} 张，会用于相册和爱心。${missed ? ` 有 ${missed} 张无法打开。` : ''}${files.length > limit ? ' 本次最多选 40 张。' : ''}`;
  });
}
