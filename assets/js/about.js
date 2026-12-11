// about.html: the service-area map. The HTML list is the source of truth; this draws a pin per
// list item from its data-x / data-y (km east / north of downtown) and links the two on hover and focus.
import { gsap, hasGsap, reducedMotion } from './site.js';

const UNITS_PER_KM = 10; // matches the map's viewBox in about.html
const SVG_NS = 'http://www.w3.org/2000/svg';
const SPARKLE = 'M10 0C12.2 7.8 12.2 7.8 20 10C12.2 12.2 12.2 12.2 10 20C7.8 12.2 7.8 12.2 0 10C7.8 7.8 7.8 7.8 10 0Z';
// Label offset and anchor for each data-label side.
const LABEL = {
  n: { x: 0, y: -26, anchor: 'middle' },
  s: { x: 0, y: 44, anchor: 'middle' },
  e: { x: 22, y: 8, anchor: 'start' },
  w: { x: -22, y: 8, anchor: 'end' },
};

const area = document.querySelector('[data-area]');
if (area) initAreaMap(area);

function initAreaMap(area) {
  const map = area.querySelector('[data-area-map]');
  const svg = map.querySelector('svg');
  const reach = svg.querySelector('[data-reach]');
  const items = [...area.querySelectorAll('[data-area-list] [data-x]')];

  const places = items.map((item, index) => {
    const x = Number(item.dataset.x) * UNITS_PER_KM;
    const y = -Number(item.dataset.y) * UNITS_PER_KM; // north is up
    const pin = drawPin(item, x, y, index);
    svg.querySelector('[data-pins]').append(pin);
    return { item, pin, body: pin.firstChild, x, y, distance: Math.hypot(x, y) };
  });

  let active = null;
  const setActive = (place) => {
    if (place === active) return;
    active?.item.classList.remove('is-active');
    active?.pin.classList.remove('is-active');
    active = place;
    area.classList.toggle('has-active', Boolean(place));
    if (!place) return;
    place.item.classList.add('is-active');
    place.pin.classList.add('is-active');
    reach.setAttribute('x2', place.x);
    reach.setAttribute('y2', place.y);
  };
  // Leaving with the pointer falls back to whichever list item still has keyboard focus.
  const release = () => setActive(places.find((place) => place.item === document.activeElement) ?? null);

  places.forEach((place) => {
    for (const el of [place.item, place.pin]) {
      el.addEventListener('pointerenter', () => setActive(place));
      el.addEventListener('pointerleave', release);
    }
    place.item.addEventListener('focus', () => setActive(place));
    place.item.addEventListener('blur', () => setActive(null));
  });

  // Pulses and river flow run only while the map is on screen.
  new IntersectionObserver(([entry]) => map.classList.toggle('is-live', entry.isIntersecting)).observe(map);

  if (hasGsap && !reducedMotion) animateIn(svg, places, area.querySelector('[data-area-list]'));
}

function drawPin(item, x, y, index) {
  const home = item.hasAttribute('data-home');
  const side = LABEL[item.dataset.label] ?? LABEL.e;
  const pin = svgEl('g', { class: home ? 'pin pin--home' : 'pin', transform: `translate(${x} ${y})`, style: `--i: ${index}` });
  const body = svgEl('g', { class: 'pin__body' });
  body.append(svgEl('circle', { class: 'pin__pulse', r: home ? 16 : 10 }));
  if (home) {
    const dot = svgEl('g', { class: 'pin__dot' });
    dot.append(svgEl('path', { d: SPARKLE, transform: 'translate(-22 -22) scale(2.2)' }));
    body.append(dot);
  } else {
    body.append(svgEl('circle', { class: 'pin__dot', r: 10 }));
  }
  const label = svgEl('text', { class: 'pin__label', x: side.x + (home ? -8 : 0), y: side.y, 'text-anchor': side.anchor });
  label.textContent = item.querySelector('.area__name').textContent;
  pin.append(body, label);
  return pin;
}

function svgEl(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  return el;
}

// The river draws in, then a ripple spreads from downtown and each pin lights as the ripple reaches it.
// The list staggers in on its own trigger, nearest town first, because it sits below the map on phones.
function animateIn(svg, places, list) {
  const river = svg.querySelector('[data-river]');
  const flow = svg.querySelector('[data-river-flow]');
  const ripple = svg.querySelector('[data-ripple]');
  const rings = svg.querySelectorAll('.area__ring, .area__ring-label');
  const riverLength = river.getTotalLength();
  const rippleSpeed = 280; // SVG units per second
  const rippleStart = 0.5;

  gsap.set(river, { strokeDasharray: riverLength, strokeDashoffset: riverLength });
  gsap.set([flow, ...rings], { opacity: 0 });
  gsap.set(places.map((place) => place.body), { scale: 0, transformOrigin: '50% 50%' });
  gsap.set(places.map((place) => place.pin.querySelector('.pin__label')), { opacity: 0 });

  const tl = gsap.timeline({ scrollTrigger: { trigger: svg, start: 'top 75%', once: true } });
  tl.to(river, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut' }, 0)
    .to(flow, { opacity: 0.85, duration: 0.6 }, 1.4)
    .to(rings, { opacity: 1, duration: 0.6, stagger: 0.08 }, 0.1)
    .fromTo(ripple, { attr: { r: 0 }, opacity: 0.9 }, { attr: { r: 440 }, opacity: 0, duration: 440 / rippleSpeed, ease: 'none' }, rippleStart);
  places.forEach((place) => {
    const at = rippleStart + place.distance / rippleSpeed;
    tl.to(place.body, { scale: 1, duration: 0.6, ease: 'back.out(2.5)' }, at)
      .to(place.pin.querySelector('.pin__label'), { opacity: 1, duration: 0.4 }, at + 0.1);
  });
  tl.add(() => gsap.set(river, { clearProps: 'strokeDasharray,strokeDashoffset' }));

  gsap.from(list.children, {
    opacity: 0,
    x: 28,
    duration: 0.9,
    ease: 'expo.out',
    stagger: 0.08,
    scrollTrigger: { trigger: list, start: 'top 85%', once: true },
  });
}
