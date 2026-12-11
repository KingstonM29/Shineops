// pricing.html: the instant quote calculator. The maths lives in pricing.js.
import { gsap, hasGsap, reducedMotion } from './site.js';
import { PRICING, SIDE_LABELS, breakdown, formatMoney, parseQuoteParams, quote, quoteParams } from './pricing.js';

const ANNOUNCE_DELAY = 600;
const animate = hasGsap && !reducedMotion;

const calc = document.querySelector('[data-calc]');
const range = calc.querySelector('[data-windows]');
const countOut = calc.querySelector('[data-windows-out]');
const priceEl = calc.querySelector('[data-price]');
const liveEl = calc.querySelector('[data-price-live]');
const breakdownEl = calc.querySelector('[data-breakdown]');
const minimumEl = calc.querySelector('[data-minimum]');
const bookLinks = document.querySelectorAll('[data-book]');
const digits = new Intl.NumberFormat('en-CA', { maximumFractionDigits: 0 });
const { min, max, step, initial } = PRICING.windows;

// Every price printed in the page copy comes from PRICING, so the owner changes rates in one place.
const rates = { outside: quote(1, 'outside').rate, inside: quote(1, 'inside').rate, both: quote(1, 'both').rate, minimum: PRICING.minimum };
document.querySelectorAll('[data-rate]').forEach((el) => { el.textContent = formatMoney(rates[el.dataset.rate]); });
Object.assign(range, { min, max, step });

const shown = { value: 0 };
const glint = animate ? buildGlint(calc.querySelector('[data-glint]')) : null;
let announceTimer = 0;
let current = parseQuoteParams(location.search) ?? { windows: initial, sides: 'outside' };

range.value = current.windows;
calc.querySelector(`input[name="sides"][value="${current.sides}"]`).checked = true;
render({ instant: true });

range.addEventListener('input', () => update({ windows: Number(range.value) }));
calc.addEventListener('change', (event) => {
  if (event.target.name === 'sides') update({ sides: event.target.value });
});

function update(change) {
  current = { ...current, ...change };
  render({ instant: false });
}

function render({ instant }) {
  const q = quote(current.windows, current.sides);
  countOut.textContent = q.windows;
  range.setAttribute('aria-valuetext', `${q.windows} windows`);
  range.style.setProperty('--fill', `${((q.windows - min) / (max - min)) * 100}%`);
  breakdownEl.textContent = breakdown(q);
  minimumEl.hidden = !q.minimumApplied;
  minimumEl.textContent = q.minimumApplied
    ? `That's ${formatMoney(q.subtotal)} of glass. Our minimum visit is ${formatMoney(PRICING.minimum)}.`
    : '';
  const href = `contact.html?${quoteParams(q)}`;
  bookLinks.forEach((link) => { link.href = href; });
  showPrice(q.total, instant);
  announce(q, instant);
}

function showPrice(total, instant) {
  const paint = () => { priceEl.textContent = digits.format(Math.round(shown.value)); };
  if (instant || !animate) {
    shown.value = total;
    paint();
    return;
  }
  gsap.to(shown, { value: total, duration: 0.7, ease: 'power3.out', overwrite: true, onUpdate: paint });
  if (!glint.isActive()) glint.restart();
}

// The digits are aria-hidden; screen readers hear the total once the slider settles.
function announce(q, instant) {
  const text = `${formatMoney(q.total)} for ${q.windows} windows, ${SIDE_LABELS[q.sides].toLowerCase()}.`
    + (q.minimumApplied ? ' Minimum visit price.' : '');
  clearTimeout(announceTimer);
  if (instant) liveEl.textContent = text;
  else announceTimer = setTimeout(() => { liveEl.textContent = text; }, ANNOUNCE_DELAY);
}

function buildGlint(sweep) {
  const flare = sweep.querySelector('.readout__flare');
  return gsap.timeline({ paused: true })
    .fromTo(sweep, { x: 0, xPercent: -100 }, { x: 0, xPercent: 115, duration: 1.1, ease: 'power2.inOut' }, 0)
    .fromTo(flare, { scale: 0, rotate: -90 }, { scale: 1, rotate: 0, duration: 0.4, ease: 'back.out(2.2)' }, 0.32)
    .to(flare, { scale: 0, rotate: 45, duration: 0.35, ease: 'power2.in' }, 0.75);
}

// "How to count": the panes light up one by one and the tally counts along. The last pane
// stays lit, like the one green window in the logo; that lit end state is in the HTML.
const facade = document.querySelector('[data-facade]');
if (facade && animate) {
  const panes = [...facade.querySelectorAll('li')];
  const tally = document.querySelector('[data-facade-total]');
  const last = panes.at(-1);
  last.classList.remove('is-lit');
  tally.textContent = '0';
  const tl = gsap.timeline({ scrollTrigger: { trigger: facade, start: 'top 75%', once: true } });
  panes.forEach((pane, i) => {
    const at = i * 0.22;
    tl.call(() => { pane.classList.add('is-lit'); tally.textContent = i + 1; }, null, at);
    if (pane !== last) tl.call(() => pane.classList.remove('is-lit'), null, at + 0.45);
  });
}
