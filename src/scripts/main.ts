import { ics } from '../data/wedding';

type Lang = 'en' | 'bn';

const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const toBn = (s: string) => s.replace(/\d/g, (d) => BN_DIGITS[+d]);
const wait = (ms: number) => new Promise((r) => setTimeout(r, reduceMotion ? 0 : ms));

let renderCountdown: () => void = () => {};

/* ---------------- language ---------------- */
function currentLang(): Lang {
  return root.dataset.lang === 'bn' ? 'bn' : 'en';
}

function applyLang(lang: Lang) {
  root.dataset.lang = lang;
  root.lang = lang;
  try {
    localStorage.setItem('rj-lang', lang);
  } catch {}
  const url = new URL(location.href);
  url.searchParams.set('lang', lang);
  history.replaceState(null, '', url);
  document.querySelectorAll<HTMLButtonElement>('[data-lang-set]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.langSet === lang));
  });
  renderCountdown();
}

async function switchLang(lang: Lang) {
  if (lang === currentLang()) return;
  root.classList.add('lang-fading');
  await wait(260);
  applyLang(lang);
  // let layout settle, then fade back in
  requestAnimationFrame(() => root.classList.remove('lang-fading'));
}

/* ---------------- background music ---------------- */
const MUSIC_VOLUME = 0.45;
let startMusic: () => void = () => {};

function initMusic() {
  const audio = document.getElementById('bgm') as HTMLAudioElement | null;
  const btn = document.getElementById('music-btn');
  if (!audio || !btn) return;

  let playing = false; // what the guest wants
  let hiddenPause = false; // paused only because the tab went to the background
  let fadeFrame = 0;

  const setState = (on: boolean) => {
    playing = on;
    root.classList.toggle('music-on', on);
    btn.setAttribute('aria-pressed', String(on));
  };

  // volume is read-only on iOS; there the fades are simply skipped
  const fadeTo = (to: number, ms: number, done?: () => void) => {
    cancelAnimationFrame(fadeFrame);
    const from = audio.volume;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      // clamp: float rounding can land a hair outside [0, 1], which throws
      audio.volume = Math.min(1, Math.max(0, from + (to - from) * k));
      if (k < 1) fadeFrame = requestAnimationFrame(step);
      else done?.();
    };
    fadeFrame = requestAnimationFrame(step);
  };

  const play = () => {
    setState(true);
    if (audio.paused) audio.volume = 0;
    audio
      .play()
      .then(() => fadeTo(MUSIC_VOLUME, 2500))
      .catch(() => setState(false)); // blocked or failed: just show it as off
  };

  const pause = () => {
    setState(false);
    fadeTo(0, 600, () => audio.pause());
  };

  btn.addEventListener('click', () => {
    if (playing) pause();
    else play();
    try {
      localStorage.setItem('rj-music', playing ? 'on' : 'off');
    } catch {}
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing && !audio.paused) {
      hiddenPause = true;
      audio.pause();
    } else if (!document.hidden && hiddenPause) {
      hiddenPause = false;
      if (playing) audio.play().catch(() => setState(false));
    }
  });

  // must run inside the envelope's click handler, so the browser allows sound
  startMusic = () => {
    let pref: string | null = null;
    try {
      pref = localStorage.getItem('rj-music');
    } catch {}
    if (pref !== 'off') play();
  };
}

/* ---------------- envelope cover ---------------- */
function initCover() {
  const cover = document.getElementById('cover');
  if (!cover) return;
  let opened = false;

  // let the cover greenery grow in once the page has painted
  setTimeout(() => cover.querySelectorAll('.corner').forEach((c) => c.classList.add('grown')), 80);

  const open = async (lang?: Lang) => {
    if (opened) return;
    opened = true;
    if (lang) applyLang(lang);
    startMusic(); // synchronous, still inside the tap
    cover.classList.add('is-opening'); // seal lifts, flap opens
    await wait(1000);
    cover.classList.add('is-letter'); // letter rises out of the envelope
    await wait(1100);
    cover.classList.add('is-leaving'); // whole cover dissolves
    document.body.classList.add('is-open');
    window.scrollTo(0, 0);
    await wait(900);
    cover.remove();
    document.getElementById('main')?.focus({ preventScroll: true });
  };

  cover.querySelectorAll<HTMLButtonElement>('[data-open]').forEach((btn) =>
    btn.addEventListener('click', () => open(btn.dataset.open as Lang)),
  );
  document.getElementById('envelope')?.addEventListener('click', () => open());
}

/* ---------------- scroll reveals ---------------- */
function initReveals() {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      }
    },
    { threshold: 0.18, rootMargin: '0px 0px -6% 0px' },
  );
  document.querySelectorAll('.reveal, .reveal-grow').forEach((el) => io.observe(el));
}

/* ---------------- countdown ---------------- */
function initCountdown() {
  const wrap = document.querySelector<HTMLElement>('.cd');
  if (!wrap) return;
  const target = new Date(wrap.dataset.target!).getTime();
  const nums = Object.fromEntries(
    [...wrap.querySelectorAll<HTMLElement>('[data-unit]')].map((el) => [el.dataset.unit!, el]),
  );
  const rings = Object.fromEntries(
    [...wrap.querySelectorAll<SVGCircleElement>('[data-ring]')].map((el) => [el.dataset.ring!, el]),
  );
  const done = document.querySelector<HTMLElement>('.cd-done');
  const last: Record<string, string> = {};

  renderCountdown = () => {
    const diff = Math.max(0, target - Date.now());
    const s = Math.floor(diff / 1000);
    const parts = {
      d: Math.floor(s / 86400),
      h: Math.floor((s % 86400) / 3600),
      m: Math.floor((s % 3600) / 60),
      s: s % 60,
    };
    const frac = { d: Math.min(1, parts.d / 100), h: parts.h / 24, m: parts.m / 60, s: parts.s / 60 };
    const lang = currentLang();
    for (const k of ['d', 'h', 'm', 's'] as const) {
      let txt = String(parts[k]).padStart(2, '0');
      if (lang === 'bn') txt = toBn(txt);
      const el = nums[k];
      if (el && last[k] !== txt) {
        el.textContent = txt;
        if (last[k] !== undefined && !reduceMotion) {
          el.classList.remove('tick');
          void el.offsetWidth; // restart animation
          el.classList.add('tick');
        }
        last[k] = txt;
      }
      rings[k]?.style.setProperty('--p', String(frac[k]));
    }
    if (diff === 0 && done) {
      done.hidden = false;
      wrap.classList.add('is-done');
    }
  };
  renderCountdown();
  setInterval(renderCountdown, 1000);
}

/* ---------------- calendar & share ---------------- */
function initActions() {
  document.getElementById('ics-btn')?.addEventListener('click', () => {
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'Rafid-Jarin-Wedding.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });

  const share = document.getElementById('share-btn');
  share?.addEventListener('click', async () => {
    const url = new URL(location.href);
    url.searchParams.set('lang', currentLang());
    const data = {
      title: 'Rafid & Jarin · Wedding Invitation',
      text:
        currentLang() === 'bn'
          ? 'রাফিদ ও জারিনের শুভ বিবাহে আপনাকে সাদর আমন্ত্রণ।'
          : 'You are cordially invited to the wedding of Rafid & Jarin.',
      url: url.toString(),
    };
    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }
      await navigator.clipboard.writeText(data.url);
      const label = share.querySelector<HTMLElement>('.share-label')!;
      const doneEl = share.querySelector<HTMLElement>('.share-done')!;
      label.hidden = true;
      doneEl.hidden = false;
      setTimeout(() => {
        label.hidden = false;
        doneEl.hidden = true;
      }, 2200);
    } catch {
      /* user cancelled */
    }
  });
}

/* ---------------- lazy map ---------------- */
function initMap() {
  const frame = document.querySelector<HTMLIFrameElement>('.venue-map iframe');
  if (!frame?.dataset.src) return;
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        frame.src = frame.dataset.src!;
        const show = () => frame.parentElement?.classList.add('is-loaded');
        frame.addEventListener('load', show, { once: true });
        setTimeout(show, 4000);
        io.disconnect();
      }
    },
    { rootMargin: '600px 0px' },
  );
  io.observe(frame);
}

/* ---------------- gentle 3D tilt on cards ---------------- */
function initTilt() {
  if (reduceMotion || !window.matchMedia('(pointer: fine)').matches) return;
  document.querySelectorAll<HTMLElement>('[data-tilt]').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--rx', `${(-y * 7).toFixed(2)}deg`);
      card.style.setProperty('--ry', `${(x * 7).toFixed(2)}deg`);
      card.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`);
      card.style.setProperty('--gy', `${((y + 0.5) * 100).toFixed(1)}%`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  });
}

export function initSite() {
  applyLang(currentLang());
  document.querySelectorAll<HTMLButtonElement>('[data-lang-set]').forEach((b) =>
    b.addEventListener('click', () => switchLang(b.dataset.langSet as Lang)),
  );
  initMusic();
  initCover();
  initReveals();
  initCountdown();
  initActions();
  initMap();
  initTilt();
}
