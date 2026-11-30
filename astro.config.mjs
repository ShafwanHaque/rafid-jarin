// @ts-check
import { defineConfig } from 'astro/config';

// Public URL of the live site. Link previews (WhatsApp, Facebook, Messenger)
// need absolute URLs, so this must match where the site is served.
// Set SITE_URL for a custom domain; otherwise the host's own production URL is
// used (Netlify / Vercel), falling back to the Cloudflare Pages address.
const env = process.env;
const site =
  env.SITE_URL ||
  (env.CONTEXT === 'production' && env.URL) || // Netlify
  (env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
  'https://rafid-jarin.pages.dev';

// https://astro.build/config
export default defineConfig({ site });
