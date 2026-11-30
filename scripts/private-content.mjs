import { spawn } from 'node:child_process';
import { copyFile, cp, mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { runnerImport } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const input = resolve(root, process.env.BIRTHDAY_PRIVATE_SOURCE || 'private');
const staging = resolve(root, '.private-stage');
const operation = process.argv[2];
const extraArguments = process.argv.slice(3);
const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
const audioCodecs = new Map([['.mp3', 'mp3'], ['.m4a', 'aac']]);
const imageOptions = { limitInputPixels: 100_000_000, failOn: 'error' };

function run(program, args, options = {}) {
  return new Promise((resolveRun, reject) => {
    const child = spawn(program, args, options);
    let out = '', error = '';
    child.stdout?.on('data', (data) => { out += data; });
    child.stderr?.on('data', (data) => { error += data; });
    const relay = (signal) => () => child.kill(signal);
    const interrupt = relay('SIGINT'), terminate = relay('SIGTERM');
    if (options.stdio === 'inherit') {
      process.once('SIGINT', interrupt);
      process.once('SIGTERM', terminate);
    }
    child.once('error', reject);
    child.once('close', (code, signal) => {
      process.off('SIGINT', interrupt);
      process.off('SIGTERM', terminate);
      if (code === 0 || (options.stdio === 'inherit' && ['SIGINT', 'SIGTERM'].includes(signal))) resolveRun(out);
      else reject(new Error(`${program} 退出 (${code ?? signal})${error ? `，${error.trim()}` : ''}`));
    });
  });
}

function within(base, file) {
  const path = relative(base, file);
  return !!path && !isAbsolute(path) && path !== '..' && !path.startsWith(`..${sep}`);
}

async function prepare(stage) {
  const source = await realpath(input).catch(() => { throw new Error('缺少私有素材目录。请先修改 private/birthday.json。'); });
  try { await stat(resolve(source, 'birthday.json')); }
  catch { throw new Error('缺少 private/birthday.json。请从 config/birthday.example.json 复制配置。'); }
  const { module: { parseContent } } = await runnerImport(resolve(root, 'src/config/ContentConfig.ts'), { configFile: false, root });
  const configFile = await realpath(resolve(source, 'birthday.json'));
  if (!within(source, configFile)) throw new Error('私有配置必须位于素材目录内。');
  const raw = JSON.parse(await readFile(configFile, 'utf8'));
  if (raw?.demo) throw new Error('私有配置不能启用 demo。');
  const content = parseContent(raw);
  if (!content.portraitPhoto && !content.heroPortraitId) throw new Error('私有构建需要 portraitPhoto 或有效的 heroPortraitId。');
  const previewDemoAlbum = operation === 'dev' && !content.photos.length;
  if (!content.photos.length && !previewDemoAlbum) throw new Error('请在 photos 中添加正式相册照片，再生成私有版本。');
  const stats = [];

  const fileOf = async (path, folder) => {
    if (!path.startsWith(`${folder}/`)) throw new Error(`素材路径必须位于 ${folder}/。`);
    const original = await realpath(resolve(source, path));
    if (!within(resolve(source, folder), original) || !(await stat(original)).isFile()) throw new Error('素材须为本目录内的普通文件。');
    return original;
  };
  async function optimize(path, number, label, bound) {
    const ext = extname(path).toLowerCase();
    if (ext === '.heic' || ext === '.heif') throw new Error('请先用本地照片工具将 HEIC/HEIF 转换为 JPEG 或 WebP。');
    if (!imageExtensions.has(ext)) throw new Error('图片格式须为 JPEG、PNG、WebP 或 AVIF。');
    const original = await fileOf(path, 'photos');
    const metadata = await sharp(original, imageOptions).metadata();
    if (!metadata.width || !metadata.height || (metadata.pages ?? 1) > 1) throw new Error('图片无法解码或包含多帧。');
    const asset = `media/photos/${number}-${label}.${metadata.hasAlpha ? 'webp' : 'jpg'}`;
    let processor = sharp(original, imageOptions).autoOrient().resize({ width: bound, height: bound, fit: 'inside', withoutEnlargement: true });
    processor = metadata.hasAlpha ? processor.webp({ quality: 88 }) : processor.jpeg({ quality: label === 'detail' ? 87 : 82, mozjpeg: true });
    const optimized = await processor.toFile(resolve(stage, asset));
    stats.push({ asset, width: optimized.width, height: optimized.height, bytes: optimized.size });
    return asset;
  }
  async function audio(path, label) {
    if (!path) return null;
    const ext = extname(path).toLowerCase();
    const codec = audioCodecs.get(ext);
    if (!codec) throw new Error('音频须为 MP3 或 AAC/M4A。');
    const original = await fileOf(path, 'audio');
    const probe = await run('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=codec_name', '-of', 'json', original]);
    if (JSON.parse(probe).streams?.[0]?.codec_name !== codec) throw new Error('音频扩展名与编码不符。');
    const asset = `media/audio/${label}${ext}`;
    await run('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', '-i', original, '-map', '0:a:0', '-map_metadata', '-1', '-map_chapters', '-1', '-c:a', 'copy', resolve(stage, asset)]);
    stats.push({ asset, bytes: (await stat(resolve(stage, asset))).size });
    return asset;
  }
  await mkdir(resolve(stage, 'media/photos'), { recursive: true });
  await mkdir(resolve(stage, 'media/audio'), { recursive: true });
  const pictures = content.portraitPhoto ? [...content.photos, content.portraitPhoto] : content.photos;
  for (const [index, photo] of pictures.entries()) {
    const number = photo === content.portraitPhoto ? 'portrait' : String(index + 1).padStart(3, '0');
    const original = photo.src;
    try {
      photo.src = await optimize(original, number, 'thumb', 800);
      photo.detail = await optimize(photo.detail ?? original, number, 'detail', 1600);
    } catch (error) {
      throw new Error(`相片 ${number} 校验失败。${error.message}`, { cause: error });
    }
  }
  content.audio.bgm = await audio(content.audio.bgm, 'bgm');
  content.audio.voice = await audio(content.audio.voice, 'voice');
  await copyFile(resolve(root, 'public/favicon.svg'), resolve(stage, 'favicon.svg'));
  if (previewDemoAlbum) await cp(resolve(root, 'public/demo/photos'), resolve(stage, 'demo/photos'), { recursive: true });
  await writeFile(resolve(stage, 'birthday.json'), JSON.stringify(previewDemoAlbum ? { ...content, previewDemoAlbum } : content, null, 2) + '\n');
  console.table(stats);
  const bytes = stats.reduce((sum, asset) => sum + asset.bytes, 0);
  console.log(`已校验 ${pictures.length} 张相片，${stats.length} 个媒体文件，合计 ${bytes} 字节。`);
  if (bytes > 14_000_000) console.warn('媒体超过约 14 MB，请检查真机网络与磁盘预算。');
}

try {
  if (!['validate', 'build', 'dev'].includes(operation)) throw new Error('参数须为 validate、build 或 dev。');
  await mkdir(staging, { recursive: true, mode: 0o700 });
  const stage = await mkdtemp(resolve(staging, 'session-'));
  try {
    await prepare(stage);
    if (operation !== 'validate') {
      const vite = resolve(root, 'node_modules/vite/bin/vite.js');
      const args = operation === 'build' ? ['build'] : ['--host', '127.0.0.1'];
      if (operation === 'dev' && extraArguments.some((arg) => arg === '--host' || arg.startsWith('--host='))) {
        throw new Error('私有预览绑定 127.0.0.1，请使用 --port 调整端口。');
      }
      await run(process.execPath, [vite, ...args, '--mode', 'private', ...extraArguments], {
        cwd: root, stdio: 'inherit',
        env: { ...process.env, NODE_ENV: operation === 'build' ? 'production' : 'development', BIRTHDAY_PRIVATE_PUBLIC: stage },
      });
    }
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
