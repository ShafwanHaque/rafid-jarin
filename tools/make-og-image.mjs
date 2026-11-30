/**
 * Renders the link-preview card (public/og-image.jpg, 1200×630) shown by
 * WhatsApp, Messenger, Facebook, Telegram, X, iMessage…
 *
 *   node tools/make-og-image.mjs
 *
 * Text comes from src/data/wedding.ts-equivalent values below; the photo is
 * src/assets/photos/groom-and-bride.jpeg. Needs Playwright's Chromium
 * (`pnpm exec playwright install chromium` once, if it isn't installed).
 */
import { chromium } from 'playwright';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const root = new URL('..', import.meta.url).pathname;
const photo = readFileSync(join(root, 'src/assets/photos/groom-and-bride.jpeg')).toString('base64');

const html = /* html */ `<!doctype html>
<html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Pinyon+Script&family=Cormorant+Garamond:ital,wght@0,400;1,400&family=Jost:wght@400;500&display=block">
<style>
  * { margin: 0; box-sizing: border-box; }
  body {
    width: 1200px; height: 630px; overflow: hidden; position: relative;
    background:
      radial-gradient(ellipse 70% 90% at 30% 40%, #fffdf8 0%, rgba(255,253,248,0) 70%),
      radial-gradient(ellipse 60% 70% at 100% 100%, #eadfcb 0%, rgba(234,223,203,0) 70%),
      #f4ede2;
    color: #3f433c;
    font-family: 'Cormorant Garamond', serif;
  }
  /* hairline frame */
  body::before {
    content: ''; position: absolute; inset: 22px;
    border: 1px solid rgba(180,140,76,.38);
  }
  .copy {
    position: absolute; left: 88px; top: 0; bottom: 0; width: 560px;
    display: flex; flex-direction: column; justify-content: center; align-items: center;
    text-align: center;
  }
  .eyebrow {
    font-family: 'Jost', sans-serif; font-weight: 500; font-size: 17px;
    letter-spacing: .42em; text-transform: uppercase; color: #a8803f;
    padding-left: .42em;
  }
  .names {
    margin-top: 18px;
    font-family: 'Pinyon Script', cursive; font-weight: 400;
    font-size: 116px; line-height: 1.02; color: #353a33;
  }
  .names .amp { display: block; font-size: 62px; line-height: 1; color: #a8803f; margin: 6px 0 2px; }
  .rule { width: 84px; height: 1px; margin: 30px 0 24px; background: linear-gradient(90deg, transparent, #b48c4c, transparent); }
  .date {
    font-family: 'Jost', sans-serif; font-weight: 400; font-size: 23px;
    letter-spacing: .36em; color: #3f433c; padding-left: .36em;
  }
  .venue { margin-top: 12px; font-style: italic; font-size: 25px; color: #6a6d64; }

  .arch {
    position: absolute; right: 112px; top: 58px;
    width: 343px; height: 514px; /* 2:3 */
    border-radius: 999px 999px 14px 14px; overflow: hidden;
    background: #1a1410;
    box-shadow: 0 30px 60px -28px rgba(60,40,20,.6), 0 0 0 1px rgba(180,140,76,.4);
  }
  .arch img {
    /* frame the couple + the twin lamps: crop (160,90)–(827,1090) of the 1000×1500 photo */
    position: absolute; width: 514px; left: -82px; top: -46px;
  }
  .arch::after {
    content: ''; position: absolute; inset: 9px;
    border: 1px solid rgba(240,217,162,.6);
    border-radius: 999px 999px 8px 8px;
  }
  .glow { position: absolute; width: 150px; height: 150px; border-radius: 50%;
    transform: translate(-50%,-50%); mix-blend-mode: screen;
    background: radial-gradient(circle, rgba(255,218,150,.6) 0%, rgba(255,190,110,.2) 34%, transparent 66%); }
</style></head>
<body>
  <div class="copy">
    <p class="eyebrow">The wedding of</p>
    <h1 class="names">Rafid<span class="amp">&amp;</span>Jarin</h1>
    <span class="rule"></span>
    <p class="date">24 · 12 · 2026</p>
    <p class="venue">Abdullah Convention Hall, Chattogram</p>
  </div>
  <div class="arch">
    <img src="data:image/jpeg;base64,${photo}" alt="">
    <span class="glow" style="left:${(305 - 160) * 0.514}px;top:${(205 - 90) * 0.514}px"></span>
    <span class="glow" style="left:${(490 - 160) * 0.514}px;top:${(213 - 90) * 0.514}px"></span>
  </div>
</body></html>`;

// Use Playwright's own browser if installed, otherwise any cached headless shell.
async function launch() {
  try {
    return await chromium.launch();
  } catch (err) {
    const cache = join(homedir(), '.cache/ms-playwright');
    const shell = existsSync(cache)
      ? readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop()
      : null;
    if (!shell) throw err;
    return chromium.launch({
      executablePath: join(cache, shell, 'chrome-headless-shell-linux64/chrome-headless-shell'),
    });
  }
}

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
const png = await page.screenshot({ type: 'png' });
await browser.close();

// progressive JPEG, well under WhatsApp's ~300 KB comfort zone
const out = join(root, 'public/og-image.jpg');
await sharp(png).jpeg({ quality: 86, progressive: true, mozjpeg: true }).toFile(out);
console.log('wrote', out);
