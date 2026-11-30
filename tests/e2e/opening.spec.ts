import { expect, test } from '@playwright/test';

test('production cover loads without errors or horizontal overflow', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#world')).toHaveAttribute('data-renderer', 'webgl', { timeout: 30_000 });
  await expect(page.getByRole('heading', { name: '有一份特别的礼物，正在穿越星海。' })).toBeVisible();
  const start = page.getByRole('button', { name: '开启惊喜' });
  await expect(start).toBeInViewport();
  expect((await page.request.get('/favicon.svg')).headers()['content-type']).toContain('image/svg+xml');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  const screenshot = await page.screenshot({ path: `artifacts/screenshots/${info.project.name}-intro.png` });
  const pixels = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0, 160, 160);
    const { data: rgba } = context.getImageData(69, 49, 22, 20);
    return rgba.some((value, index) => index % 4 === 0 && value > 120);
  }, screenshot.toString('base64'));
  expect(pixels).toBe(true);
  const browserNow = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(new Date(browserNow + 1000));
  await start.click();
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'exiting');
  await page.getByRole('button', { name: '跳过' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-act', 'memories');
  await page.getByRole('button', { name: '返回' }).click();
  await expect(start).toBeEnabled();
  expect(errors).toEqual([]);
});

test('WebGL2 absence and rejected audio preserve the opening', async ({ page }) => {
  await page.route('**/birthday.json', (route) => route.fulfill({ json: { schemaVersion: 1, audio: { bgm: 'demo/silent.mp3' } } }));
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options?: unknown) {
      if (kind === 'webgl2') return null;
      return Reflect.apply(original, this, [kind, options]);
    } as typeof original;
    HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('Gesture denied', 'NotAllowedError'));
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#world')).toHaveAttribute('data-renderer', 'canvas');
  const sound = page.locator('#sound');
  await expect(sound).toBeVisible();
  await expect.poll(async () => sound.textContent()).toMatch(/开启音乐|重试音乐|暂停音乐/);
  await page.getByRole('button', { name: '开启惊喜' }).click();
  await expect(page.getByRole('button', { name: '重试音乐' })).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-act', 'memories');
});
