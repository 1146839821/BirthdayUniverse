import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

export async function goToWish(page: Page) {
  await page.getByRole('button', { name: '开启惊喜' }).click();
  await page.getByRole('button', { name: '继续前行' }).click();
  await page.getByRole('button', { name: '收下我的心意' }).click();
  const portrait = page.getByRole('button', { name: '为你点亮生日星光' });
  await expect(portrait).toBeEnabled({ timeout: 30_000 });
  await portrait.click();
  await expect(page.getByRole('button', { name: '许愿并吹灭蜡烛' })).toBeEnabled();
}
