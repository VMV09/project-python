import { expect, test } from '@playwright/test';

const base = process.env.PLAYWRIGHT_BASE_SMOKE === '1' ? '/project-python' : '';
const appPath = (path = '') => `${base}/${path}`;
const conceptPath = appPath('concepts/reference-object-model/');

test('navigation, Markdown, tabs, and search reach the published fixture', async ({ page }) => {
  await page.goto(appPath());
  await page.getByRole('link', { name: 'Object model' }).first().click();
  await expect(page).toHaveURL(new RegExp(`${conceptPath.replaceAll('/', '\\/')}$`));
  await expect(page.getByRole('heading', { name: "Python's Object Model" })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Variables are names, not containers.' })).toBeVisible();
  await expect(page.locator('svg.object-diagram')).toBeVisible();

  await page.getByRole('tab', { name: 'Challenge' }).click();
  await expect(page.getByRole('tabpanel', { name: 'Challenge' })).toContainText('Expected behaviour');
  await page.getByRole('tab', { name: 'Codebase' }).click();
  await expect(page.getByRole('tabpanel', { name: 'Codebase' })).toContainText('View source');
  await page.getByRole('tab', { name: 'Concept' }).click();

  await page.keyboard.press('ControlOrMeta+k');
  const search = page.getByRole('dialog', { name: 'Search concepts' });
  await expect(search).toBeVisible();
  await search.getByRole('textbox', { name: 'Search concepts' }).fill('variables are names');
  await expect(search.getByRole('listitem')).toHaveCount(1);
  await search.getByRole('listitem').click();
  await expect(page).toHaveURL(new RegExp(`${conceptPath.replaceAll('/', '\\/')}$`));
});

test('theme and anonymous progress persist across reloads', async ({ page }) => {
  await page.goto(conceptPath);
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Mark complete' }).click();
  await page.getByRole('button', { name: /Bookmark/ }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('button', { name: 'Completed' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '★ Bookmarked' })).toHaveAttribute('aria-pressed', 'true');
});

test('Python runs locally and an infinite loop is terminated', async ({ page }) => {
  await page.goto(conceptPath);
  await page.getByRole('tab', { name: 'Challenge' }).click();
  const challenge = page.getByRole('tabpanel', { name: 'Challenge' });
  await challenge.locator('.python-runner').scrollIntoViewIfNeeded();
  const editor = challenge.locator('.monaco-editor');
  await expect(editor).toBeVisible({ timeout: 30_000 });

  await editor.click();
  await page.keyboard.insertText('print("hello from browser")');
  await challenge.getByRole('button', { name: 'Run Python code' }).click();
  await expect(challenge.getByRole('log')).toContainText('hello from browser', { timeout: 60_000 });
  await expect(challenge.locator('.python-runner__status')).toContainText('Finished');

  await challenge.getByRole('button', { name: 'Reset code and output' }).click();
  await editor.click();
  await page.keyboard.insertText('while True:\n    pass');
  await challenge.getByRole('button', { name: 'Run Python code' }).click();
  await expect(challenge.locator('.python-runner__status')).toContainText('Running', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(challenge.locator('.python-runner__status')).toContainText('Timed out', { timeout: 30_000 });
  await expect(challenge.getByRole('log')).toContainText('exceeded the 10 second limit');
});

test('mobile navigation opens without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(conceptPath);
  await page.getByRole('button', { name: 'Open curriculum navigation' }).click();
  await expect(page.getByRole('complementary', { name: 'Curriculum navigation' })).toBeVisible();
  await page.getByRole('button', { name: 'Close curriculum navigation' }).click();
  const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
});

test('desktop curriculum sidebar collapses and reopens', async ({ page }) => {
  await page.goto(conceptPath);
  await page.getByRole('button', { name: 'Collapse curriculum navigation' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-sidebar-collapsed', 'true');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-sidebar-collapsed', 'true');
  await page.getByRole('button', { name: 'Open curriculum navigation' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-sidebar-collapsed', 'false');
});

test('account pages expose signup validation and recovery without real credentials', async ({ page }) => {
  await page.route('https://example.supabase.co/**', (route) => route.fulfill({ status: 400, contentType: 'application/json', body: '{"msg":"Invalid login credentials"}' }));
  await page.goto(appPath('sign-up/'));
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await expect(page.getByText('Code you write stays in your browser.')).toBeVisible();
  const password = page.getByLabel('Password', { exact: true });
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('alert')).toContainText('Enter a name');
  await page.getByLabel('Name', { exact: true }).fill('Test Learner');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('alert')).toContainText('valid email');
  await page.getByLabel('Email address').fill('learner@example.com');
  await password.fill('short');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('alert')).toContainText('at least 8 characters');

  await page.getByRole('link', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('heading', { name: 'Recover your account' })).toBeVisible();
});

test('internal links resolve in the static fixture site', async ({ page, request }) => {
  const paths = [appPath(), conceptPath, appPath('sign-up/'), appPath('sign-in/'), appPath('forgot-password/'), appPath('reset-password/'), appPath('profile/')];
  const internal = new Set<string>();
  for (const path of paths) {
    const response = await page.goto(path);
    expect(response?.ok(), `${path} should load`).toBeTruthy();
    const hrefs = await page.locator('a[href]').evaluateAll((anchors) => anchors.map((anchor) => (anchor as HTMLAnchorElement).href));
    for (const href of hrefs) {
      const url = new URL(href);
      if (url.origin === new URL(page.url()).origin) internal.add(`${url.pathname}${url.search}`);
    }
  }
  for (const path of internal) {
    const response = await request.get(path);
    expect(response.ok(), `${path} should resolve`).toBeTruthy();
  }
});
