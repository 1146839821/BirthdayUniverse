import { expect, test } from '@playwright/test';

const fixtures = [1, 8, 20, 40];

for (const count of fixtures) {
  test(`${count} photos load in 3D and release after leaving their scene`, async ({ page }, info) => {
    test.skip(info.project.name === 'mobile' && count !== 20, 'The size matrix runs on desktop, with a mobile demo pass.');
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('404')) errors.push(message.text()); });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    if (count !== 20) {
      await page.route('**/birthday.json', (route) => route.fulfill({ json: {
        schemaVersion: 1,
        photos: Array.from({ length: count }, (_, i) => ({
          id: `item-${i}`,
          src: count === 8 && i === 0 ? 'demo/photos/missing.jpg' : `demo/photos/${String(i % 20 + 1).padStart(2, '0')}.jpg`,
          alt: `测试照片 ${i + 1}`,
          caption: `回忆 ${i + 1}`,
          date: i === 0 ? '2024-02-29' : null,
        })),
      } }));
      await page.route('**/demo/photos/missing.jpg', (route) => route.fulfill({ status: 404, body: 'missing' }));
    }
    await page.goto('/');
    const world = page.locator('#world');
    await expect(world).toHaveAttribute('data-renderer', 'webgl', { timeout: 30_000 });
    const baseline = await world.getAttribute('data-resources');
    await page.getByRole('button', { name: '开启惊喜' }).click();
    await expect(world).toHaveAttribute('data-frames', `${count - Number(count === 8)}/${count}`, { timeout: 30_000 });
    const viewport = page.viewportSize()!;
    if (count === 1) {
      await page.mouse.move(viewport.width * .5, viewport.height * .37);
      await page.mouse.down();
      await page.mouse.move(viewport.width * .57, viewport.height * .37, { steps: 4 });
      await page.mouse.up();
      await expect(page.getByRole('dialog')).toBeHidden();
      await page.mouse.click(viewport.width * .5, viewport.height * .37);
    } else {
      await page.getByRole('button', { name: '查看照片' }).click();
    }
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    if (count === 8) {
      await expect(dialog.getByRole('status')).toHaveText('这张照片暂时无法打开');
      await expect(dialog.locator('time')).toHaveText('2024-02-29');
      await dialog.getByRole('button', { name: '下一张照片' }).click();
      await expect(dialog.locator('time')).toBeHidden();
    }
    await expect(dialog.getByRole('img')).toBeVisible();
    if (count === 20) {
      await page.screenshot({ path: `artifacts/screenshots/${info.project.name}-photo-detail.png` });
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: '查看照片' })).toBeFocused();
    if (count === 20) await page.screenshot({ path: `artifacts/screenshots/${info.project.name}-memories.png` });
    await page.getByRole('button', { name: '继续前行' }).click();
    await expect(page.locator('body')).toHaveAttribute('data-act', 'heart');
    await expect(world).toHaveAttribute('data-heart-photos', String(count));
    if (count === 20) await page.screenshot({ path: `artifacts/screenshots/${info.project.name}-heart.png` });
    expect(await world.getAttribute('data-resources')).not.toBe(baseline);
    await page.getByRole('button', { name: '返回' }).click();
    await page.getByRole('button', { name: '返回' }).click();
    await expect(world).toHaveAttribute('data-resources', baseline!);
    expect(errors).toEqual([]);
  });
}
