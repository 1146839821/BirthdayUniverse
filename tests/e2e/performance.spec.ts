import { mkdir, writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function sample(page: Page, act: string) {
  await expect(page.locator('body')).toHaveAttribute('data-act', act);
  return page.evaluate(async (name) => {
    const world = document.getElementById('world')!;
    const stats: number[] = [], longTasks: number[] = [];
    const watcher = PerformanceObserver.supportedEntryTypes.includes('longtask')
      ? new PerformanceObserver((list) => longTasks.push(...list.getEntries().map((entry) => entry.duration))) : null;
    watcher?.observe({ entryTypes: ['longtask'] });
    await new Promise<void>((resolve) => {
      let first = 0, last = 0;
      const next = (time: number) => {
        if (!first) first = time;
        if (last) stats.push(time - last);
        last = time;
        if (time - first < 10_000) requestAnimationFrame(next);
        else resolve();
      };
      requestAnimationFrame(next);
    });
    watcher?.disconnect();
    stats.sort((a, b) => a - b);
    const rank = (q: number) => Math.round((stats[Math.floor((stats.length - 1) * q)] ?? 0) * 100) / 100;
    return {
      act: name, medianMs: rank(.5), p95Ms: rank(.95), frames: stats.length,
      longTasks: longTasks.length, maxLongTask: Math.round(Math.max(0, ...longTasks)),
      renderer: world.dataset.renderer, quality: world.dataset.quality,
      resources: world.dataset.resources,
      draw: world.dataset.renderStats ? JSON.parse(world.dataset.renderStats) : null,
    };
  }, act);
}

test('performance report for six live scenes and a throttled cold start', async ({ page, context, browser }, info) => {
  test.setTimeout(310_000);
  const client = await context.newCDPSession(page);
  await client.send('Network.enable');
  await client.send('Network.setCacheDisabled', { cacheDisabled: true });
  await client.send('Network.emulateNetworkConditions', { offline: false, latency: 100, downloadThroughput: 1_250_000, uploadThroughput: 625_000 });
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      const cta = document.getElementById('next') as HTMLButtonElement | null;
      if (!cta || cta.disabled) return;
      document.documentElement.dataset.startMs = String(Math.round(performance.now()));
      observer.disconnect();
    });
    observer.observe(document, { attributes: true, childList: true, subtree: true });
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-start-ms', /^\d+$/);
  const start = Number(await page.locator('html').getAttribute('data-start-ms'));
  const view = page.viewportSize();
  await expect(page.locator('#world')).toHaveAttribute('data-renderer', 'webgl', { timeout: 40_000 });
  const initial = await page.evaluate(() => performance.getEntriesByType('resource').map((entry) => {
    const asset = entry as PerformanceResourceTiming;
    return { path: new URL(asset.name).pathname, transfer: asset.transferSize, duration: Math.round(asset.duration) };
  }));
  await client.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await client.send('Network.setCacheDisabled', { cacheDisabled: false });
  const metrics = [await sample(page, 'intro')];
  await page.getByRole('button', { name: '开启惊喜' }).click();
  await page.getByRole('button', { name: '继续前行' }).waitFor({ timeout: 30_000 });
  metrics.push(await sample(page, 'memories'));
  await page.getByRole('button', { name: '继续前行' }).click();
  metrics.push(await sample(page, 'heart'));
  await page.getByRole('button', { name: '收下我的心意' }).click({ timeout: 30_000 });
  metrics.push(await sample(page, 'portrait'));
  await page.getByRole('button', { name: '为你点亮生日星光' }).click({ timeout: 30_000 });
  metrics.push(await sample(page, 'wish'));
  await page.getByRole('button', { name: '许愿并吹灭蜡烛' }).click();
  await page.getByRole('button', { name: '还有一份礼物' }).click({ timeout: 30_000 });
  metrics.push(await sample(page, 'letter'));
  await page.getByRole('button', { name: '打开你的礼物' }).click();
  await expect(page.getByRole('region', { name: '迟到两三天的拥抱' })).toBeVisible({ timeout: 30_000 });
  await mkdir('artifacts/performance', { recursive: true });
  await writeFile(`artifacts/performance/${info.project.name}.json`, JSON.stringify({
    browser: browser.version(), view, cold: { bandwidthMbps: 10, latencyMs: 100, clickReadyMs: start, resources: initial }, metrics,
  }, null, 2) + '\n');
  console.log(`${info.project.name} ready ${start} ms, frame medians ${metrics.map((item) => item.medianMs).join('/')} ms`);
});
