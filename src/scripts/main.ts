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
  root.dispatchEvent(new Event('langchange'));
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
const MUSIC_VOLUME = 0.7;
let startMusic: () => void = () => {};

function initMusic() {
  const audio = document.getElementById('bgm') as HTMLAudioElement | null;
  const btn = document.getElementById('music-btn');
  if (!audio || !btn) return;

  let playing = false; // what the guest wants
  let hiddenPause = false; // paused only because the tab went to the background
  let fadeFrame = 0;
  let fadeGuard = 0;

  const setState = (on: boolean) => {
    playing = on;
    root.classList.toggle('music-on', on);
    btn.setAttribute('aria-pressed', String(on));
  };

  // Smooth fade: eased in time (no sudden start or stop), and interpolated in a
  // squared curve so the change in loudness sounds even rather than front-loaded.
  // Volume is read-only on iOS; there the fades are simply skipped.
  const fadeTo = (to: number, ms: number, done?: () => void) => {
    cancelAnimationFrame(fadeFrame);
    clearTimeout(fadeGuard);
    const from = Math.sqrt(audio.volume);
    const goal = Math.sqrt(to);
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      const e = k * k * (3 - 2 * k); // smoothstep
      const v = from + (goal - from) * e;
      // clamp: float rounding can land a hair outside [0, 1], which throws
      audio.volume = Math.min(1, Math.max(0, v * v));
      if (k < 1) fadeFrame = requestAnimationFrame(step);
      else finish();
    };
    // safeguard: if animation frames stall, still land on the target and finish
    const finish = () => {
      cancelAnimationFrame(fadeFrame);
      clearTimeout(fadeGuard);
      audio.volume = Math.min(1, Math.max(0, to));
      done?.();
    };
    fadeGuard = window.setTimeout(finish, ms + 250);
    fadeFrame = requestAnimationFrame(step);
  };

  const play = () => {
    setState(true);
    if (audio.paused) audio.volume = 0;
    audio
      .play()
      .then(() => fadeTo(MUSIC_VOLUME, 3000))
      .catch(() => setState(false)); // blocked or failed: just show it as off
  };

  const pause = () => {
    setState(false);
    fadeTo(0, 900, () => audio.pause());
  };

  btn.addEventListener('click', () => {
    if (playing) pause();
    else play();
    try {
      localStorage.setItem('rj-music', playing ? 'on' : 'off');
    } catch {}
  });

  document.addEventListener('visibilitychange', () => {
    // leaving the tab: pause at once (browsers freeze animation frames in background
    // tabs, so a fade can't run there); coming back: gentle fade back in
    if (document.hidden && playing && !audio.paused) {
      hiddenPause = true;
      cancelAnimationFrame(fadeFrame);
      clearTimeout(fadeGuard);
      audio.volume = 0;
      audio.pause();
    } else if (!document.hidden && hiddenPause) {
      hiddenPause = false;
      if (playing)
        audio
          .play()
          .then(() => fadeTo(MUSIC_VOLUME, 1800))
          .catch(() => setState(false));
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

  // only tick while the countdown is on screen and the tab is visible
  let timer = 0;
  let onScreen = false;
  const sync = () => {
    const run = onScreen && !document.hidden;
    if (run && !timer) {
      renderCountdown();
      timer = window.setInterval(renderCountdown, 1000);
    } else if (!run && timer) {
      clearInterval(timer);
      timer = 0;
    }
  };
  new IntersectionObserver((e) => {
    onScreen = e.some((x) => x.isIntersecting);
    sync();
  }).observe(wrap);
  document.addEventListener('visibilitychange', sync);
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

/* ---------------- family photo deck ---------------- */
function initDeck() {
  const deck = document.querySelector<HTMLElement>('[data-deck]');
  if (!deck) return;
  const prints = [...deck.querySelectorAll<HTMLElement>('[data-print]')];
  const counter = deck.querySelector<HTMLElement>('[data-deck-n]');
  const n = prints.length;
  let order = prints.map((_, i) => i); // order[0] is the print on top
  let busy = false;

  const layout = () => {
    order.forEach((idx, pos) => {
      const el = prints[idx];
      el.dataset.pos = String(pos);
      el.style.setProperty('--pos', String(pos));
      el.style.zIndex = String(n - pos);
      el.setAttribute('aria-hidden', String(pos !== 0));
    });
    if (counter) {
      const t = String(order[0] + 1);
      counter.textContent = currentLang() === 'bn' ? toBn(t) : t;
    }
  };

  const next = async (dir = 1) => {
    if (busy) return;
    busy = true;
    deck.classList.add('is-live');
    const top = prints[order[0]];
    top.style.setProperty('--dir', String(dir));
    top.classList.add('is-flying');
    await wait(380);
    order = [...order.slice(1), order[0]];
    top.classList.remove('is-flying');
    top.style.removeProperty('--dx');
    top.style.removeProperty('--dr');
    layout();
    await wait(250);
    busy = false;
  };

  const prev = async () => {
    if (busy) return;
    busy = true;
    deck.classList.add('is-live');
    const last = prints[order[n - 1]];
    // jump it off-screen (no transition), bring it to the top, then glide in
    last.style.transition = 'none';
    last.style.setProperty('--dir', '-1');
    last.classList.add('is-flying');
    order = [order[n - 1], ...order.slice(0, n - 1)];
    layout();
    void last.offsetWidth;
    last.style.transition = '';
    last.classList.remove('is-flying');
    await wait(450);
    busy = false;
  };

  // drag / swipe / tap on the top print
  let startX = 0;
  let dx = 0;
  let dragging: HTMLElement | null = null;
  deck.addEventListener('pointerdown', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-print]');
    if (!el || el.dataset.pos !== '0' || busy) return;
    dragging = el;
    startX = e.clientX;
    dx = 0;
    el.setPointerCapture(e.pointerId);
    el.classList.add('is-dragging');
  });
  deck.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    dx = e.clientX - startX;
    dragging.style.setProperty('--dx', `${dx}px`);
    dragging.style.setProperty('--dr', `${(dx * 0.04).toFixed(2)}deg`);
  });
  // a cancelled pointer (e.g. the browser took over to scroll the page) just snaps back
  const end = (e: PointerEvent) => {
    if (!dragging) return;
    const el = dragging;
    dragging = null;
    el.classList.remove('is-dragging');
    const reset = () => (el.style.removeProperty('--dx'), el.style.removeProperty('--dr'));
    if (e.type === 'pointercancel') reset();
    else if (Math.abs(dx) > 60) next(dx > 0 ? 1 : -1);
    else if (Math.abs(dx) < 6) next(1);
    else reset();
  };
  deck.addEventListener('pointerup', end);
  deck.addEventListener('pointercancel', end);

  deck.querySelector('[data-deck-next]')?.addEventListener('click', () => next(1));
  deck.querySelector('[data-deck-prev]')?.addEventListener('click', () => prev());
  deck.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') next(1);
    else if (e.key === 'ArrowLeft') prev();
    else return;
    e.preventDefault();
  });

  layout();
  root.addEventListener('langchange', layout);
}

/* ---------------- pause decorations off-screen ---------------- */
function initIdleSections() {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.target.classList.toggle('is-idle', !e.isIntersecting)),
    { rootMargin: '200px 0px' },
  );
  document.querySelectorAll('.hero, .section, .evening').forEach((el) => io.observe(el));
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
  initDeck();
  initIdleSections();
}
