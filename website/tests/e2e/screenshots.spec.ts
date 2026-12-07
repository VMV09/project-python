import { mkdir } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test.skip(process.env.CAPTURE_SCREENSHOTS !== '1', 'Run with CAPTURE_SCREENSHOTS=1 to update screenshots.');

test('capture desktop learning interface', async ({ page }) => {
  await mkdir('screenshots', { recursive: true });
  await page.setViewportSize({ width: 1080, height: 800 });
  await page.goto('/concepts/reference-object-model/');
  await expect(page.getByRole('heading', { name: "Python's Object Model" })).toBeVisible();
  await page.screenshot({ path: 'screenshots/desktop-top.png' });

  await page.setViewportSize({ width: 1080, height: 900 });
  await page.locator('.experiment-section').scrollIntoViewIfNeeded();
  await expect(page.locator('#panel-concept .monaco-editor')).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => window.scrollBy(0, -140));
  await page.screenshot({ path: 'screenshots/desktop-lower.png' });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/concepts/reference-object-model/');
  await page.screenshot({ path: 'screenshots/mobile.png' });

  await page.setViewportSize({ width: 1080, height: 800 });
  await page.goto('/concepts/reference-object-model/');
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'screenshots/desktop-light.png' });
});
