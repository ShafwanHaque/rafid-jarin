# Rafid & Jarin — Wedding Invitation

A bilingual (English / বাংলা) digital wedding invitation for **Rafid Md. Ahnaf & Tahmina Akter Jarin**,
Thursday 24 December 2026, 8:00 PM, Abdullah Convention Hall, Chattogram.

Built with [Astro](https://astro.build) as a single static page. There is no server, no database and no tracking.

## Sharing the invitation

| Link | Opens in |
| :--- | :--- |
| `https://rafid-jarin.pages.dev/` | the visitor's last-used language (English by default) |
| `https://rafid-jarin.pages.dev/?lang=bn` | Bangla |
| `https://rafid-jarin.pages.dev/?lang=en` | English |

Pasting the link into WhatsApp, Messenger or Facebook shows a preview card (`public/og-image.jpg`).
The site is hidden from Google and other search engines, but anyone with the link can open it.

## Changing text

All names, dates, times and venue details are in **`src/data/wedding.ts`**, with English and Bangla side by side.
If you change the date or time, also update `calStartUtc` / `calEndUtc` (UTC; Bangladesh is UTC+6)
so that "Add to calendar" stays correct, and regenerate the preview image (see below).

## Local development

Requires Node 22.23.4+ (see `.node-version`) and pnpm.

```sh
pnpm install
pnpm dev        # http://localhost:4321
pnpm build      # outputs static site to ./dist
pnpm preview    # serve ./dist locally
```

## Deploying to Cloudflare Pages

One-time setup:

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**, and select this repo.
2. Project name: `rafid-jarin`, which gives `rafid-jarin.pages.dev`. If that name is taken, see *Custom domain / different URL* below.
3. Build settings:
   - Framework preset: **Astro**
   - Build command: `pnpm build`
   - Build output directory: `dist`
4. Save and deploy.

Every push to `main` redeploys automatically.

`public/_headers` sets the `noindex` header, basic security headers and long-term caching for build assets.

### Custom domain / different URL

Link previews need the absolute URL of the site. If the site lives anywhere other than
`https://rafid-jarin.pages.dev`, add an environment variable in Cloudflare Pages
(**Settings → Environment variables**, Production):

```
SITE_URL = https://your-domain.com
```

Then redeploy.

## Background music

`public/music/background.mp3` is an original, quiet piano-and-pad piece (~100 s, loops), composed and
synthesised by `tools/compose-music.mjs`, so there are no copyright issues.
Browsers block sound until the visitor taps something, so the music starts when the envelope is opened.
The round button at the top-left plays or pauses it, and a visitor's choice is remembered.

- **Re-generate / tweak:** edit the chords, melodies or tempo in the script, then run `node tools/compose-music.mjs`.
- **Use a different song:** replace `public/music/background.mp3` with any MP3 (keep it under ~2 MB, and make sure
  you're allowed to use it). Change the playback volume with `MUSIC_VOLUME` in `src/scripts/main.ts`.

## Preview image & icons

- `public/og-image.jpg` (1200×630) is a screenshot of the hero section, used for link previews.
- `public/apple-touch-icon.png` (180×180) is the icon used when someone adds the page to their home screen.
- `public/favicon.svg` is the browser-tab icon.

WhatsApp and Facebook cache previews. After changing the image, refresh it with the
[Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) ("Scrape Again").

## Project layout

```text
src/
├── data/wedding.ts        ← all invitation content (EN + BN)
├── pages/index.astro      ← the page, assembled from sections
├── components/            ← Cover (envelope), Hero, Verse, Couple, Event, Countdown, Venue, Closing
│   └── botanical/         ← procedurally drawn leaves & flowers
├── scripts/main.ts        ← language toggle, envelope animation, countdown, calendar, share, map
├── styles/global.css
└── layouts/Layout.astro   ← <head>, meta tags, fonts
public/                    ← static files copied as-is (icons, preview image, robots.txt, _headers)
```
