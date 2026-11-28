import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function goToPortrait(page: Page, path = '/') {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(path);
  const world = page.locator('#world');
  await expect(world).toHaveAttribute('data-renderer', 'webgl', { timeout: 30_000 });
  await page.getByRole('button', { name: '开启惊喜' }).click();
  await page.getByRole('button', { name: '继续前行' }).click();
  await page.getByRole('button', { name: '收下我的心意' }).click();
  return world;
}

test('the selected demo portrait resolves to a sharp, correctly proportioned image', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (event) => { if (event.type() === 'error') errors.push(event.text()); });
  const world = await goToPortrait(page);
  await expect(world).toHaveAttribute('data-portrait', 'revealed', { timeout: 30_000 });
  const evidence = JSON.parse((await world.getAttribute('data-portrait-evidence'))!);
  expect(evidence.selected).toBe('demo-portrait');
  expect(evidence.count).toBeGreaterThan(5000);
  expect(evidence.ratio).toBeCloseTo(760 / 960);
  await page.screenshot({ path: `artifacts/screenshots/${info.project.name}-portrait.png` });
  expect(errors).toEqual([]);
});

test('broken primary image falls back to an alpha image under a low GPU budget', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'The fault matrix runs on desktop.');
  const photos = [
    { id: 'broken', src: 'demo/photos/broken.jpg', detail: 'demo/photos/redirect.jpg' },
    { id: 'transparent', src: 'demo/photos/transparent.png' },
  ];
  await page.route('**/birthday.json', (route) => route.fulfill({ json: { schemaVersion: 1, heroPortraitId: 'broken', photos } }));
  await page.route('**/broken.jpg', (route) => route.fulfill({ contentType: 'image/jpeg', body: 'bad jpg' }));
  await page.route('**/redirect.jpg', (route) => route.fulfill({ status: 302, headers: { location: 'http://localhost:4173/foreign.jpg' } }));
  await page.route('http://localhost:4173/foreign.jpg', (route) => route.fulfill({ contentType: 'image/jpeg', body: 'no CORS header' }));
  await page.route('**/transparent.png', (route) => route.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="200" height="200" fill="#fc9"/></svg>',
  }));
  const world = await goToPortrait(page, '/?quality=low');
  await expect(world).toHaveAttribute('data-portrait', 'revealed', { timeout: 30_000 });
  const evidence = JSON.parse((await world.getAttribute('data-portrait-evidence'))!);
  expect(evidence.selected).toBe('transparent');
  expect(evidence.count).toBeLessThan(2000);
  expect(evidence.count).toBeGreaterThan(1300);
  expect(evidence.ratio).toBe(2);
});

test('no configured pictures still shows a halo and recipient', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'The fault matrix runs on desktop.');
  await page.route('**/birthday.json', (route) => route.fulfill({ json: { schemaVersion: 1 } }));
  const world = await goToPortrait(page);
  await expect(world).toHaveAttribute('data-portrait', 'halo', { timeout: 30_000 });
  await expect(page.getByRole('heading', { name: '亲爱的，所有的星光都属于你' })).toBeVisible();
});

test('normal motion renders the GPU reconstruction before revealing the image', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'One non-reduced-motion capture in this phase.');
  test.setTimeout(100_000);
  await page.route('**/birthday.json', (route) => route.fulfill({ json: {
    schemaVersion: 1, heroPortraitId: 'hero', photos: [{ id: 'hero', src: 'demo/photos/portrait-detail.jpg' }],
  } }));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (event) => { if (event.type() === 'error') errors.push(event.text()); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?quality=low');
  const world = page.locator('#world');
  await expect(world).toHaveAttribute('data-renderer', 'webgl', { timeout: 30_000 });
  await page.getByRole('button', { name: '开启惊喜' }).click();
  await page.getByRole('button', { name: '继续前行' }).click();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: '跳过动画' }).click();
  await expect(world).toHaveAttribute('data-portrait', 'forming', { timeout: 30_000 });
  await page.screenshot({ path: 'artifacts/screenshots/desktop-portrait-forming.png' });
  await expect(world).toHaveAttribute('data-portrait', 'revealed', { timeout: 45_000 });
  expect(errors).toEqual([]);
});
