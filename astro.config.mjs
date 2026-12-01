// @ts-check
import { defineConfig } from 'astro/config';

// Public URL of the live site. Link previews (WhatsApp, Facebook, Messenger)
// need absolute URLs, so this must match where the site is served.
// Set SITE_URL for a custom domain; otherwise the host's own production URL is
// used (Netlify / Vercel / GitHub Pages), falling back to the Cloudflare Pages address.
const env = process.env;
// GitHub Pages serves a project repo at https://<user>.github.io/<repo>/
const [ghOwner, ghRepo] = (env.GITHUB_PAGES === 'true' && env.GITHUB_REPOSITORY?.split('/')) || [];
const ghUserSite = ghRepo && ghRepo.toLowerCase() === `${ghOwner.toLowerCase()}.github.io`;
const site =
  env.SITE_URL ||
  (ghOwner && `https://${ghOwner.toLowerCase()}.github.io`) ||
  (env.CONTEXT === 'production' && env.URL) || // Netlify
  (env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
  'https://rafid-jarin.pages.dev';

// Sub-path the site lives under (only for a GitHub Pages project repo without a custom domain).
const base = env.BASE_PATH || (ghRepo && !ghUserSite && !env.SITE_URL ? `/${ghRepo}/` : undefined);

// https://astro.build/config
export default defineConfig({ site, base });
