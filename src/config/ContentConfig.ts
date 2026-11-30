import example from '../../config/birthday.example.json';

export interface Photo {
  id: string;
  src: string;
  detail?: string;
  date: string | null;
  caption: string;
  alt: string;
  focus: { x: number; y: number };
}

export interface ContentConfig {
  schemaVersion: 1;
  siteTitle: string;
  recipientName: string;
  senderName: string;
  birthday: string | null;
  anniversary: string | null;
  timezone: string;
  returnMessage: string;
  photos: Photo[];
  portraitPhoto: Photo | null;
  heroPortraitId: string | null;
  portraitMode: 'particles' | 'photo';
  audio: { bgm: string | null; voice: string | null; bgmVolume: number; voiceVolume: number };
  letter: { title: string; paragraphs: string[]; signature: string };
  wish: { candleCount: number; numberCandle: number | null };
  features: { anniversaryCounter: boolean; hiddenMemory: boolean; hiddenMemoryPhotoId: string | null; anniversaryPuzzle: boolean; nicknameFireworks: boolean };
  playback: { autoAdvance: boolean; allowSkip: boolean };
}

export function isAssetPath(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 400 &&
    value.split('/').every((part) => /^[\p{L}\p{N}_-][\p{L}\p{N}_. -]*$/u.test(part) && !part.endsWith('.'));
}

export function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('配置字段须为对象');
  return value as Record<string, unknown>;
}

function text(value: unknown, fallback = ''): string {
  if (value === undefined) return fallback;
  if (typeof value !== 'string') throw new Error('配置字段须为文本');
  return value.trim() || fallback;
}

function flag(value: unknown, fallback = false): boolean {
  if (value === undefined) return fallback;
  if (typeof value !== 'boolean') throw new Error('选项须为布尔值');
  return value;
}

function number(value: unknown, fallback: number, min = 0, max = 1): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new Error('数值超出允许范围');
  return value;
}

function path(value: unknown): string | null {
  if (value == null) return null;
  if (!isAssetPath(value)) throw new Error('素材须使用同源相对路径');
  return value;
}

function parsePhoto(row: unknown): Photo {
  const item = object(row);
  const id = text(item.id);
  const src = path(item.src);
  if (!id || !src) throw new Error('照片须提供 id 和 src');
  const focus = object(item.focus ?? {});
  return {
    id, src, detail: path(item.detail) ?? undefined, date: isDate(item.date) ? item.date : null,
    caption: text(item.caption), alt: text(item.alt, '回忆照片'),
    focus: { x: number(focus.x, 0.5), y: number(focus.y, 0.5) },
  };
}

export function parseContent(raw: unknown): ContentConfig {
  const input = object(raw);
  if (input.schemaVersion !== 1) throw new Error('配置版本须为 1');
  const timezone = text(input.timezone, example.timezone);
  new Intl.DateTimeFormat('en', { timeZone: timezone });
  const audio = object(input.audio ?? {});
  const letter = object(input.letter ?? {});
  const wish = object(input.wish ?? {});
  const features = object(input.features ?? {});
  const playback = object(input.playback ?? {});
  const rows = input.photos ?? [];
  const paragraphs = letter.paragraphs ?? [];
  if (!Array.isArray(rows) || !Array.isArray(paragraphs)) throw new Error('照片与情书段落须为数组');
  const photos = rows.map(parsePhoto);
  const portraitPhoto = input.portraitPhoto == null ? null : parsePhoto(input.portraitPhoto);
  const ids = new Set(photos.map((photo) => photo.id));
  if (ids.size !== photos.length) throw new Error('照片 id 重复');
  const heroPortraitId = input.heroPortraitId == null ? null : text(input.heroPortraitId);
  if (heroPortraitId !== null && !ids.has(heroPortraitId)) throw new Error('主肖像 id 未出现在相册中');
  const portraitMode = input.portraitMode ?? 'particles';
  if (portraitMode !== 'particles' && portraitMode !== 'photo') throw new Error('肖像模式须为 particles 或 photo');
  const hiddenMemoryPhotoId = features.hiddenMemoryPhotoId == null ? null : text(features.hiddenMemoryPhotoId);
  if (hiddenMemoryPhotoId !== null && !ids.has(hiddenMemoryPhotoId)) throw new Error('隐藏回忆 id 未出现在相册中');
  const candleCount = number(wish.candleCount, example.wish.candleCount, 1, 12);
  if (!Number.isInteger(candleCount)) throw new Error('蜡烛数量须为整数');
  const numberCandle = wish.numberCandle === null ? null : number(wish.numberCandle, example.wish.numberCandle, 0, 99);
  if (numberCandle !== null && !Number.isInteger(numberCandle)) throw new Error('数字蜡烛须为 0–99 的整数或 null');
  return {
    schemaVersion: 1, timezone, photos, portraitPhoto, heroPortraitId, portraitMode,
    siteTitle: text(input.siteTitle, example.siteTitle),
    recipientName: text(input.recipientName, example.recipientName),
    senderName: text(input.senderName),
    birthday: isDate(input.birthday) ? input.birthday : null,
    anniversary: isDate(input.anniversary) ? input.anniversary : null,
    returnMessage: text(input.returnMessage, example.returnMessage),
    audio: { bgm: path(audio.bgm), voice: path(audio.voice), bgmVolume: number(audio.bgmVolume, 0.45), voiceVolume: number(audio.voiceVolume, 1) },
    letter: { title: text(letter.title, example.letter.title), paragraphs: paragraphs.map((item) => text(item)).filter(Boolean), signature: text(letter.signature) },
    wish: { candleCount, numberCandle },
    features: {
      anniversaryCounter: flag(features.anniversaryCounter), hiddenMemory: flag(features.hiddenMemory), hiddenMemoryPhotoId,
      anniversaryPuzzle: flag(features.anniversaryPuzzle), nicknameFireworks: flag(features.nicknameFireworks, true),
    },
    playback: { autoAdvance: flag(playback.autoAdvance, true), allowSkip: flag(playback.allowSkip, true) },
  };
}

export function calendarDaysSince(date: string | null, timezone: string, now = new Date()): number | null {
  if (!isDate(date)) return null;
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(now);
  const part = (name: string) => parts.find(({ type }) => type === name)?.value;
  const today = Date.parse(`${part('year')}-${part('month')}-${part('day')}T00:00:00Z`);
  const days = (today - Date.parse(date)) / 86_400_000;
  return days >= 0 ? days : null;
}

export function assetUrl(relativePath: string): string {
  if (!isAssetPath(relativePath)) throw new Error('无效的素材路径');
  return import.meta.env.BASE_URL + relativePath.split('/').map(encodeURIComponent).join('/');
}

export const defaultContent = parseContent(example);
