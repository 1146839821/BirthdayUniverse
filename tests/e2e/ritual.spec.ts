import { expect, test } from '@playwright/test';
import { goToWish } from './story-journey';

test('six acts, candles and fireworks, gift opening, letter and replay', async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  const foreign: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', (request) => { if (new URL(request.url()).origin !== 'http://127.0.0.1:4173') foreign.push(request.url()); });
  await page.addInitScript(() => {
    const registered = new Map<AbortSignal, number>();
    const addListener = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (type, listener, options) {
      if (typeof options === 'object' && options?.signal && !options.signal.aborted) {
        const signal = options.signal;
        if (!registered.has(signal)) addListener.call(signal, 'abort', () => registered.delete(signal), { once: true });
        registered.set(signal, (registered.get(signal) ?? 0) + 1);
      }
      addListener.call(this, type, listener, options);
    };
    Object.defineProperty(document, 'birthdayListenerCount', { get: () => [...registered.values()].reduce((sum, count) => sum + count, 0) });
    const active = new Set<number>();
    const note = () => { if (document.documentElement) document.documentElement.dataset.rafRequests = String(active.size); };
    const request = window.requestAnimationFrame;
    const cancel = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback) => {
      const id = request((time) => {
        active.delete(id);
        note();
        callback(time);
      });
      active.add(id);
      note();
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      active.delete(id);
      note();
      cancel(id);
    };
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const world = page.locator('#world');
  await expect(world).toHaveAttribute('data-renderer', 'webgl', { timeout: 30_000 });
  const listenerCount = () => page.evaluate(() => Reflect.get(document, 'birthdayListenerCount') as number);
  const initialListenerCount = await listenerCount();
  expect(initialListenerCount).toBeGreaterThan(0);
  const [geometryBaseline, textureBaseline] = (await world.getAttribute('data-resources'))!.split('/').map(Number);
  await goToWish(page);
  await expect(world).toHaveAttribute('data-ritual', /"flame":1/);
  await page.screenshot({ path: `artifacts/screenshots/${info.project.name}-wish.png` });
  const transition = await page.getByRole('button', { name: '许愿并吹灭蜡烛' }).evaluate((element: HTMLButtonElement) => {
    element.click();
    element.click();
    return document.body.dataset.wish;
  });
  expect(transition).toBe('extinguishing');
  const cake = page.getByRole('button', { name: '还有一份礼物' });
  await expect(cake).toBeEnabled({ timeout: 30_000 });
  await expect(world).toHaveAttribute('data-ritual', /"flame":0.*"sparks":true/);
  await expect(page.getByRole('heading', { name: 'Happy Birthday' })).toBeVisible();
  await page.screenshot({ path: `artifacts/screenshots/${info.project.name}-fireworks.png` });
  await cake.click();
  await expect(world).toHaveAttribute('data-ritual', /"open":0/);
  await page.screenshot({ path: `artifacts/screenshots/${info.project.name}-letter.png` });
  const opened = await page.getByRole('button', { name: '打开你的礼物' }).evaluate((element: HTMLButtonElement) => {
    element.click();
    element.click();
    return document.body.dataset.letter;
  });
  expect(opened).toBe('opening');
  const letter = page.getByRole('region', { name: '迟到两三天的拥抱' });
  await expect(letter).toBeVisible({ timeout: 20_000 });
  await expect(world).toHaveAttribute('data-ritual', /"open":1/);
  await expect(letter.getByRole('button', { name: '听语音祝福' })).toBeHidden();
  const paper = letter.locator('#letter-body');
  await paper.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  const end = letter.getByText('我爱你，不止今天。', { exact: true });
  await expect(end).toBeInViewport();
  await page.screenshot({ path: `artifacts/screenshots/${info.project.name}-letter-end.png` });
  await letter.getByRole('button', { name: '再看一次' }).click();
  await expect(letter).toBeHidden();
  await expect(page.locator('body')).toHaveAttribute('data-wish', 'lit');
  await expect(page.locator('body')).toHaveAttribute('data-letter', 'sealed');
  // Three uploads one sampler for its shared PBR DFG lookup table on the first cake frame.
  await expect(world).toHaveAttribute('data-resources', `${geometryBaseline}/${textureBaseline + 1}`);
  if (info.project.name === 'desktop') {
    for (let cycle = 0; cycle < 2; cycle++) {
      await goToWish(page);
      await expect(world).toHaveAttribute('data-ritual', /"flame":1/);
      await page.getByRole('button', { name: '许愿并吹灭蜡烛' }).click();
      await page.getByRole('button', { name: '还有一份礼物' }).click();
      await page.getByRole('button', { name: '打开你的礼物' }).click();
      await letter.getByRole('button', { name: '再看一次' }).click();
      await expect(world).toHaveAttribute('data-resources', `${geometryBaseline}/${textureBaseline + 1}`);
      await expect(page.locator('html')).toHaveAttribute('data-raf-requests', '1');
      expect(await listenerCount()).toBe(initialListenerCount);
    }
  }
  expect(errors).toEqual([]);
  expect(foreign).toEqual([]);
});
