// Glass renderer shared by the home hero and the before/after slider.
// Everything is drawn in CSS pixels on contexts already scaled for the device pixel ratio.

export const MAX_DPR = 2;
export const dprCap = () => Math.min(MAX_DPR, window.devicePixelRatio || 1);

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A canvas sized w x h CSS pixels at `dpr`, with its context pre-scaled. */
export function layer(w, h, dpr, options) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  const ctx = canvas.getContext('2d', options);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { canvas, ctx, w, h, dpr };
}

// ---------- Value noise ----------

function valueNoise(rand, cells) {
  const grid = new Float32Array((cells + 1) * (cells + 1)).map(rand);
  const at = (x, y) => grid[(y % (cells + 1)) * (cells + 1) + (x % (cells + 1))];
  const smooth = (t) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = u * cells;
    const y = v * cells;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const sx = smooth(x - xi);
    const sy = smooth(y - yi);
    const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx;
    const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx;
    return a + (b - a) * sy;
  };
}

function fbm(rand, octaves, baseCells) {
  const layers = Array.from({ length: octaves }, (_, i) => valueNoise(rand, baseCells << i));
  return (u, v) => {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    for (const n of layers) {
      sum += n(u, v) * amp;
      norm += amp;
      amp *= 0.5;
    }
    return sum / norm;
  };
}

/** Paints `paint(u, v) -> [r, g, b, a]` into a small canvas, for soft upscaled layers. */
function noiseCanvas(cols, rows, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(cols, rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const [r, g, b, a] = paint(x / cols, y / rows);
      const i = (y * cols + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = a * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// ---------- Sky and city reflection ----------

export function paintSky(ctx, w, h, seed = 11) {
  const rand = mulberry32(seed);
  const horizon = h * 0.7;

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#050C26');
  sky.addColorStop(0.28, '#0F2878');
  sky.addColorStop(0.5, '#1636A0');
  sky.addColorStop(0.62, '#4A63D6');
  sky.addColorStop(0.7, '#9A86D2');
  sky.addColorStop(0.76, '#E3A08F');
  sky.addColorStop(0.84, '#5C3F7A');
  sky.addColorStop(1, '#120E2E');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Stars, upper sky only.
  for (let i = 0; i < 90; i++) {
    const y = rand() * h * 0.35;
    ctx.globalAlpha = 0.15 + rand() * 0.45 * (1 - y / (h * 0.35));
    ctx.fillStyle = '#DDE6FF';
    ctx.fillRect(rand() * w, y, 1.2, 1.2);
  }
  ctx.globalAlpha = 1;

  // Long dusk clouds: stretched noise, soft from being upscaled.
  const cloudNoise = fbm(rand, 4, 4);
  const clouds = noiseCanvas(96, 48, (u, v) => {
    const n = cloudNoise(u * 0.6, v * 2.2);
    const band = Math.max(0, 1 - Math.abs(v - 0.62) / 0.22);
    const a = Math.max(0, n - 0.48) * 2.2 * band;
    return [238, 170, 168, a * 0.55];
  });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(clouds, 0, 0, w, h);

  // Glow on the horizon behind the city.
  const glow = ctx.createRadialGradient(w * 0.62, horizon, 0, w * 0.62, horizon, w * 0.7);
  glow.addColorStop(0, 'rgba(255, 196, 160, 0.45)');
  glow.addColorStop(1, 'rgba(255, 196, 160, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  paintCity(ctx, w, h, rand);

  // Reflections are never perfectly crisp or saturated: a cool veil over everything.
  ctx.fillStyle = 'rgba(30, 50, 120, 0.12)';
  ctx.fillRect(0, 0, w, h);
  const vignette = ctx.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.3, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
  vignette.addColorStop(0, 'rgba(5, 10, 30, 0)');
  vignette.addColorStop(1, 'rgba(5, 10, 30, 0.55)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}

function paintCity(ctx, w, h, rand) {
  const unit = Math.max(w, h) / 1440;
  const rows = [
    { colour: '#2B2F6E', top: [0.5, 0.7], width: [50, 130], lit: 0.05, alpha: 0.75 },
    { colour: '#0C1434', top: [0.55, 0.86], width: [40, 120], lit: 0.18, alpha: 1 },
  ];
  for (const row of rows) {
    ctx.globalAlpha = row.alpha;
    let x = -20;
    while (x < w + 20) {
      const bw = (row.width[0] + rand() * (row.width[1] - row.width[0])) * unit;
      let top = h * (row.top[0] + rand() * (row.top[1] - row.top[0]));
      const tower = rand() < 0.12;
      if (tower) top -= h * 0.12;
      ctx.fillStyle = row.colour;
      ctx.beginPath();
      if (tower && rand() < 0.5) {
        // A slanted crown, a nod to the downtown skyline.
        ctx.moveTo(x, h);
        ctx.lineTo(x, top + bw * 0.5);
        ctx.lineTo(x + bw, top);
        ctx.lineTo(x + bw, h);
      } else {
        ctx.rect(x, top, bw, h - top);
        if (rand() < 0.3) ctx.rect(x + bw * 0.45, top - 14 * unit, 2 * unit, 14 * unit);
      }
      ctx.fill();
      if (row.lit) paintWindows(ctx, x, top, bw, h, unit, row.lit, rand);
      x += bw + rand() * 6 * unit;
    }
  }
  ctx.globalAlpha = 1;
}

function paintWindows(ctx, x, top, bw, h, unit, litChance, rand) {
  const size = 3 * unit;
  const gap = 7 * unit;
  for (let wy = top + gap; wy < h - gap; wy += gap) {
    for (let wx = x + gap * 0.6; wx < x + bw - gap * 0.6; wx += gap) {
      if (rand() > litChance) continue;
      const roll = rand();
      ctx.fillStyle = roll < 0.04 ? '#5DB83A' : roll < 0.6 ? '#FFD9A0' : '#D6E2FF';
      ctx.globalAlpha = 0.35 + rand() * 0.5;
      ctx.fillRect(wx, wy, size, size * 1.3);
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- Grime ----------

/**
 * Paints a dirty-window film on a transparent layer: haze, rain streaks, smudges,
 * dust, hard-water spots, fingerprints and water beads that refract `sky`.
 */
export function paintGrime(ctx, w, h, sky, seed = 3) {
  const rand = mulberry32(seed);
  const unit = Math.max(w, h) / 1440;

  // 1. Haze film, heavier toward the bottom where dirt settles.
  const hazeNoise = fbm(rand, 5, 3);
  const haze = noiseCanvas(Math.ceil(w / 10), Math.ceil(h / 10), (u, v) => {
    const n = hazeNoise(u * 1.6, v * 1.6);
    const a = 0.26 + n * 0.34 + v * v * 0.22;
    return [178, 166, 142, Math.min(0.78, a)];
  });
  ctx.drawImage(haze, 0, 0, w, h);

  // 2. Dirty rain streaks running down from the top.
  ctx.lineCap = 'round';
  for (let i = 0; i < 110 * (w / 1440 + 0.3); i++) {
    const x = rand() * w;
    const y0 = rand() * h * 0.5;
    const len = (0.2 + rand() * 0.6) * h;
    const grad = ctx.createLinearGradient(0, y0, 0, y0 + len);
    grad.addColorStop(0, 'rgba(120, 104, 84, 0)');
    grad.addColorStop(0.7, `rgba(120, 104, 84, ${0.08 + rand() * 0.16})`);
    grad.addColorStop(1, 'rgba(120, 104, 84, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = (0.8 + rand() * 2.2) * unit;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    let px = x;
    for (let y = y0; y < y0 + len; y += 18) {
      px += (rand() - 0.5) * 2;
      ctx.lineTo(px, y);
    }
    ctx.stroke();
  }

  // 3. Smudges: arcs from a careless wipe, softened by drawing small and scaling up.
  const smudgeW = Math.ceil(w / 6);
  const smudgeH = Math.ceil(h / 6);
  const smudge = document.createElement('canvas');
  smudge.width = smudgeW;
  smudge.height = smudgeH;
  const sctx = smudge.getContext('2d');
  sctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    sctx.strokeStyle = `rgba(206, 196, 176, ${0.05 + rand() * 0.07})`;
    sctx.lineWidth = 4 + rand() * 7;
    sctx.beginPath();
    const r = (0.06 + rand() * 0.1) * smudgeW;
    const a0 = rand() * Math.PI * 2;
    sctx.arc(rand() * smudgeW, rand() * smudgeH, r, a0, a0 + 0.8 + rand() * 1.4);
    sctx.stroke();
  }
  ctx.drawImage(smudge, 0, 0, w, h);

  // 4. Dust specks.
  for (let i = 0; i < 2600 * (w * h) / (1440 * 900); i++) {
    ctx.globalAlpha = 0.15 + rand() * 0.45;
    ctx.fillStyle = rand() < 0.7 ? '#E8DFCC' : '#6E604C';
    const s = (0.6 + rand() * 1.4) * unit;
    ctx.fillRect(rand() * w, rand() * h, s, s);
  }
  ctx.globalAlpha = 1;

  // 5. Hard-water spots: chalky, irregular mineral marks, clustered low where sprinklers hit.
  for (let i = 0; i < 260 * (w / 1440 + 0.25); i++) {
    const cluster = rand() < 0.7;
    const x = rand() * w;
    const y = cluster ? h * (0.66 + rand() * 0.34) : rand() * h;
    const r = (1.2 + rand() ** 2 * 4.5) * unit;
    ctx.fillStyle = `rgba(232, 226, 210, ${0.1 + rand() * 0.18})`;
    ctx.beginPath();
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const rr = r * (0.65 + rand() * 0.5);
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  }

  // 6. Fingerprints at door-handle height.
  for (let i = 0; i < 7; i++) {
    paintFingerprint(ctx, w * (0.3 + rand() * 0.6), h * (0.5 + rand() * 0.25), unit, rand);
  }

  // 7. Water beads with fake refraction.
  for (let i = 0; i < 34 * (w / 1440 + 0.35); i++) {
    const r = (2.5 + rand() ** 2 * 9) * unit;
    paintBead(ctx, sky, rand() * w, rand() * h, r, rand);
  }
}

function paintFingerprint(ctx, x, y, unit, rand) {
  const rx = 9 * unit;
  const ry = 12 * unit;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((rand() - 0.5) * 1.2);
  ctx.strokeStyle = 'rgba(226, 216, 196, 0.22)';
  ctx.lineWidth = 0.8 * unit;
  for (let k = 1; k <= 7; k++) {
    const f = k / 7;
    const start = rand() * 0.6;
    ctx.beginPath();
    ctx.ellipse(0, (1 - f) * 2 * unit, rx * f, ry * f, 0, start, start + Math.PI * (1.5 + rand() * 0.5));
    ctx.stroke();
  }
  const oil = ctx.createRadialGradient(0, 0, 0, 0, 0, ry * 1.1);
  oil.addColorStop(0, 'rgba(210, 200, 180, 0.12)');
  oil.addColorStop(1, 'rgba(210, 200, 180, 0)');
  ctx.fillStyle = oil;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 1.1, ry * 1.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A drop acts as a tiny fisheye lens: a wide patch of the scene, flipped and shrunk. */
export function paintBead(ctx, sky, x, y, r, rand = Math.random) {
  const ry = r * (0.9 + rand() * 0.2);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  if (sky) {
    // A wide view centred on the horizon, so each drop holds a tiny upside-down city.
    const span = Math.min(sky.w, sky.h) * 0.5;
    const sx = Math.min(sky.w - span, Math.max(0, x - span / 2));
    const sy = sky.h * 0.72 - span / 2;
    ctx.translate(x, y);
    ctx.scale(-1, -1);
    ctx.drawImage(sky.canvas, sx * sky.dpr, sy * sky.dpr, span * sky.dpr, span * sky.dpr, -r, -ry, r * 2, ry * 2);
  }
  ctx.restore();

  ctx.save();
  // Dark rim where light bends away, brighter caustic low in the drop.
  const rim = ctx.createRadialGradient(x, y, r * 0.45, x, y, r);
  rim.addColorStop(0, 'rgba(200, 230, 255, 0.12)');
  rim.addColorStop(0.75, 'rgba(5, 10, 30, 0.05)');
  rim.addColorStop(1, 'rgba(5, 10, 30, 0.35)');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  const caustic = ctx.createRadialGradient(x + r * 0.2, y + ry * 0.45, 0, x + r * 0.2, y + ry * 0.45, r * 0.6);
  caustic.addColorStop(0, 'rgba(210, 245, 255, 0.45)');
  caustic.addColorStop(1, 'rgba(210, 245, 255, 0)');
  ctx.fillStyle = caustic;
  ctx.fill();
  // Specular highlight.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.35, y - ry * 0.4, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2);
  ctx.fill();
  // Contact shadow below.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.lineWidth = Math.max(0.8, r * 0.12);
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.08, r, ry, 0, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

// ---------- Brush on a water-fed pole ----------

/**
 * Draws the brush head at (x, y), its long axis rotated by `angle`, with the pole
 * running down to `anchor` (usually below the frame) and jets spraying from the top.
 * `lift` 0..1 pulls the brush off the glass (bigger, softer shadow) for the rinse.
 */
export function drawBrush(ctx, { x, y, angle = 0, width, anchor, lift = 0, time = 0, spray = 1, rinse = false }) {
  const bw = width;
  const bh = width * 0.26;
  const scale = 1 + lift * 0.06;

  // Pole, from the gooseneck under the head down to the operator.
  const neck = { x: x + Math.sin(angle) * bh * 0.2, y: y + Math.cos(angle) * bh * 0.9 };
  const poleW = Math.max(9, width * 0.055);
  const dx = anchor.x - neck.x;
  const dy = anchor.y - neck.y;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;

  ctx.save();
  // Soft shadow of pole and head on the glass.
  ctx.globalAlpha = 0.22 - lift * 0.1;
  ctx.strokeStyle = '#020611';
  ctx.lineWidth = poleW * 1.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(neck.x + 14, neck.y + 18 + lift * 10);
  ctx.lineTo(anchor.x + 14, anchor.y + 18);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Hose clipped along the pole.
  ctx.strokeStyle = '#0B0F1A';
  ctx.lineWidth = poleW * 0.42;
  ctx.beginPath();
  ctx.moveTo(neck.x + nx * poleW * 0.9, neck.y + ny * poleW * 0.9);
  ctx.lineTo(anchor.x + nx * poleW * 0.9, anchor.y + ny * poleW * 0.9);
  ctx.stroke();

  // Pole: brushed aluminium, with a telescoping collar.
  const pole = ctx.createLinearGradient(neck.x - nx * poleW, neck.y - ny * poleW, neck.x + nx * poleW, neck.y + ny * poleW);
  pole.addColorStop(0, '#5B6478');
  pole.addColorStop(0.35, '#E8EDF6');
  pole.addColorStop(0.55, '#AEB8CA');
  pole.addColorStop(1, '#3A4256');
  ctx.strokeStyle = pole;
  ctx.lineWidth = poleW;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(neck.x, neck.y);
  ctx.lineTo(anchor.x, anchor.y);
  ctx.stroke();
  const collarT = Math.min(0.5, 320 / len);
  const cx = neck.x + dx * collarT;
  const cy = neck.y + dy * collarT;
  ctx.strokeStyle = '#1636A0';
  ctx.lineWidth = poleW * 1.35;
  ctx.beginPath();
  ctx.moveTo(cx - (dx / len) * 9, cy - (dy / len) * 9);
  ctx.lineTo(cx + (dx / len) * 9, cy + (dy / len) * 9);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Head shadow.
  ctx.fillStyle = `rgba(2, 6, 17, ${0.35 - lift * 0.15})`;
  roundRect(ctx, -bw / 2 + 10 + lift * 8, -bh / 2 + 14 + lift * 10, bw, bh, bh * 0.3);
  ctx.fill();

  // Bristles splaying out against the glass.
  ctx.lineCap = 'round';
  const tufts = Math.round(bw / 4);
  for (let i = 0; i <= tufts; i++) {
    const t = i / tufts;
    const bx = -bw / 2 + t * bw;
    const wob = Math.sin(time * 0.02 + i * 1.7) * 1.2;
    for (const side of [-1, 1]) {
      ctx.strokeStyle = i % 3 ? 'rgba(28, 36, 60, 0.95)' : 'rgba(70, 86, 120, 0.95)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bx, side * bh * 0.32);
      ctx.lineTo(bx + wob, side * (bh * 0.5 + 5 + (i % 4)));
      ctx.stroke();
    }
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      ctx.strokeStyle = 'rgba(28, 36, 60, 0.95)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      const yk = -bh * 0.4 + (k / 5) * bh * 0.8;
      ctx.moveTo(side * bw * 0.48, yk);
      ctx.lineTo(side * (bw * 0.5 + 6), yk + Math.sin(time * 0.02 + k) * 1.5);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#1B2440';
  roundRect(ctx, -bw / 2, -bh * 0.42, bw, bh * 0.84, bh * 0.2);
  ctx.fill();

  // Head body: ShineOps blue plastic with a highlight.
  const body = ctx.createLinearGradient(0, -bh * 0.4, 0, bh * 0.4);
  body.addColorStop(0, '#4D6BDB');
  body.addColorStop(0.45, '#1636A0');
  body.addColorStop(1, '#0B1E5E');
  ctx.fillStyle = body;
  roundRect(ctx, -bw * 0.46, -bh * 0.32, bw * 0.92, bh * 0.64, bh * 0.22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-bw * 0.42, -bh * 0.26);
  ctx.lineTo(bw * 0.42, -bh * 0.26);
  ctx.stroke();
  // Little sparkle badge on the head.
  drawSparkle(ctx, -bw * 0.36, 0, bh * 0.16, '#5DB83A');

  // Jets: two brass nozzles on the top edge.
  const jets = [-bw * 0.28, bw * 0.28];
  for (const jx of jets) {
    ctx.fillStyle = '#C9A55A';
    roundRect(ctx, jx - 4, -bh * 0.5 - 7, 8, 9, 2);
    ctx.fill();
  }
  ctx.restore();

  if (spray > 0) drawJets(ctx, { x, y, angle, scale, jets, bh, time, spray, rinse, width: bw });
}

function drawJets(ctx, { x, y, angle, scale, jets, bh, time, spray, rinse, width }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  for (const jx of jets) {
    const sx = jx;
    const sy = -bh * 0.5 - 7;
    const fan = rinse ? 7 : 4;
    for (let k = 0; k < fan; k++) {
      const spread = (k / (fan - 1) - 0.5) * (rinse ? 1.3 : 0.5);
      const reach = (rinse ? width * 0.42 : width * 0.22) * (0.85 + 0.15 * Math.sin(time * 0.05 + k));
      const ex = sx + Math.sin(spread) * reach;
      const ey = sy - Math.cos(spread) * reach;
      const stream = ctx.createLinearGradient(sx, sy, ex, ey);
      stream.addColorStop(0, `rgba(124, 231, 255, ${0.85 * spray})`);
      stream.addColorStop(1, 'rgba(124, 231, 255, 0)');
      ctx.strokeStyle = stream;
      ctx.lineWidth = rinse ? 1.8 : 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + (ex - sx) * 0.5, sy + (ey - sy) * 0.6 - 6, ex, ey);
      ctx.stroke();
      // Mist droplets near the end of each stream.
      ctx.fillStyle = `rgba(200, 245, 255, ${0.7 * spray})`;
      for (let d = 0; d < 3; d++) {
        const f = 0.7 + ((time * 0.004 + d * 0.31 + k * 0.17) % 0.3);
        ctx.fillRect(sx + (ex - sx) * f + Math.sin(d + k) * 3, sy + (ey - sy) * f, 1.6, 1.6);
      }
    }
  }
  ctx.restore();
}

export function drawSparkle(ctx, x, y, r, colour) {
  const k = r * 0.22;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.bezierCurveTo(x + k, y - k, x + k, y - k, x + r, y);
  ctx.bezierCurveTo(x + k, y + k, x + k, y + k, x, y + r);
  ctx.bezierCurveTo(x - k, y + k, x - k, y + k, x - r, y);
  ctx.bezierCurveTo(x - k, y - k, x - k, y - k, x, y - r);
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// ---------- Stroke paths ----------

/**
 * Turns control points into an arc-length sampler: `at(t)` for t in 0..1 returns
 * { x, y, angle } along a Catmull-Rom curve through the points.
 */
export function strokePath(points) {
  const dense = [];
  const p = [points[0], ...points, points[points.length - 1]];
  for (let i = 1; i < p.length - 2; i++) {
    for (let s = 0; s < 24; s++) {
      const t = s / 24;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      dense.push([f(p[i - 1][0], p[i][0], p[i + 1][0], p[i + 2][0]), f(p[i - 1][1], p[i][1], p[i + 1][1], p[i + 2][1])]);
    }
  }
  dense.push(points[points.length - 1]);
  const lengths = [0];
  for (let i = 1; i < dense.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  }
  const total = lengths[lengths.length - 1];
  return (t) => {
    const target = Math.min(1, Math.max(0, t)) * total;
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < target) i++;
    const seg = lengths[i] - lengths[i - 1] || 1;
    const f = (target - lengths[i - 1]) / seg;
    const [x0, y0] = dense[i - 1];
    const [x1, y1] = dense[i];
    return { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, dx: x1 - x0, dy: y1 - y0 };
  };
}
