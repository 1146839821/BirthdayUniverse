import { expect, test } from '@playwright/test';

test('production cover loads without errors or horizontal overflow', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await expect(page.getByRole('heading', { name: '有一份特别的礼物，正在穿越星海。' })).toBeVisible();
  await expect(page.getByRole('button', { name: '开启惊喜' })).toBeInViewport();
  expect((await page.request.get('/demo/star.svg')).headers()['content-type']).toContain('image/svg+xml');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(errors).toEqual([]);
});
