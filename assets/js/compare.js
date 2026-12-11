// Before/after slider: the same glass renderer as the hero, dirty on the left of the split.
import { reducedMotion, gsap, hasGsap } from './site.js';
import { dprCap, layer, paintSky, paintGrime } from './glass.js';

export function initCompare(root) {
  const canvas = root.querySelector('canvas');
  const input = root.querySelector('input[type="range"]');
  const ctx = canvas.getContext('2d');
  let sky;
  let grime;
  let w = 0;
  let h = 0;
  let dpr = 1;

  function build() {
    const rect = canvas.getBoundingClientRect();
    if (Math.round(rect.width) === w && Math.round(rect.height) === h) return;
    w = Math.round(rect.width);
    h = Math.round(rect.height);
    dpr = dprCap();
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    sky = layer(w, h, dpr);
    paintSky(sky.ctx, w, h, 23);
    grime = layer(w, h, dpr);
    paintGrime(grime.ctx, w, h, sky, 9);
    draw();
  }

  function draw() {
    const split = (Number(input.value) / 100) * w;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(sky.canvas, 0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, split, h);
    ctx.clip();
    ctx.drawImage(grime.canvas, 0, 0, w, h);
    ctx.restore();
  }

  function update() {
    const value = Number(input.value);
    root.style.setProperty('--split', `${value}%`);
    input.setAttribute('aria-valuetext', `${value}% dirty, ${100 - value}% clean`);
    if (sky) draw();
  }

  input.addEventListener('input', update);
  new ResizeObserver(build).observe(canvas);
  update();

  if (hasGsap && !reducedMotion) {
    // A one-time nudge so people see it moves.
    const state = { value: Number(input.value) };
    gsap.timeline({ scrollTrigger: { trigger: root, start: 'top 70%', once: true } })
      .to(state, { value: 18, duration: 1, ease: 'power3.inOut', onUpdate: () => { input.value = state.value; update(); } })
      .to(state, { value: 74, duration: 1.2, ease: 'power3.inOut', onUpdate: () => { input.value = state.value; update(); } })
      .to(state, { value: 50, duration: 0.8, ease: 'power3.out', onUpdate: () => { input.value = state.value; update(); } });
  }
}
