// Reviews sequence (index.html#reviews): three Google reviews played as a scroll-scrubbed film.
// The partial's markup already reads as stacked cards (reduced motion, or no GSAP); this adds
// .is-cinema, the timeline and the night sky.
import { gsap, ScrollTrigger, hasGsap, reducedMotion, lenis } from './site.js';

// Paste the business's Google reviews URL here. While it is empty the
// "Read all reviews on Google" link keeps its hidden attribute.
const GOOGLE_REVIEWS_URL = '';

// The film's script, in screens: 1 is one viewport height of scrolling.
// The section's height is the sum, so a longer quote earns more scroll.
const BEAT = {
  enter: 1, // the stage rises into view while the letterbox bars close
  title: 0.5, // the title holds, then racks out of focus
  word: 0.017, // focus pull per word
  minReveal: 0.3,
  credit: 0.22, // name and "Google review" come up like a film credit
  hold: 0.3, // time to read before the cut
  flare: 0.42, // the sparkle flare sweeps the frame to the next quote
  end: 0.55, // the last quote holds, then the bars open
};

const section = document.querySelector('[data-reviews]');
if (section) {
  const link = showGoogleLink(section);
  if (hasGsap && !reducedMotion) playFilm(section, link);
}

function showGoogleLink(section) {
  const link = section.querySelector('[data-google-reviews]');
  if (!link || !GOOGLE_REVIEWS_URL) return null;
  link.href = GOOGLE_REVIEWS_URL;
  link.hidden = false;
  return link;
}

function playFilm(section, link) {
  const $ = (selector) => section.querySelector(selector);
  const shots = [...section.querySelectorAll('[data-review]')].map((el) => ({
    el,
    words: splitWords(el.querySelector('blockquote p')),
    rule: el.querySelector('.review__rule'),
    credit: el.querySelectorAll('.review__name, .review__source'),
  }));
  const bars = section.querySelectorAll('[data-reviews-bar]');
  const title = $('[data-reviews-title]');
  const leak = $('[data-reviews-leak]');
  // One flare per cut, cloned before any tween writes inline transforms onto the original.
  const flare = $('[data-reviews-flare]');
  const flares = shots.slice(1).map((_, i) => (i ? flare.parentNode.insertBefore(flare.cloneNode(true), flare) : flare));
  section.classList.add('is-cinema');

  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  tl.fromTo(bars, { yPercent: (i) => (i ? 101 : -101) }, { yPercent: 0, duration: 0.5, ease: 'power2.out' }, 0.45)
    .fromTo(title, { opacity: 0, scale: 1.08, filter: 'blur(18px)' },
      { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.55, ease: 'power2.out' }, 0.4)
    .addLabel('title', BEAT.enter)
    .to(title, { opacity: 0, scale: 0.94, filter: 'blur(14px)', duration: 0.3, ease: 'power1.in' }, BEAT.enter + BEAT.title - 0.3);

  let t = BEAT.enter + BEAT.title;
  shots.forEach((shot, i) => {
    if (i) t = cut(tl, flares[i - 1], leak, shots[i - 1].el, t, i);
    t = reveal(tl, shot, t, i + 1);
  });

  tl.addLabel('end', t);
  if (link) tl.fromTo(link, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' }, t);
  t += BEAT.end;
  tl.to(bars, { yPercent: (i) => (i ? 101 : -101), duration: 0.35, ease: 'power2.in' }, t - 0.35)
    // One slow push-in across the whole film; the skyline is closer, so it grows more.
    .fromTo($('[data-reviews-camera]'), { scale: 1 }, { scale: 1.14, duration: t }, 0)
    .fromTo($('[data-reviews-skyline]'), { scale: 1, yPercent: 4 }, { scale: 1.12, yPercent: 0, duration: t }, 0)
    .fromTo($('[data-reviews-aurora]'), { xPercent: -3 }, { xPercent: 3, duration: t }, 0)
    .fromTo($('[data-reviews-progress]'), { scaleX: 0 }, { scaleX: 1, duration: t - BEAT.enter }, BEAT.enter);

  section.style.setProperty('--reviews-screens', t);
  const trigger = ScrollTrigger.create({ trigger: section, start: 'top bottom', end: 'bottom bottom', scrub: 0.4, animation: tl });

  // The link only shows at the very end, so a keyboard user who tabs to it is taken there.
  link?.addEventListener('focus', () => {
    if (scrollY >= trigger.end - 1) return;
    if (lenis) lenis.scrollTo(trigger.end, { immediate: true });
    else scrollTo(0, trigger.end);
  });

  const sky = nightSky($('[data-reviews-stars]'));
  new IntersectionObserver(([entry]) => {
    section.classList.toggle('is-live', entry.isIntersecting);
    sky.run(entry.isIntersecting);
  }).observe($('[data-reviews-stage]'));
}

// One shot: the words pull into focus one after another, then the credit comes up.
function reveal(tl, { el, words, rule, credit }, t, n) {
  const span = Math.max(BEAT.minReveal, words.length * BEAT.word);
  const step = span / (words.length + 5); // each word takes six steps, so about six are in motion at once
  tl.addLabel(`shot${n}`, t)
    .fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.05 }, t)
    .fromTo(el, { scale: 0.96 }, { scale: 1, duration: span + BEAT.credit + BEAT.hold }, t)
    .fromTo(words, { opacity: 0, yPercent: 40, filter: 'blur(12px)' },
      { opacity: 1, yPercent: 0, filter: 'blur(0px)', duration: step * 6, stagger: step, ease: 'power2.out' }, t);
  t += span;
  tl.addLabel(`credit${n}`, t)
    .fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: BEAT.credit * 0.7, ease: 'power2.out' }, t - 0.05)
    .fromTo(credit, { opacity: 0, x: -14, filter: 'blur(6px)' },
      { opacity: 1, x: 0, filter: 'blur(0px)', duration: BEAT.credit * 0.7, stagger: BEAT.credit * 0.3, ease: 'power2.out' }, t);
  return t + BEAT.credit + BEAT.hold;
}

// The cut: the old quote racks out of focus as the flare sweeps across and the light leak blooms.
// Returns when the next quote starts, a little before the flare has left the frame.
function cut(tl, flare, leak, outgoing, t, n) {
  const d = BEAT.flare;
  const sparkle = flare.querySelector('.reviews__flare-sparkle');
  tl.addLabel(`flare${n}`, t)
    .to(outgoing, { opacity: 0, scale: 1.04, filter: 'blur(16px)', duration: d * 0.5, ease: 'power1.in' }, t + d * 0.1)
    .fromTo(flare, { xPercent: -65, yPercent: 8 }, { xPercent: 65, yPercent: -8, duration: d, ease: 'power1.inOut' }, t)
    .fromTo(flare, { opacity: 0 }, { opacity: 1, duration: d * 0.35, ease: 'power1.out' }, t)
    .to(flare, { opacity: 0, duration: d * 0.35, ease: 'power1.in' }, t + d * 0.65)
    .fromTo(sparkle, { rotate: -60, scale: 0.25 }, { rotate: 90, scale: 1, duration: d * 0.5, ease: 'power2.out' }, t)
    .to(sparkle, { rotate: 180, scale: 0.3, duration: d * 0.5, ease: 'power2.in' }, t + d * 0.5)
    .to(leak, { opacity: 0.95, duration: d * 0.5, ease: 'power1.out' }, t)
    .to(leak, { opacity: 0.4, duration: d * 0.5, ease: 'power1.in' }, t + d * 0.5);
  return t + d * 0.85;
}

// Screen readers get the sentence once from the sr-only copy; the word spans are a visual copy.
function splitWords(p) {
  const text = p.textContent.trim().replace(/\s+/g, ' ');
  const read = Object.assign(document.createElement('span'), { className: 'sr-only', textContent: text });
  const visual = Object.assign(document.createElement('span'), { className: 'review__words' });
  visual.setAttribute('aria-hidden', 'true');
  text.split(' ').forEach((word, i) => {
    if (i) visual.append(' ');
    visual.append(Object.assign(document.createElement('span'), { className: 'w', textContent: word }));
  });
  p.replaceChildren(read, visual);
  return visual.querySelectorAll('.w');
}

// Twinkling stars (the brightest drawn as the logo's four-point glint) and slow motes in the light.
// Runs only while the stage is on screen.
function nightSky(canvas) {
  const ctx = canvas.getContext('2d');
  const glint = new Path2D('M10 0C12.2 7.8 12.2 7.8 20 10C12.2 12.2 12.2 12.2 10 20C7.8 12.2 7.8 12.2 0 10C7.8 7.8 7.8 7.8 10 0Z');
  const mote = document.createElement('canvas');
  mote.width = mote.height = 32;
  const moteCtx = mote.getContext('2d');
  const glow = moteCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, 'rgba(200, 245, 255, 1)');
  glow.addColorStop(1, 'rgba(200, 245, 255, 0)');
  moteCtx.fillStyle = glow;
  moteCtx.fillRect(0, 0, 32, 32);

  let dpr = 1;
  let width = 0;
  let height = 0;
  let stars = [];
  let motes = [];
  let on = false;
  let frame = 0;
  let last = 0;

  const draw = (now) => {
    const time = now / 1000;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#E9EDFF';
    for (const star of stars) {
      const twinkle = 0.6 + 0.4 * Math.sin(time * star.speed + star.phase);
      ctx.globalAlpha = star.alpha * twinkle;
      if (star.glint) {
        const k = (star.size * (0.75 + 0.25 * twinkle)) / 20;
        ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (star.x - 10 * k), dpr * (star.y - 10 * k));
        ctx.fill(glint);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      } else {
        ctx.fillRect(star.x, star.y, star.size, star.size);
      }
    }
    for (const m of motes) {
      m.y -= m.vy * dt;
      m.x += m.vx * dt;
      if (m.y < -20) Object.assign(m, { y: height + 20, x: Math.random() * width });
      ctx.globalAlpha = m.alpha;
      ctx.drawImage(mote, m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
    }
    ctx.globalAlpha = 1;
    if (on) frame = requestAnimationFrame(draw);
  };

  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(240, (width * height) / 6500));
    stars = Array.from({ length: count }, () => {
      const glinting = Math.random() < 0.06;
      return {
        x: Math.random() * width,
        y: Math.random() * Math.random() * height * 0.8, // denser high in the sky
        glint: glinting,
        size: glinting ? 7 + Math.random() * 7 : 0.6 + Math.random() * 1.1,
        alpha: 0.25 + Math.random() * 0.6,
        speed: 0.6 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
      };
    });
    motes = Array.from({ length: Math.round(count / 8) }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 3 + Math.random() * 7,
      vx: -4 + Math.random() * 8,
      vy: 5 + Math.random() * 12,
      alpha: 0.05 + Math.random() * 0.18,
    }));
    last = performance.now();
    if (!on) draw(last); // paint one still frame so a paused sky is never blank
  };
  new ResizeObserver(resize).observe(canvas);

  return {
    run(next) {
      if (next === on) return;
      on = next;
      cancelAnimationFrame(frame);
      if (on) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    },
  };
}
