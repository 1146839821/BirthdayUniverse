import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { goToWish } from './story-journey';

async function resumePage(page: Page, showing: boolean) {
  await page.evaluate((show) => window.dispatchEvent(new PageTransitionEvent(show ? 'pageshow' : 'pagehide', { persisted: true })), showing);
}

test('complete fallback works offline with missing photos and denied audio and can resume', async ({ page, context }, info) => {
  test.setTimeout(100_000);
  const useStatic = info.project.name === 'mobile';
  await page.setViewportSize(useStatic ? { width: 360, height: 640 } : { width: 844, height: 390 });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/birthday.json', (route) => route.fulfill({ json: {
    schemaVersion: 1,
    audio: { bgm: 'demo/audio.mp3' },
    photos: [{ id: 'unavailable', src: 'demo/photos/absent.jpg', caption: '一张暂时离线的相片' }],
    letter: { signature: '签名测试' },
  } }));
  await page.addInitScript((staticOnly) => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options?: unknown) {
      if (kind === 'webgl2' || (kind === '2d' && staticOnly)) return null;
      return Reflect.apply(getContext, this, [kind, options]);
    } as typeof getContext;
    HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('Gesture denied', 'NotAllowedError'));
  }, useStatic);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const world = page.locator('#world');
  await expect(world).toHaveAttribute('data-renderer', useStatic ? 'static' : 'canvas', { timeout: 30_000 });
  await context.setOffline(true);
  const start = page.getByRole('button', { name: '开启惊喜' });
  await expect(start).toBeInViewport();
  await start.click();
  await expect(page.getByRole('button', { name: '重试音乐' })).toBeVisible();
  await page.getByRole('button', { name: '查看照片' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('status')).toHaveText('这张照片暂时无法打开', { timeout: 30_000 });
  await dialog.getByRole('button', { name: '关闭照片' }).click();
  await page.getByRole('button', { name: '继续前行' }).click();
  await page.getByRole('button', { name: '收下我的心意' }).click();
  await expect(world).toHaveAttribute('data-portrait', 'halo', { timeout: 30_000 });
  await page.getByRole('button', { name: '为你点亮生日星光' }).click();
  const blow = page.getByRole('button', { name: '许愿并吹灭蜡烛' });
  await expect(blow).toBeEnabled();
  await resumePage(page, false);
  await blow.click();
  await page.waitForTimeout(500);
  await expect(page.locator('body')).toHaveAttribute('data-wish', 'extinguishing');
  await resumePage(page, true);
  await page.getByRole('button', { name: '还有一份礼物' }).click();
  await page.getByRole('button', { name: '打开你的礼物' }).click();
  const letter = page.getByRole('region', { name: '迟到两三天的拥抱' });
  await expect(letter).toBeVisible();
  const paper = letter.locator('#letter-body');
  expect(await paper.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await paper.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect(letter.getByText('签名测试')).toBeInViewport();
  const replay = letter.getByRole('button', { name: '再看一次' });
  await expect(replay).toBeInViewport();
  await replay.click();
  await expect(start).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(errors).toEqual([]);
});

test('losing the WebGL context twice preserves the completed wish', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Run real WebGL extension injection on Chromium desktop.');
  test.setTimeout(150_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const world = page.locator('#world');
  await expect(world).toHaveAttribute('data-renderer', 'webgl', { timeout: 30_000 });
  const supported = await world.locator('canvas').evaluate((canvas: HTMLCanvasElement) => !!canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context'));
  test.skip(!supported, 'WEBGL_lose_context is unavailable in this graphics driver.');
  await goToWish(page);
  await page.getByRole('button', { name: '许愿并吹灭蜡烛' }).click();
  await page.getByRole('button', { name: '还有一份礼物' }).waitFor();
  await expect(page.getByRole('button', { name: '还有一份礼物' })).toBeEnabled();
  await world.locator('canvas').evaluate((canvas: HTMLCanvasElement & { testLoss?: WEBGL_lose_context }) => {
    canvas.testLoss = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context') ?? undefined;
    canvas.testLoss?.loseContext();
    window.setTimeout(() => canvas.testLoss?.restoreContext(), 500);
  });
  await expect(page.getByRole('status').filter({ hasText: '正在恢复星光' })).toBeVisible({ timeout: 2500 });
  await expect(world).toHaveAttribute('data-renderer', 'webgl', { timeout: 20_000 });
  await expect(page.locator('body')).toHaveAttribute('data-wish', 'celebrated');
  await world.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext());
  await expect(world).toHaveAttribute('data-renderer', 'canvas', { timeout: 20_000 });
  await expect(page.locator('body')).toHaveAttribute('data-wish', 'celebrated');
  await page.getByRole('button', { name: '还有一份礼物' }).click();
  await page.getByRole('button', { name: '打开你的礼物' }).click();
  await expect(page.getByRole('region', { name: '迟到两三天的拥抱' })).toBeVisible();
});
