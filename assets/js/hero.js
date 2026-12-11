// The home hero: a dirty pane that a water-fed brush scrubs and rinses clean,
// then hands to the visitor to finish.
import { reducedMotion } from './site.js';
import { dprCap, layer, paintSky, paintGrime, drawBrush, drawSparkle, strokePath, mulberry32 } from './glass.js';

// The pane moves through these states and only these.
const MACHINE = {
  dirty: { START: 'autoWipe', GRAB: 'handoff', SKIP: 'clean' },
  autoWipe: { DONE: 'handoff', GRAB: 'handoff' },
  handoff: { COVERED: 'clean', FINISH: 'clean' },
  clean: {},
};

// Scripted brush work in normalised pane coordinates (0..1).
// scrub loosens grime, rinse sheets pure water down from the top, travel lifts the brush off the glass.
// The auto wipe stops at AUTO_REACH of the width and leaves the rest for the visitor.
const AUTO_REACH = 0.7;
const AUTO_STROKES = [
  {
    kind: 'scrub',
    duration: 3800,
    reach: AUTO_REACH,
    points: [[0.03, 0.24], [0.07, 0.88], [0.15, 0.26], [0.2, 0.88], [0.28, 0.26], [0.33, 0.88], [0.41, 0.26], [0.46, 0.88], [0.54, 0.26], [0.58, 0.88], [0.62, 0.4]],
  },
  { kind: 'travel', duration: 700, points: [[0.62, 0.4], [0.3, 0.2], [-0.08, 0.16]] },
  { kind: 'rinse', duration: 1700, reach: AUTO_REACH, points: [[-0.08, 0.16], [0.62, 0.16]] },
  { kind: 'travel', duration: 900, points: [[0.62, 0.16], [0.76, 0.36], [0.85, 0.5]] },
];
const FINISH_STROKES = [
  { kind: 'travel', duration: 650, points: [[0.85, 0.5], [0.5, 0.3], [-0.08, 0.16]] },
  { kind: 'rinse', duration: 1500, points: [[-0.08, 0.16], [1.08, 0.16]] },
  { kind: 'travel', duration: 900, points: [[1.08, 0.16], [0.9, 0.7], [0.8, 1.5]] },
];
const REST = { x: 0.85, y: 0.5 };
const COVERED_AT = 0.95;
const COUNTED = { top: 0.12, left: 0.02, right: 0.98 }; // the header covers the top of the pane
const LABELS = { scrub: '01 Scrub the glass', rinse: '02 Rinse with pure water' };

const coarsePointer = matchMedia('(pointer: coarse)');
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export function initHero(root) {
  const canvas = root.querySelector('[data-hero-canvas]');
  const hint = root.querySelector('[data-hero-hint]');
  const hintText = root.querySelector('[data-hero-hint-text]');
  const finishButton = root.querySelector('[data-hero-finish]');
  const ctx = canvas.getContext('2d');

  let state = 'dirty';
  let w = 0;
  let h = 0;
  let dpr = 1;
  let sky;
  let grime;
  let wet;
  let cover;
  let sheet;
  let player = null;
  let brush = null; // { x, y, angle, lift, spray, rinse }
  let pointer = { x: 0, y: 0, active: false, down: false, id: null };
  let drips = [];
  let gleam = null;
  let visible = true;
  let running = false;
  let last = performance.now();
  let frameCount = 0;
  const rand = mulberry32(42);

  // Where the gleam's sparkle lands: top right on wide screens, clear of the headline on narrow ones.
  const sparkleAt = () => (w < 720 ? { x: w * 0.86, y: h * 0.6 } : { x: w * 0.9, y: h * 0.22 });
  const brushWidth = () => Math.max(110, Math.min(w * 0.42, h * 0.26, 300));
  // Where the brush waits during the handoff: over the dirty side, fully in view.
  const rest = (bob = 0) => ({ x: Math.min(REST.x * w, w - brushWidth() / 2 - 12), y: REST.y * h + bob });
  const anchorFor = (x) => ({ x: w * 0.5 + (x - w * 0.5) * 0.3, y: h * 1.6 });

  // ---------- State machine ----------
  const enter = {
    autoWipe() {
      player = playStrokes(AUTO_STROKES, () => send('DONE'));
    },
    handoff() {
      player = null;
      if (!brush) brush = { ...rest(), angle: 0, lift: 0.3, spray: 0.4, rinse: false };
      pointer.x = brush.x;
      pointer.y = brush.y;
      setHint(coarsePointer.matches ? 'Your turn. Swipe to finish.' : 'Your turn. Drag to finish the job.', true);
    },
    clean() {
      setHint("Spot-free. That's the job.", false);
      if (reducedMotion) {
        grime.ctx.clearRect(0, 0, w, h);
        wet.ctx.clearRect(0, 0, w, h);
        brush = null;
        render(performance.now());
        return;
      }
      pointer.down = false;
      player = playStrokes(FINISH_STROKES, () => {
        brush = null;
      });
    },
  };

  function send(event) {
    const next = MACHINE[state][event];
    if (!next) return;
    state = next;
    root.dataset.state = state;
    enter[state]?.();
    kick();
  }

  function setHint(text, canFinish) {
    hintText.textContent = text;
    finishButton.hidden = !canFinish;
    hint.dataset.mode = canFinish ? 'handoff' : state === 'clean' ? 'clean' : 'status';
  }

  // ---------- Layers ----------
  function build() {
    const rect = root.getBoundingClientRect();
    const nw = Math.round(rect.width);
    const nh = Math.round(rect.height);
    if (nw === w && Math.abs(nh - h) < 120) return;
    const old = grime && { grime, wet, cover, w, h };
    w = nw;
    h = nh;
    dpr = dprCap();
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    sky = layer(w, h, dpr);
    paintSky(sky.ctx, w, h);
    grime = layer(w, h, dpr);
    wet = layer(w, h, dpr);
    const cols = 96;
    const rows = Math.max(1, Math.round((cols * h) / w));
    cover = layer(cols, rows, 1, { willReadFrequently: true });
    cover.ctx.setTransform(cols / w, 0, 0, rows / h, 0, 0);
    if (old) {
      // Keep progress through a resize by stretching what was there.
      for (const key of ['grime', 'wet']) {
        const target = key === 'grime' ? grime : wet;
        target.ctx.drawImage(old[key].canvas, 0, 0, w, h);
      }
      cover.ctx.drawImage(old.cover.canvas, 0, 0, w, h);
    } else if (state !== 'clean' && !reducedMotion) {
      paintGrime(grime.ctx, w, h, sky);
    }
    sheet = createSheet(w, h);
    render(performance.now());
  }

  // ---------- Stroke player ----------
  // A scrub with a reach keeps the whole brush head left of it: narrow screens squeeze the zigzag.
  function fitReach(stroke) {
    if (stroke.kind !== 'scrub' || !stroke.reach) return stroke.points;
    const right = Math.max(...stroke.points.map(([x]) => x));
    const k = Math.min(1, (stroke.reach - brushWidth() / 2 / w) / right);
    return stroke.points.map(([x, y]) => [x * k, y]);
  }

  function playStrokes(strokes, onDone) {
    // Travel always starts where the brush is, so a squeezed scrub never makes it jump.
    let last = brush ? [brush.x / w, brush.y / h] : null;
    const queue = strokes.map((s) => {
      let points = fitReach(s);
      if (s.kind === 'travel' && last) points = [last, ...points.slice(1)];
      last = points.at(-1);
      return { ...s, at: strokePath(points.map(([x, y]) => [x * w, y * h])) };
    });
    let index = 0;
    let started = performance.now();
    let prev = null;
    if (!brush) {
      const p = queue[0].at(0);
      brush = { x: p.x, y: p.y, angle: 0, lift: 0, spray: 1, rinse: false };
    }
    return {
      step(now) {
        const stroke = queue[index];
        if (!stroke) return;
        const t = Math.min(1, (now - started) / stroke.duration);
        const p = stroke.at(stroke.kind === 'travel' ? ease(t) : ease(t) * 0.15 + t * 0.85);
        const lift = stroke.kind === 'scrub' ? 0 : 1;
        moveBrush(p.x, p.y, p.dx, now, lift, stroke.kind);
        if (stroke.kind === 'scrub' && prev) scrub(prev, p);
        if (stroke.kind === 'rinse') sheet.wet(p.x - brushWidth() / 2, Math.min(p.x + brushWidth() / 2, (stroke.reach ?? 1.2) * w), now);
        if (LABELS[stroke.kind] && state === 'autoWipe') setHint(LABELS[stroke.kind], false);
        prev = p;
        if (t >= 1) {
          index += 1;
          started = now;
          prev = null;
          if (index >= queue.length) {
            player = null;
            onDone();
          }
        }
      },
    };
  }

  function moveBrush(x, y, dx, now, lift, kind) {
    const tilt = Math.max(-0.22, Math.min(0.22, (dx || 0) * 0.04));
    brush.x = x;
    brush.y = y;
    brush.angle += (tilt - brush.angle) * 0.15;
    brush.lift += (lift - brush.lift) * 0.2;
    brush.rinse = kind === 'rinse';
    brush.spray = kind === 'travel' ? Math.max(0.15, brush.spray - 0.05) : Math.min(1, brush.spray + 0.1);
  }

  // ---------- Effects on the glass ----------
  function footprint(c, x, y, angle, bw, bh) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.beginPath();
    c.roundRect(-bw / 2, -bh / 2, bw, bh, bh * 0.35);
    c.restore();
  }

  function scrub(from, to) {
    const bw = brushWidth();
    const bh = bw * 0.3;
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.max(1, Math.ceil(dist / (bh * 0.3)));
    for (let i = 1; i <= steps; i++) {
      const x = from.x + ((to.x - from.x) * i) / steps;
      const y = from.y + ((to.y - from.y) * i) / steps;
      const angle = brush.angle;
      // Loosen the grime.
      grime.ctx.globalCompositeOperation = 'destination-out';
      grime.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      footprint(grime.ctx, x, y, angle, bw, bh);
      grime.ctx.fill();
      grime.ctx.globalCompositeOperation = 'source-over';
      // Leave a wet, murky film with bristle marks running the way the brush moved.
      wet.ctx.fillStyle = 'rgba(150, 140, 118, 0.045)';
      footprint(wet.ctx, x, y, angle, bw, bh);
      wet.ctx.fill();
      wet.ctx.lineWidth = 1;
      for (let k = 0; k < 5; k++) {
        const ox = (rand() - 0.5) * bw * 0.9;
        wet.ctx.strokeStyle = rand() < 0.5 ? 'rgba(235, 228, 210, 0.08)' : 'rgba(90, 80, 64, 0.08)';
        wet.ctx.beginPath();
        wet.ctx.moveTo(x + ox, y - bh * 0.5);
        wet.ctx.lineTo(x + ox + (to.x - from.x) * 0.3, y + bh * 0.5);
        wet.ctx.stroke();
      }
      cover.ctx.fillStyle = '#000';
      footprint(cover.ctx, x, y, angle, bw, bh);
      cover.ctx.fill();
      if (rand() < 0.05 && drips.length < 26) {
        drips.push({ x: x + (rand() - 0.5) * bw * 0.8, y: y + bh * 0.6, vy: 30 + rand() * 60, r: 1.8 + rand() * 1.6, phase: rand() * 10 });
      }
    }
  }

  function stepDrips(dt, now) {
    wet.ctx.lineCap = 'round';
    drips = drips.filter((d) => {
      const prevY = d.y;
      const slip = 0.35 + 0.65 * Math.max(0, Math.sin(now * 0.004 + d.phase));
      d.y += d.vy * slip * dt;
      d.x += Math.sin(now * 0.002 + d.phase) * 0.15;
      wet.ctx.strokeStyle = 'rgba(120, 108, 88, 0.16)';
      wet.ctx.lineWidth = d.r * 0.9;
      wet.ctx.beginPath();
      wet.ctx.moveTo(d.x, prevY);
      wet.ctx.lineTo(d.x, d.y);
      wet.ctx.stroke();
      return d.y < h + 10 && !sheet.covers(d.x, d.y);
    });
  }

  function clean(rects) {
    for (const target of [grime.ctx, wet.ctx]) {
      target.globalCompositeOperation = 'destination-out';
      target.fillStyle = '#000';
      for (const [x, y0, y1, bw] of rects) target.fillRect(x, y0, bw, y1 - y0);
      target.globalCompositeOperation = 'source-over';
    }
    cover.ctx.fillStyle = '#000';
    for (const [x, y0, y1, bw] of rects) cover.ctx.fillRect(x, y0, bw, y1 - y0);
  }

  function coverage() {
    const { canvas: c } = cover;
    const data = cover.ctx.getImageData(0, 0, c.width, c.height).data;
    const x0 = Math.floor(c.width * COUNTED.left);
    const x1 = Math.ceil(c.width * COUNTED.right);
    const y0 = Math.floor(c.height * COUNTED.top);
    let hit = 0;
    let all = 0;
    for (let y = y0; y < c.height; y++) {
      for (let x = x0; x < x1; x++) {
        all += 1;
        if (data[(y * c.width + x) * 4 + 3] > 127) hit += 1;
      }
    }
    return hit / all;
  }

  // ---------- Pointer: the visitor's pointer becomes the brush ----------
  const toLocal = (event) => {
    const r = canvas.getBoundingClientRect();
    return { x: event.clientX - r.left, y: event.clientY - r.top };
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (state === 'dirty' || state === 'autoWipe') send('GRAB');
    if (state !== 'handoff') return;
    Object.assign(pointer, toLocal(event), { active: true, down: true, id: event.pointerId });
    canvas.setPointerCapture?.(event.pointerId);
    kick();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (state !== 'handoff') return;
    Object.assign(pointer, toLocal(event), { active: true });
    kick();
  });
  const release = () => { pointer.down = false; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => {
    pointer.active = false;
    pointer.down = false;
  });
  finishButton.addEventListener('click', () => send('FINISH'));

  function followPointer(dt) {
    const target = pointer.active ? pointer : rest(Math.sin(performance.now() * 0.003) * 6);
    const k = 1 - Math.exp(-dt * (pointer.down ? 22 : 12));
    const from = { x: brush.x, y: brush.y };
    const nx = brush.x + (target.x - brush.x) * k;
    const ny = brush.y + (target.y - brush.y) * k;
    moveBrush(nx, ny, (nx - from.x) * 0.6, performance.now(), pointer.down ? 0 : 0.6, 'scrub');
    brush.spray = pointer.down ? 1 : 0.35;
    if (pointer.down) scrub(from, brush);
  }

  // ---------- Loop ----------
  function kick() {
    if (running || !visible) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  function busy() {
    return state === 'autoWipe' || state === 'handoff' || player || sheet.active || drips.length || gleam;
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frameCount += 1;
    if (player) player.step(now);
    else if (state === 'handoff' && brush) followPointer(dt);
    const cleaned = sheet.step(dt, now);
    if (cleaned.length) clean(cleaned);
    stepDrips(dt, now);
    if (state === 'handoff' && frameCount % 8 === 0) {
      const covered = coverage();
      root.dataset.coverage = covered.toFixed(2);
      if (covered >= COVERED_AT) send('COVERED');
    }
    if (state === 'clean' && !player && !sheet.active && gleam === null && !reducedMotion) gleam = { start: now };
    if (gleam && now - gleam.start > 1400) gleam = false;
    render(now);
    if (visible && busy()) requestAnimationFrame(frame);
    else running = false;
  }

  function render(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(sky.canvas, 0, 0, w, h);
    ctx.drawImage(grime.canvas, 0, 0, w, h);
    ctx.drawImage(wet.canvas, 0, 0, w, h);
    sheet.draw(ctx, now);
    for (const d of drips) drawDrip(ctx, d);
    if (brush) drawBrush(ctx, { ...brush, width: brushWidth(), anchor: anchorFor(brush.x), time: now });
    if (gleam) drawGleam(ctx, (now - gleam.start) / 1400);
    if (state === 'clean' && (reducedMotion || gleam === false)) {
      const at = sparkleAt();
      drawSparkle(ctx, at.x, at.y, Math.min(w, h) * 0.035, 'rgba(255, 255, 255, 0.9)');
    }
  }

  function drawDrip(c, d) {
    c.fillStyle = 'rgba(20, 24, 40, 0.35)';
    c.beginPath();
    c.ellipse(d.x, d.y + d.r * 0.3, d.r, d.r * 1.25, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(230, 248, 255, 0.85)';
    c.beginPath();
    c.arc(d.x - d.r * 0.3, d.y - d.r * 0.2, d.r * 0.35, 0, Math.PI * 2);
    c.fill();
  }

  // The rinse is done: a diagonal gleam crosses the pane and the logo's sparkle flashes.
  function drawGleam(c, t) {
    const p = Math.min(1, t);
    const x = -w * 0.3 + p * w * 1.6;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const band = c.createLinearGradient(x - w * 0.18, 0, x + w * 0.18, h * 0.4);
    band.addColorStop(0, 'rgba(255, 255, 255, 0)');
    band.addColorStop(0.5, `rgba(220, 245, 255, ${0.32 * Math.sin(p * Math.PI)})`);
    band.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.fillStyle = band;
    c.fillRect(0, 0, w, h);
    c.restore();
    const s = Math.sin(Math.min(1, p * 1.4) * Math.PI);
    const r = Math.min(w, h) * (0.03 + 0.05 * s);
    c.save();
    const at = sparkleAt();
    c.translate(at.x, at.y);
    c.rotate(p * 0.8);
    drawSparkle(c, 0, 0, Math.max(r, Math.min(w, h) * 0.035), `rgba(255, 255, 255, ${0.6 + 0.4 * s})`);
    drawSparkle(c, 0, 0, Math.max(r, Math.min(w, h) * 0.035) * 0.45, `rgba(93, 184, 58, ${s})`);
    c.restore();
  }

  // ---------- Boot ----------
  new ResizeObserver(() => build()).observe(root);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) kick();
  }).observe(root);
  build();
  root.dataset.state = state;

  if (reducedMotion) {
    send('SKIP');
  } else {
    setHint('', false);
    hint.dataset.mode = 'status';
    const start = () => setTimeout(() => send('START'), 900);
    (document.fonts?.ready ?? Promise.resolve()).then(start);
  }
  return { send, get state() { return state; } };
}

/**
 * The rinse: pure water sheeting down the pane in narrow columns. Each column starts
 * when the brush passes over it, falls with a wavy front and cleans everything above it.
 */
function createSheet(w, h) {
  const binW = 4;
  const bins = Array.from({ length: Math.ceil(w / binW) + 1 }, () => null);
  // Neighbouring columns fall at nearly the same speed, so the front reads as one wavy sheet.
  const jitter = bins.map((_, i) => 1 + 0.1 * Math.sin(i * 0.045 + 1.3) + 0.05 * Math.sin(i * 0.17 + 4.1));
  let activeCount = 0;

  return {
    get active() { return activeCount > 0; },
    wet(x0, x1, now) {
      for (let i = Math.max(0, Math.floor(x0 / binW)); i <= Math.min(bins.length - 1, Math.floor(x1 / binW)); i++) {
        if (bins[i] && bins[i].front < h + 40) continue;
        if (bins[i]?.done === false) continue;
        bins[i] = { front: 0, v: 120, done: false, finished: 0 };
        activeCount += 1;
      }
    },
    covers(x, y) {
      const bin = bins[Math.floor(x / binW)];
      return Boolean(bin && !bin.done && bin.front > y);
    },
    step(dt, now) {
      const cleaned = [];
      bins.forEach((bin, i) => {
        if (!bin || bin.done) return;
        if (bin.front < h + 40) {
          const from = bin.front;
          bin.v = Math.min(900 * jitter[i], bin.v + 1600 * dt);
          bin.front += bin.v * dt * jitter[i];
          cleaned.push([i * binW, Math.max(0, from - 2), Math.min(h, bin.front), binW]);
        } else if (!bin.finished) {
          bin.finished = now;
        } else if (now - bin.finished > 900) {
          bin.done = true;
          activeCount -= 1;
        }
      });
      return cleaned;
    },
    draw(c, now) {
      c.save();
      const film = c.createLinearGradient(0, 0, 0, h);
      film.addColorStop(0, 'rgba(190, 236, 255, 0.22)');
      film.addColorStop(1, 'rgba(190, 236, 255, 0.07)');
      for (let i = 0; i < bins.length; i++) {
        const bin = bins[i];
        if (!bin || bin.done) continue;
        const fade = bin.finished ? 1 - (now - bin.finished) / 900 : 1;
        const bottom = Math.min(h, bin.front);
        c.globalAlpha = fade;
        c.fillStyle = film;
        c.fillRect(i * binW, 0, binW, bottom);
        if (i % 7 === 0) {
          const y = (now * 0.6 + i * 37) % Math.max(1, bottom);
          c.fillStyle = 'rgba(235, 250, 255, 0.18)';
          c.fillRect(i * binW + 1, y, 1, 30);
        }
      }
      c.globalAlpha = 1;
      // The leading edge: a bright, slightly swollen line of water.
      c.lineWidth = 3;
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(214, 246, 255, 0.75)';
      c.beginPath();
      let open = false;
      for (let i = 0; i < bins.length; i++) {
        const bin = bins[i];
        if (!bin || bin.done || bin.front >= h) {
          open = false;
          continue;
        }
        const x = i * binW + binW / 2;
        const y = bin.front + Math.sin(i * 0.7 + now * 0.01) * 2;
        if (open) c.lineTo(x, y);
        else c.moveTo(x, y);
        open = true;
      }
      c.stroke();
      c.restore();
    },
  };
}
