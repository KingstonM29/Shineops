// Shared behaviour for every page: header, mobile menu, smooth scroll and scroll reveals.
// Page modules import what they need from here, e.g. `import { reducedMotion } from './site.js'`.

export const CONTACT = {
  phone: '(780) 964-5427',
  tel: '+17809645427',
  email: 'shineopswindows@gmail.com',
};

const root = document.documentElement;
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = motionQuery.matches;
export const gsap = window.gsap;
export const ScrollTrigger = window.ScrollTrigger;
export const hasGsap = Boolean(gsap && ScrollTrigger);

root.classList.toggle('reduced-motion', reducedMotion);
root.classList.add('motion-ready');
if (hasGsap) gsap.registerPlugin(ScrollTrigger);

export const lenis = hasGsap && !reducedMotion && window.Lenis ? new window.Lenis({ lerp: 0.11 }) : null;
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

initHeader();
initMenu();
initReveals();
initCounters();
initParallax();
document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
linkPoweredBy();
if (hasGsap) document.fonts?.ready.then(() => ScrollTrigger.refresh());

function initHeader() {
  const header = document.querySelector('[data-header]');
  if (!header) return;
  const update = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
  addEventListener('scroll', update, { passive: true });
  update();
}

function initMenu() {
  const toggle = document.querySelector('[data-menu-toggle]');
  const menu = toggle && document.getElementById(toggle.getAttribute('aria-controls'));
  if (!menu) return;
  const label = toggle.querySelector('[data-menu-label]');
  const outside = [...document.querySelectorAll('main, footer, .skip-link, .site-nav, .header-cta, .brand')];
  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
  const trapped = () => [toggle, ...menu.querySelectorAll('a[href], button:not([disabled])')];

  const setOpen = (open, { restoreFocus = true } = {}) => {
    toggle.setAttribute('aria-expanded', String(open));
    label.textContent = open ? 'Close menu' : 'Open menu';
    menu.hidden = !open;
    root.classList.toggle('menu-open', open);
    outside.forEach((el) => { el.inert = open; });
    if (open) {
      lenis?.stop();
      if (hasGsap && !reducedMotion) {
        gsap.fromTo(menu.querySelectorAll('li, .btn, .menu-contact'),
          { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.04, ease: 'expo.out' });
      }
      menu.querySelector('a[href]')?.focus();
    } else {
      lenis?.start();
      if (restoreFocus) toggle.focus();
    }
  };

  toggle.addEventListener('click', () => setOpen(!isOpen()));
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a[href]')) setOpen(false, { restoreFocus: false });
  });
  document.addEventListener('keydown', (event) => {
    if (!isOpen()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key !== 'Tab') return;
    const items = trapped();
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  matchMedia('(min-width: 1101px)').addEventListener('change', (event) => {
    if (event.matches && isOpen()) setOpen(false, { restoreFocus: false });
  });
}

// Headings marked data-split reveal line by line. Lines are the heading's <br> breaks.
export function splitLines(el) {
  const lines = el.innerHTML.split(/<br\s*\/?>/i).map((line) => line.trim()).filter(Boolean);
  el.innerHTML = lines.map((line) => `<span class="ln"><span class="ln-in">${line}</span></span>`).join(' ');
  return el.querySelectorAll('.ln-in');
}

function initReveals() {
  const splits = document.querySelectorAll('[data-split]');
  splits.forEach(splitLines);
  if (!hasGsap) return;

  const once = (trigger) => ({ trigger, start: 'top 86%', once: true });
  splits.forEach((el) => {
    const lines = el.querySelectorAll('.ln-in');
    gsap.from(lines, reducedMotion
      ? { opacity: 0, duration: 0.6, scrollTrigger: once(el) }
      : { yPercent: 110, rotate: 1.5, duration: 1.1, ease: 'expo.out', stagger: 0.09, scrollTrigger: once(el) });
  });
  document.querySelectorAll('[data-reveal]').forEach((el) => {
    gsap.from(el, {
      opacity: 0,
      y: reducedMotion ? 0 : 36,
      duration: reducedMotion ? 0.6 : 1,
      delay: Number(el.dataset.revealDelay || 0),
      ease: 'expo.out',
      scrollTrigger: once(el),
    });
  });
  document.querySelectorAll('[data-stagger]').forEach((group) => {
    gsap.from(group.children, {
      opacity: 0,
      y: reducedMotion ? 0 : 40,
      duration: reducedMotion ? 0.6 : 1,
      ease: 'expo.out',
      stagger: reducedMotion ? 0 : 0.08,
      scrollTrigger: once(group),
    });
  });
}

// <span data-count-to="100">100</span> counts up when scrolled into view.
// The final value is in the HTML, so it reads right without JavaScript.
function initCounters() {
  if (!hasGsap || reducedMotion) return;
  document.querySelectorAll('[data-count-to]').forEach((el) => {
    const to = Number(el.dataset.countTo);
    const from = Number(el.dataset.countFrom || 0);
    const state = { value: from };
    el.textContent = from;
    gsap.to(state, {
      value: to,
      duration: 1.8,
      ease: 'power3.out',
      onUpdate: () => { el.textContent = Math.round(state.value); },
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    });
  });
}

// data-parallax="0.2" drifts an element against the scroll for depth.
function initParallax() {
  if (!hasGsap || reducedMotion) return;
  document.querySelectorAll('[data-parallax]').forEach((el) => {
    const speed = Number(el.dataset.parallax) || 0.15;
    gsap.fromTo(el, { yPercent: speed * 50 }, {
      yPercent: -speed * 50,
      ease: 'none',
      scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });
}

// The footer credit is plain text until its URL is set in tools/partials/footer.html.
function linkPoweredBy() {
  const credit = document.querySelector('[data-powered-by]');
  const href = credit?.dataset.href;
  if (!href) return;
  const link = document.createElement('a');
  link.href = href;
  link.rel = 'noopener';
  link.textContent = credit.textContent;
  credit.replaceChildren(link);
}
