// @ts-check
import { defineConfig } from 'astro/config';

// Public URL of the live site. Link previews (WhatsApp, Facebook, Messenger)
// need absolute URLs, so this must match where the site is served.
// Override at build time with the SITE_URL env var, e.g. for a custom domain.
const site = process.env.SITE_URL || 'https://rafid-jarin.pages.dev';

// https://astro.build/config
export default defineConfig({ site });
