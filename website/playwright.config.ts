import { defineConfig, devices } from '@playwright/test';

const baseSmoke = process.env.PLAYWRIGHT_BASE_SMOKE === '1';
const preview = baseSmoke || process.env.PLAYWRIGHT_DEV !== '1';
const port = baseSmoke ? 4323 : preview ? 4322 : 4321;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], channel: process.env.PLAYWRIGHT_USE_CHROME ? 'chrome' : undefined, viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: baseSmoke
      ? 'ASTRO_TELEMETRY_DISABLED=1 PUBLIC_BASE_PATH=/project-python/ PUBLIC_SUPABASE_URL=https://example.supabase.co PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test_only BUILD_WITH_FIXTURES=1 npm run build && TEST_BASE_PATH=/project-python PORT=4323 node scripts/serve-static.mjs'
      : preview
      ? 'ASTRO_TELEMETRY_DISABLED=1 PUBLIC_BASE_PATH=/ PUBLIC_SUPABASE_URL=https://example.supabase.co PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test_only BUILD_WITH_FIXTURES=1 npm run build && TEST_BASE_PATH=/ PORT=4322 node scripts/serve-static.mjs'
      : 'ASTRO_TELEMETRY_DISABLED=1 PUBLIC_BASE_PATH=/ PUBLIC_SUPABASE_URL=https://example.supabase.co PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test_only PUBLIC_SHOW_DEV_FIXTURES=1 npm run dev -- --host 127.0.0.1 --port 4321',
    url: `http://127.0.0.1:${port}${baseSmoke ? '/project-python/' : '/'}`,
    reuseExistingServer: !process.env.CI && !preview,
    timeout: 120_000,
  },
});
