const required = [
  'PUBLIC_SUPABASE_URL',
  'PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'PUBLIC_BASE_PATH',
  'PUBLIC_SITE_URL',
];

for (const name of required) {
  if (!process.env[name]) throw new Error(`Missing ${name} for production deployment.`);
}

const api = new URL(process.env.PUBLIC_SUPABASE_URL);
const site = new URL(process.env.PUBLIC_SITE_URL);
const base = process.env.PUBLIC_BASE_PATH;
const key = process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (api.protocol !== 'https:' || api.pathname !== '/' || api.hostname === 'supabase.com') {
  throw new Error('PUBLIC_SUPABASE_URL must be the HTTPS project API origin.');
}
if (!key.startsWith('sb_publishable_')) {
  throw new Error('PUBLIC_SUPABASE_PUBLISHABLE_KEY must be a publishable key.');
}
if (site.protocol !== 'https:' || site.pathname !== '/' || site.search || site.hash) {
  throw new Error('PUBLIC_SITE_URL must be the HTTPS site origin without a path.');
}
if (!base.startsWith('/') || !base.endsWith('/') || base.includes('//')) {
  throw new Error('PUBLIC_BASE_PATH must start and end with one slash.');
}

console.log('Production public configuration is present and well formed.');
