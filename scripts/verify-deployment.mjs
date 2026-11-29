import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, realpath, readlink, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import sharp from 'sharp';

const run = promisify(execFile);
const project = process.cwd();
const nginx = process.env.NGINX_BIN || 'nginx';
const mime = resolve(project, 'deploy/nginx/birthday-mime.conf');
const evidence = { checks: [] };
const record = (check) => { evidence.checks.push(check); console.log(`OK ${check}`); };
const work = await realpath(await mkdtemp(resolve(tmpdir(), 'birthday-release-')));
const fixture = resolve(work, 'fixture');
const demo = resolve(work, 'demo-root');
const privateStatic = resolve(work, 'private-subpath');
const environment = { ...process.env, BIRTHDAY_PRIVATE_SOURCE: fixture, BIRTHDAY_BASE: '/', VITE_E2E: '0' };
let service;
let browser;

function fetch(url, options = {}) {
  return new Promise((resolveRequest, reject) => {
    const client = request(url, { headers: options.headers }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('error', reject);
      response.on('end', () => {
        const body = Buffer.concat(chunks);
        resolveRequest({
          status: response.statusCode,
          headers: new Map(Object.entries(response.headers)),
          json: async () => JSON.parse(body.toString()),
          arrayBuffer: async () => body,
        });
      });
    });
    client.on('error', reject);
    client.end();
  });
}

async function port() {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const value = socket.address().port;
  socket.close();
  await once(socket, 'close');
  return value;
}

const configFixture = {
  schemaVersion: 1, recipientName: '测试昵称', heroPortraitId: 'synthetic',
  photos: [{ id: 'synthetic', src: 'photos/original.jpg', alt: '合成测试图' }],
  audio: { bgm: 'audio/original.mp3', voice: 'audio/original.m4a' },
  letter: { title: '私有构建测试信', paragraphs: ['本地合成测试，未包含个人内容。'] },
};

async function waitForUrl(url) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try { await fetch(url); return; } catch { await new Promise((resolveDelay) => setTimeout(resolveDelay, 100)); }
  }
  throw new Error(`Preview could not start: ${url}`);
}

async function makeFixture() {
  await mkdir(resolve(fixture, 'photos'), { recursive: true });
  await mkdir(resolve(fixture, 'audio'), { recursive: true });
  await sharp(resolve(project, 'public/demo/photos/01-detail.jpg')).resize(2000)
    .withMetadata({ orientation: 6, exif: { IFD0: { Artist: 'TEST private fixture' }, IFD3: { GPSLatitudeRef: 'N', GPSLongitudeRef: 'E' } } })
    .jpeg().toFile(resolve(fixture, 'photos/original.jpg'));
  await writeFile(resolve(fixture, 'photos/unused.txt'), 'UNREFERENCED_PRIVATE_TEST_FIXTURE');
  await writeFile(resolve(fixture, 'birthday.json'), JSON.stringify({ ...configFixture, heroPortraitId: null }));
  await assert.rejects(run('npm', ['run', 'validate:private'], { env: environment }), /heroPortraitId/);
  await symlink(resolve(project, 'public/demo/photos/02-detail.jpg'), resolve(fixture, 'photos/out-of-tree.jpg'));
  await writeFile(resolve(fixture, 'birthday.json'), JSON.stringify({
    ...configFixture, photos: [{ id: 'synthetic', src: 'photos/out-of-tree.jpg' }],
  }));
  await assert.rejects(run('npm', ['run', 'validate:private'], { env: environment }), /素材须为本目录内的普通文件/);
  await writeFile(resolve(fixture, 'birthday.json'), JSON.stringify(configFixture));
  await run('ffmpeg', ['-nostdin', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=350:duration=2', '-c:a', 'libmp3lame', resolve(fixture, 'audio/original.mp3')]);
  await run('ffmpeg', ['-nostdin', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-c:a', 'aac', resolve(fixture, 'audio/original.m4a')]);
  await run('npm', ['run', 'validate:private'], { env: environment });
  record('strict validation rejects an absent portrait and out-of-tree media, and accepts a synthetic private fixture');
}

async function checkPrivateDev() {
  const devPort = await port();
  const url = `http://127.0.0.1:${devPort}`;
  const dev = spawn(process.execPath, [
    'scripts/private-content.mjs', 'dev', '--port', String(devPort), '--strictPort', '--bypass-lock',
  ], { env: environment, stdio: 'ignore' });
  const done = once(dev, 'exit');
  try {
    await waitForUrl(`${url}/birthday.json`);
    const response = await fetch(`${url}/birthday.json`);
    assert.equal(response.status, 200);
    const content = await response.json();
    assert.equal(content.recipientName, '测试昵称');
    assert.equal((await fetch(`${url}/${content.photos[0].src}`)).status, 200);
    assert.equal((await fetch(`${url}/private/birthday.json`)).status !== 200, true);
  } finally {
    dev.kill('SIGINT');
    await done;
  }
  record('isolated loopback private development serves sanitized media');
}

async function build() {
  await run('npm', ['run', 'build', '--', '--outDir', demo, '--emptyOutDir'], { env: environment });
  await run('npm', ['run', 'build:private', '--', '--outDir', privateStatic, '--emptyOutDir'], { env: { ...environment, BIRTHDAY_BASE: '/birthday/' } });
  const publicConfig = await readFile(resolve(demo, 'birthday.json'), 'utf8');
  assert.match(publicConfig, /"demo": true/);
  assert.doesNotMatch(await readFile(resolve(demo, 'SHA256SUMS'), 'utf8'), /media\/|original|private\//);
  assert.doesNotMatch(await readFile(resolve(privateStatic, 'SHA256SUMS'), 'utf8'), /(^| )demo\/|unused|original|private\//m);
  for (const script of (await readdir(resolve(privateStatic, 'assets'))).filter((file) => file.endsWith('.js'))) {
    assert.doesNotMatch(await readFile(resolve(privateStatic, 'assets', script), 'utf8'), /demo\/photos\//);
  }
  const output = JSON.parse(await readFile(resolve(privateStatic, 'birthday.json'), 'utf8'));
  const thumb = await sharp(resolve(privateStatic, output.photos[0].src)).metadata();
  const detail = await sharp(resolve(privateStatic, output.photos[0].detail)).metadata();
  assert(thumb.height <= 800 && thumb.width <= 800 && thumb.width > thumb.height);
  assert(detail.height <= 1600 && detail.width <= 1600 && detail.width > detail.height);
  assert(!detail.exif && !detail.orientation && !thumb.exif);
  assert.equal(JSON.parse(await readFile(resolve(privateStatic, 'birthday-release.json'), 'utf8')).base, '/birthday/');
  record('root demo and private subpath builds isolated, EXIF and unpublished sources absent, orientation fixed');
}

async function prepareRoot(name) {
  const root = resolve(work, name);
  await mkdir(resolve(root, 'releases'), { recursive: true });
  await writeFile(resolve(root, '.birthday-release-root'), 'BirthdayUniverse releases v1\n');
  return root;
}

async function exerciseReleases(root, secondaryRoot) {
  const script = ['scripts/deploy-nginx.sh', '--local', '--root', root, '--artifact', demo];
  const surplus = resolve(demo, 'unlisted.bak');
  await writeFile(surplus, 'UNLISTED_FILE_TEST_FIXTURE');
  await assert.rejects(run('bash', [...script, '--version', 'first']), /Bundle inventory differs/);
  await rm(surplus);
  await run('bash', [...script, '--version', 'first']);
  assert.deepEqual(await readdir(resolve(root, 'releases')), []);
  await run('bash', [...script, '--version', 'first', '--apply']);
  await run('bash', [...script, '--version', 'second', '--apply']);
  await assert.rejects(run('bash', [...script, '--version', 'second', '--apply']), /already exists/);
  const rollback = ['scripts/rollback-nginx.sh', '--local', '--root', root];
  assert.match((await run('bash', [...rollback, '--list'])).stdout, /second/);
  await run('bash', [...rollback, '--version', 'first']);
  assert.equal(await readlink(resolve(root, 'current')), 'releases/second');
  await run('bash', [...rollback, '--version', 'first', '--apply']);
  assert.equal(await readlink(resolve(root, 'current')), 'releases/first');
  await assert.rejects(run('bash', ['scripts/deploy-nginx.sh', '--local', '--root', secondaryRoot, '--artifact', privateStatic, '--version', 'private', '--private']), /--access/);
  await run('bash', ['scripts/deploy-nginx.sh', '--local', '--root', secondaryRoot, '--artifact', privateStatic, '--version', 'private', '--private', '--access', 'basic', '--apply']);
  await run('bash', ['scripts/deploy-nginx.sh', '--host', 'example.invalid', '--root', '/var/www/birthday', '--artifact', demo, '--version', 'dry']);
  record('deployment dry run, checksums, version collision, private confirmation and atomic rollback');
}

async function startNginx(root, secondaryRoot) {
  const rootPort = await port(), subPort = await port(), redirectPort = await port();
  const mount = resolve(work, 'mount');
  await mkdir(mount);
  await mkdir(resolve(work, 'logs'));
  await symlink(resolve(secondaryRoot, 'current'), resolve(mount, 'birthday'));
  const passwordFile = resolve(work, 'local.htpasswd');
  const credentials = { username: 'test', password: 'local-nginx-test-only' };
  const hash = (await run('htpasswd', ['-nb', credentials.username, credentials.password])).stdout;
  await writeFile(passwordFile, hash);
  const rootConfig = (await readFile('deploy/nginx/birthday.conf.example', 'utf8'))
    .replace(/^    listen (?:\[::\]).*\n/gm, '')
    .replace('listen 80;', `listen 127.0.0.1:${redirectPort};`)
    .replace('listen 443 ssl;', `listen 127.0.0.1:${rootPort};`)
    .replace(/^    ssl_(?:certificate(?:_key)?|protocols).*\n/gm, '')
    .replace('/var/www/birthday/current', `"${resolve(root, 'current')}"`)
    .replace('/etc/nginx/snippets/birthday-mime.conf', `"${mime}"`);
  const subConfig = (await readFile('deploy/nginx/birthday-subpath.conf.example', 'utf8'))
    .replace('root /var/www/birthday-mount;', `root "${mount}";`)
    .replace('/etc/nginx/snippets/birthday-mime.conf', `"${mime}"`)
    .replace('# auth_basic "Birthday";', 'auth_basic "Birthday";')
    .replace('# auth_basic_user_file /etc/nginx/auth/birthday.htpasswd;', `auth_basic_user_file "${passwordFile}";`);
  const config = resolve(work, 'nginx.conf');
  await writeFile(config, `
    master_process off;
    error_log "${work}/error.log" warn;
    pid "${work}/nginx.pid";
    events { worker_connections 64; }
    http { ${rootConfig} server { listen 127.0.0.1:${subPort}; ${subConfig} } }
  `);
  const args = ['-p', `${work}/`, '-c', config];
  evidence.nginx = (await run(nginx, ['-v'])).stderr.trim();
  await run(nginx, ['-t', ...args]);
  service = spawn(nginx, [...args, '-g', 'daemon off;'], { stdio: 'ignore' });
  const rootUrl = `http://127.0.0.1:${rootPort}`;
  const subUrl = `http://127.0.0.1:${subPort}`;
  await waitForUrl(rootUrl);
  const redirect = await fetch(`http://127.0.0.1:${redirectPort}/?local=true`, { redirect: 'manual' });
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get('location'), 'https://birthday.example.com/?local=true');
  const res = await fetch(`${rootUrl}/`, { headers: { 'Accept-Encoding': 'gzip' } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'private, no-store');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('content-encoding'), 'gzip');
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
  for (const path of ['/unavailable.jpg', '/.env', '/SHA256SUMS', '/birthday-release.json', '/index.html.bak']) {
    assert.equal((await fetch(rootUrl + path)).status, 404);
  }
  const sub = `${subUrl}/birthday/`;
  const slash = await fetch(`${subUrl}/birthday?test=1`, { redirect: 'manual' });
  assert.equal(slash.status, 308);
  assert.match(slash.headers.get('location'), /\/birthday\/\?test=1$/);
  const authorization = `Basic ${Buffer.from(`${credentials.username}:${credentials.password}`).toString('base64')}`;
  const protectedAssets = ['', 'birthday.json', 'media/photos/001-thumb.jpg', 'media/audio/bgm.mp3', 'media/audio/voice.m4a'];
  for (const path of protectedAssets) {
    const denied = await fetch(sub + path);
    assert.equal(denied.status, 401);
    assert.match(denied.headers.get('www-authenticate'), /^Basic/);
    assert.equal(denied.headers.get('cache-control'), 'private, no-store');
    const allowed = await fetch(sub + path, { headers: { Authorization: authorization } });
    assert.equal(allowed.status, 200);
  }
  for (const [path, type] of [['media/audio/bgm.mp3', 'audio/mpeg'], ['media/audio/voice.m4a', 'audio/mp4']]) {
    const range = await fetch(sub + path, { headers: { Authorization: authorization, Range: 'bytes=0-31' } });
    assert.equal(range.status, 206);
    assert.equal(range.headers.get('content-type'), type);
    assert.match(range.headers.get('content-range'), /^bytes 0-31\/\d+$/);
    assert.equal((await range.arrayBuffer()).byteLength, 32);
  }
  record('isolated nginx -t, HTTP redirect, hashes hidden, gzip, safety/cache headers, 404s, Basic Auth, MP3/M4A MIME and Range');
  return { rootUrl, sub, credentials };
}

async function browserJourney(url, credentials) {
  const page = await browser.newPage({ reducedMotion: 'reduce', httpCredentials: credentials });
  // The first cake draw can block input dispatch while headless WebGL compiles its materials.
  const enterWish = () => page.getByRole('button', { name: '为你点亮生日星光', exact: true }).click({ timeout: 90_000 });
  const failures = [];
  const requests = [];
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('request', (request) => requests.push(request.url()));
  page.on('response', (response) => { if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`); });
  if (credentials) await page.addInitScript(() => {
    const create = window.Audio;
    window.testAudio = [];
    window.Audio = function (...args) {
      const element = new create(...args);
      window.testAudio.push(element);
      element.addEventListener('playing', () => { document.documentElement.dataset.testPlaying = element.currentSrc; });
      return element;
    };
  });
  try {
    await page.goto(url);
    await page.locator('#world[data-renderer]').waitFor({ timeout: 30_000 });
    const named = (name) => page.getByRole('button', { name, exact: true });
    await named('开启惊喜').click();
    if (credentials) await page.locator('html[data-test-playing$="/media/audio/bgm.mp3"]').waitFor();
    await named('查看照片').click();
    await page.getByRole('dialog').getByRole('img').waitFor();
    await named('关闭照片').click();
    await named('继续前行').click();
    await named('收下我的心意').click();
    await enterWish();
    await named('许愿并吹灭蜡烛').click();
    await named('还有一份礼物').click();
    await named('打开你的礼物').click();
    await named('再看一次').waitFor();
    if (credentials) {
      const aacSupported = await page.evaluate(() => !!document.createElement('audio').canPlayType('audio/mp4; codecs="mp4a.40.2"'));
      if (aacSupported) {
        await named('听语音祝福').click();
        await page.locator('html[data-test-playing$="/media/audio/voice.m4a"]').waitFor();
        evidence.voice = 'Protected AAC voice reached its real playing event.';
      }
      await named('再看一次').click();
      await named('开启音乐').waitFor();
      for (let retry = 0; retry < 3; retry++) {
        assert.deepEqual(await page.evaluate(() => window.testAudio.map((audio) => audio.paused)), [true, true]);
        await page.evaluate(() => { delete document.documentElement.dataset.testPlaying; });
        await named('开启惊喜').click();
        await page.locator('html[data-test-playing$="/media/audio/bgm.mp3"]').waitFor();
        assert.deepEqual(await page.evaluate(() => window.testAudio.map((audio) => audio.paused)), [false, true]);
        if (retry < 2) {
          await named('继续前行').click();
          await named('收下我的心意').click();
          await enterWish();
          await named('许愿并吹灭蜡烛').click();
          await named('还有一份礼物').click();
          await named('打开你的礼物').click();
          await named('再看一次').click();
          await named('开启音乐').waitFor();
        }
      }
      evidence.replayAudio = 'Three replays reused one background track and one voice track; both paused on reset.';
    }
    assert.deepEqual(failures, []);
    assert(requests.every((entry) => entry.startsWith(url)));
    if (credentials) assert(requests.some((entry) => entry.includes('media/audio/bgm.mp3')));
  } finally {
    await page.close();
  }
  record(`production browser journey at ${new URL(url).pathname}`);
}

try {
  await makeFixture();
  await checkPrivateDev();
  await build();
  const root = await prepareRoot('root-site');
  const secondary = await prepareRoot('subpath-site');
  await exerciseReleases(root, secondary);
  const { rootUrl, sub, credentials } = await startNginx(root, secondary);
  browser = await chromium.launch({ channel: process.env.PW_CHANNEL, args: ['--enable-unsafe-swiftshader'] });
  await browserJourney(`${rootUrl}/`);
  await browserJourney(sub, credentials);
  await mkdir('artifacts/deployment', { recursive: true });
  await writeFile('artifacts/deployment/report.json', JSON.stringify(evidence, null, 2) + '\n');
} finally {
  await browser?.close();
  if (service?.exitCode === null) {
    const done = once(service, 'exit');
    service.kill('SIGTERM');
    await done;
  }
  await rm(work, { recursive: true, force: true });
}
