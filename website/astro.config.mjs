import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

const base = process.env.PUBLIC_BASE_PATH || '/';
const site = process.env.PUBLIC_SITE_URL || 'http://localhost:4321';

export default defineConfig({
  site,
  base,
  integrations: [react()],
  vite: {
    define: { __BUILD_WITH_FIXTURES__: JSON.stringify(process.env.BUILD_WITH_FIXTURES === '1') },
    plugins: [tailwindcss()],
  },
  markdown: { syntaxHighlight: 'shiki' },
});
