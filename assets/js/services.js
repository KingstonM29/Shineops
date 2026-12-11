// services.html: service cards reveal like a sheet of rinse water passing across a pane, plus the FAQ accordion.
import { gsap, ScrollTrigger, hasGsap, reducedMotion } from './site.js';

// Must match the 115deg gradients in services.css.
const ANGLE = (115 * Math.PI) / 180;
const DIR_X = Math.sin(ANGLE);
const DIR_Y = -Math.cos(ANGLE);
// --p runs from just before the card (the glow ahead of the edge stays off it) to where the solid fill has crossed it.
const RINSE_START = -4;
const RINSE_END = 130;

initFaq();
initRinse();

function initRinse() {
  const panes = [...document.querySelectorAll('[data-rinse]')];
  if (!hasGsap || !panes.length) return;
  if (reducedMotion) {
    gsap.set(panes, { opacity: 0 });
    ScrollTrigger.batch(panes, {
      start: 'top 90%',
      once: true,
      onEnter: (batch) => gsap.to(batch, { opacity: 1, duration: 0.6 }),
    });
    return;
  }
  panes.forEach((pane) => pane.classList.add('is-wet'));
  ScrollTrigger.batch(panes, {
    start: 'top 85%',
    once: true,
    onEnter: (batch) => batch.forEach((pane, i) => rinse(pane, i * 0.18)),
  });
}

function rinse(pane, delay) {
  const glint = pane.querySelector('.svc__glint');
  const star = pane.querySelector('.svc__star');
  const w = pane.offsetWidth;
  const h = pane.offsetHeight;
  // CSS gradient line length for this box and angle.
  const length = Math.abs(w * DIR_X) + Math.abs(h * DIR_Y);
  // The glint rides the edge where it crosses a line 30% down the card.
  const glintY = h * 0.3;
  const state = { p: RINSE_START };

  gsap.timeline({ delay, onComplete: () => pane.classList.remove('is-wet') })
    .to(state, {
      p: RINSE_END,
      duration: 1.6,
      ease: 'power2.inOut',
      onUpdate() {
        pane.style.setProperty('--p', state.p.toFixed(2));
        const along = (state.p / 100 - 0.5) * length;
        const x = w / 2 + (along - (glintY - h / 2) * DIR_Y) / DIR_X;
        glint.style.translate = `${x.toFixed(1)}px ${glintY.toFixed(1)}px`;
      },
    }, 0)
    .fromTo(star, { scale: 0, rotate: -90 }, { scale: 1, rotate: 0, duration: 0.55, ease: 'back.out(3)' }, 0.2)
    .to(star, { scale: 0, rotate: 45, duration: 0.45, ease: 'power2.in' }, 1.05);
}

// FAQ: each header is a <button aria-expanded aria-controls> for a role="region" panel.
// The HTML ships every answer open, so it reads fine without JavaScript; this closes them on load.
function initFaq() {
  document.querySelectorAll('[data-faq] button[aria-controls]').forEach((button) => {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    button.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    button.addEventListener('click', () => {
      setOpen(button, panel, button.getAttribute('aria-expanded') !== 'true', !reducedMotion);
    });
  });
}

function setOpen(button, panel, open, animate) {
  const from = panel.hidden ? 0 : panel.getBoundingClientRect().height;
  panel.getAnimations().forEach((animation) => animation.cancel());
  button.setAttribute('aria-expanded', String(open));
  panel.hidden = false;
  if (!animate) {
    panel.hidden = !open;
    refreshTriggers();
    return;
  }
  const to = open ? panel.scrollHeight : 0;
  const animation = panel.animate(
    { height: [`${from}px`, `${to}px`], opacity: open ? [0.4, 1] : [1, 0.4] },
    { duration: 450, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' },
  );
  animation.onfinish = () => {
    panel.hidden = !open;
    animation.cancel();
    refreshTriggers();
  };
}

// Opening an answer pushes later sections down; keep scroll triggers below it in place.
function refreshTriggers() {
  if (hasGsap) ScrollTrigger.refresh();
}
