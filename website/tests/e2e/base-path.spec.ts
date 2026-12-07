import { expect, test } from '@playwright/test';

test.skip(process.env.PLAYWRIGHT_BASE_SMOKE !== '1', 'Run with PLAYWRIGHT_BASE_SMOKE=1 after the base-path fixture build.');

test('Pages base path serves routes, browser assets and Python runtime', async ({ page }) => {
  const runtimeAssets: string[] = [];
  page.on('response', (response) => {
    if (/pyodide|\.wasm|python_stdlib\.zip/.test(response.url())) runtimeAssets.push(response.url());
  });
  await page.goto('/project-python/concepts/reference-object-model/');
  await expect(page.getByRole('heading', { name: "Python's Object Model" })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Profile or sign in' })).toHaveAttribute('href', '/project-python/profile/');
  await page.getByRole('button', { name: 'Search concepts' }).click();
  await expect(page.getByRole('dialog', { name: 'Search concepts' }).getByRole('listitem')).toHaveAttribute('href', '/project-python/concepts/reference-object-model/');
  await page.getByRole('button', { name: 'Close search' }).click();

  await page.getByRole('tab', { name: 'Challenge' }).click();
  const challenge = page.getByRole('tabpanel', { name: 'Challenge' });
  await challenge.locator('.python-runner').scrollIntoViewIfNeeded();
  const editor = challenge.locator('.monaco-editor');
  await expect(editor).toBeVisible({ timeout: 30_000 });
  await editor.click();
  await page.keyboard.insertText('print("base path works")');
  await challenge.getByRole('button', { name: 'Run Python code' }).click();
  await expect(challenge.getByRole('log')).toContainText('base path works', { timeout: 60_000 });
  expect(runtimeAssets.some((url) => new URL(url).pathname.startsWith('/project-python/pyodide/'))).toBeTruthy();
  expect(runtimeAssets.some((url) => /pyodide\.asm\.wasm|python_stdlib\.zip/.test(url))).toBeTruthy();

  await page.goto('/project-python/sign-in/');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute('href', '/project-python/forgot-password/');
});
