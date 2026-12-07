import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let browserClient: SupabaseClient | null = null;

/** Only the public URL and publishable key ever enter the browser bundle. */
export function getSupabaseClient(): SupabaseClient | null {
  if (typeof window === 'undefined') return null;

  const url = import.meta.env.PUBLIC_SUPABASE_URL;
  const key = import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;

  if (!browserClient) {
    browserClient = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        // Static GitHub Pages has no token-exchange endpoint. The browser-only
        // implicit flow also lets confirmation links open on another device.
        flowType: 'implicit',
      },
    });
  }
  return browserClient;
}

/** Preserve Astro's base path on GitHub Pages and local development. */
export function appPath(path = ''): string {
  const base = import.meta.env.BASE_URL || '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  return `${cleanBase}${path.replace(/^\/+/, '')}`;
}

export function authRedirectUrl(path: string): string {
  if (typeof window === 'undefined') return appPath(path);
  return new URL(appPath(path), window.location.origin).toString();
}
