import { expect, test } from '@playwright/test';

test('anniversary, hidden star puzzle, manual opening and nickname fireworks', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'One normal-motion nickname fireworks verification.');
  test.setTimeout(140_000);
  await page.route('**/birthday.json', (route) => route.fulfill({ json: {
    schemaVersion: 1, anniversary: '2020-02-02', recipientName: '星光',
    photos: [{ id: 'hidden', src: 'demo/photos/01.jpg', caption: '隐藏星光' }],
    features: { anniversaryCounter: true, hiddenMemory: true, hiddenMemoryPhotoId: 'hidden', anniversaryPuzzle: true },
    playback: { autoAdvance: false },
  } }));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (entry) => { if (entry.type() === 'error') errors.push(entry.text()); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?quality=medium');
  const world = page.locator('#world');
  await expect(world).toHaveAttribute('data-renderer', 'webgl', { timeout: 30_000 });
  await expect(page.locator('#anniversary-counter')).toHaveText(/一起走过 \d+ 天/);
  await expect(page.getByRole('button', { name: '打开隐藏回忆' })).toBeHidden();
  await page.getByRole('button', { name: '开启惊喜' }).click();
  const intoMemories = page.getByRole('button', { name: '走进回忆' });
  await expect(intoMemories).toBeEnabled();
  await expect(page.locator('body')).toHaveAttribute('data-act', 'intro');
  await intoMemories.click();
  await page.getByRole('button', { name: '打开隐藏回忆' }).click();
  const puzzle = page.getByRole('dialog', { name: '我们的纪念日' });
  await expect(puzzle).toBeVisible();
  await puzzle.getByLabel('还记得那一天吗？').fill('2020-02-03');
  await puzzle.getByRole('button', { name: '打开这颗星' }).click();
  await expect(puzzle.getByText('再想一想那个特别的日子。')).toBeVisible();
  await puzzle.getByLabel('还记得那一天吗？').fill('2020-02-02');
  await puzzle.getByRole('button', { name: '打开这颗星' }).click();
  await expect(puzzle).toBeHidden();
  await expect(page.getByRole('dialog', { name: '隐藏星光' })).toBeVisible();
  await page.keyboard.press('Escape');
  const next = page.getByRole('button', { name: '继续前行' });
  await expect(next).toBeEnabled();
  const afterDouble = await next.evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
    return document.body.dataset.act;
  });
  expect(afterDouble).toBe('heart');
  await page.getByRole('button', { name: '收下我的心意' }).click();
  await page.getByRole('button', { name: '为你点亮生日星光' }).click({ timeout: 30_000 });
  await expect(world).toHaveAttribute('data-ritual', /"flame":1/);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: '许愿并吹灭蜡烛' }).click();
  await expect(world).toHaveAttribute('data-ritual', /"nameVisible":true/, { timeout: 30_000 });
  await expect(page.locator('#description')).toHaveText('星光，生日快乐。');
  await expect(page.locator('#description')).toBeVisible();
  await page.screenshot({ path: 'artifacts/screenshots/desktop-nickname-fireworks.png' });
  await page.getByRole('button', { name: '还有一份礼物' }).click({ timeout: 30_000 });
  expect(errors).toEqual([]);
});
