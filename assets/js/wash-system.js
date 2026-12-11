// The Tucker taken apart on scroll, then its pole washes a window (tools/partials/wash-system.html).
import { reducedMotion, gsap, ScrollTrigger, hasGsap } from './site.js';

const NS = 'http://www.w3.org/2000/svg';
const SCROLL_PER_UNIT = 0.3; // viewport heights of scrolling per second of timeline
const POLE_FIRST = 200; // length of the pole's thickest section, in SVG units

function init(root) {
  const svg = root.querySelector('[data-cart-svg]');
  const stages = readStages(root);
  paintWater(stages);
  const pipes = drawPipes(svg.querySelector('[data-pipes]'), stages);
  const balloons = drawBalloons(svg.querySelector('[data-balloons]'), stages);
  if (!hasGsap || reducedMotion) {
    for (const part of stages.flatMap((stage) => stage.parts)) {
      part.el.setAttribute('transform', `translate(${part.explode.x} ${part.explode.y})`);
    }
    root.classList.add('is-static');
    return;
  }
  root.classList.add('is-live');
  play(root, svg, stages, pipes, balloons);
}

// The stage table. Each row is one <li data-stage> in the HTML, so the copy stays real text in reading order:
//   { id, card, tds, water, parts: [{ el, explode, in, out }], anchor }
// Points are cart SVG units. A part's ports sit where it is assembled; `explode` is how far it flies out.
function readStages(root) {
  return [...root.querySelectorAll('[data-stage]')].map((card) => {
    const parts = card.dataset.parts.split(' ').map((id) => {
      const el = document.getElementById(id);
      return { el, explode: point(el.dataset.explode), in: point(el.dataset.in), out: point(el.dataset.out) };
    });
    const host = parts.find((part) => part.el.dataset.anchor);
    return {
      id: card.dataset.stage,
      card,
      tds: Number(card.dataset.tds),
      water: card.dataset.water,
      parts,
      anchor: add(point(host.el.dataset.anchor), host.explode),
    };
  });
}

function point(text) {
  const [x, y] = text.split(' ').map(Number);
  return { x, y };
}
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const wetIn = (stage) => stage.parts.flatMap((part) => [...part.el.querySelectorAll('[data-wet]')]);

function svgEl(name, attrs = {}, text) {
  const el = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  if (text) el.textContent = text;
  return el;
}

function paintWater(stages) {
  for (const stage of stages) {
    stage.card.style.setProperty('--water', stage.water);
    for (const el of wetIn(stage)) el.setAttribute(el.dataset.wet, stage.water);
  }
}

// A pipe joins each part's outlet to the next part's inlet in the exploded layout, carrying the upstream water.
function drawPipes(layer, stages) {
  const flow = stages.flatMap((stage) => stage.parts.map((part) => ({ part, stage })));
  return flow.slice(1).map(({ part, stage }, i) => {
    const from = flow[i];
    const d = pipePath(add(from.part.out, from.part.explode), add(part.in, part.explode));
    const el = svgEl('g', { class: 'ws-pipe' });
    el.append(
      svgEl('path', { d, class: 'ws-pipe__case', pathLength: 1 }),
      svgEl('path', { d, class: 'ws-pipe__water', pathLength: 1, stroke: from.stage.water }),
      svgEl('path', { d, class: 'ws-pipe__flow' }),
    );
    layer.append(el);
    return { stage, el };
  });
}

function pipePath(a, b) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  return Math.abs(b.x - a.x) > Math.abs(b.y - a.y)
    ? `M${a.x} ${a.y}C${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}`
    : `M${a.x} ${a.y}C${a.x} ${my} ${b.x} ${my} ${b.x} ${b.y}`;
}

function drawBalloons(layer, stages) {
  return stages.map((stage, i) => {
    const spot = svgEl('g', { transform: `translate(${stage.anchor.x} ${stage.anchor.y})` });
    const balloon = svgEl('g', { class: 'ws-balloon' });
    balloon.append(svgEl('circle', { r: 19 }), svgEl('text', { 'text-anchor': 'middle', dy: '0.36em' }, String(i + 1).padStart(2, '0')));
    spot.append(balloon);
    layer.append(spot);
    return balloon;
  });
}

// Speed lines trail each part as it flies out.
function drawStreaks(layer, stages) {
  return stages.map((stage) => {
    const group = svgEl('g', { class: 'ws-streaks' });
    for (const part of stage.parts) {
      const box = part.el.getBBox();
      const length = Math.hypot(part.explode.x, part.explode.y);
      const u = { x: part.explode.x / length, y: part.explode.y / length };
      const reach = Math.abs(u.x) * box.width / 2 + Math.abs(u.y) * box.height / 2 + 16;
      const tail = {
        x: box.x + box.width / 2 + part.explode.x - u.x * reach,
        y: box.y + box.height / 2 + part.explode.y - u.y * reach,
      };
      const spread = Math.min(24, (Math.abs(u.y) * box.width + Math.abs(u.x) * box.height) / 4);
      [-1, 0, 1].forEach((side) => {
        const run = side ? 38 : 62;
        const x = tail.x - u.y * spread * side;
        const y = tail.y + u.x * spread * side;
        group.append(svgEl('path', { d: `M${x} ${y}l${-u.x * run} ${-u.y * run}` }));
      });
    }
    layer.append(group);
    return group;
  });
}

function drawLeaders(overlay, stages) {
  return stages.map(() => {
    const path = svgEl('path', { pathLength: 1 });
    overlay.append(path);
    return path;
  });
}

// Leaders run from each balloon to its card. They are measured in stage pixels, so they follow the CSS layout.
function layoutLeaders(svg, overlay, stages, leaders) {
  const ctm = svg.getScreenCTM();
  const box = overlay.getBoundingClientRect();
  if (!ctm || !box.width) return;
  overlay.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
  const radius = 21 * ctm.a;
  stages.forEach((stage, i) => {
    const p = new DOMPoint(stage.anchor.x, stage.anchor.y).matrixTransform(ctm);
    const card = stage.card.getBoundingClientRect();
    const toLeft = card.left + card.width / 2 < p.x;
    const end = { x: (toLeft ? card.right : card.left) - box.left, y: card.top - box.top + 30 };
    const bend = { x: end.x + (toLeft ? 28 : -28), y: end.y };
    const a = { x: p.x - box.left, y: p.y - box.top };
    const dist = Math.hypot(bend.x - a.x, bend.y - a.y) || 1;
    const start = { x: a.x + (bend.x - a.x) / dist * radius, y: a.y + (bend.y - a.y) / dist * radius };
    leaders[i].setAttribute('d', `M${start.x} ${start.y}L${bend.x} ${bend.y}L${end.x} ${end.y}`);
  });
}

// The operator's pole runs from a fixed foot to the brush tip; everything else follows the tip.
function makeCrew(svg) {
  const base = { x: 372, y: 890 };
  const segments = [...svg.querySelectorAll('[data-pole-seg]')];
  const collars = [...svg.querySelectorAll('[data-collar]')];
  const hose = [...svg.querySelectorAll('[data-pole-hose] line')];
  const brush = svg.querySelector('[data-brush]');
  const arms = [
    { el: svg.querySelector('[data-arm="back"]'), shoulder: { x: 294, y: 672 }, grip: 225 },
    { el: svg.querySelector('[data-arm="front"]'), shoulder: { x: 346, y: 674 }, grip: 118 },
  ];
  const aim = { x: 560 - base.x, y: 300 - base.y };
  const aimLength = Math.hypot(aim.x, aim.y);
  const reach = POLE_FIRST + 40;
  const tip = { x: base.x + aim.x / aimLength * reach, y: base.y + aim.y / aimLength * reach, s: 1 };

  const setLine = (line, a, b) => {
    line.setAttribute('x1', a.x);
    line.setAttribute('y1', a.y);
    line.setAttribute('x2', b.x);
    line.setAttribute('y2', b.y);
  };

  function render() {
    const dx = tip.x - base.x;
    const dy = tip.y - base.y;
    const length = Math.hypot(dx, dy);
    const u = { x: dx / length, y: dy / length };
    const at = (d) => ({ x: base.x + u.x * d, y: base.y + u.y * d });
    const first = Math.min(length, POLE_FIRST);
    const extra = Math.max(0, length - POLE_FIRST);
    const cuts = [0, first, first + extra / 3, first + extra * 2 / 3, length];
    segments.forEach((segment, k) => {
      for (const line of segment.children) setLine(line, at(cuts[k]), at(cuts[k + 1]));
    });
    const angle = Math.atan2(u.y, u.x) * 180 / Math.PI + 90;
    collars.forEach((collar, k) => {
      const spot = at(cuts[k + 1]);
      collar.setAttribute('transform', `translate(${spot.x} ${spot.y}) rotate(${angle})`);
      collar.style.opacity = extra > 4 ? 1 : 0;
    });
    const side = { x: -u.y * 9, y: u.x * 9 };
    for (const line of hose) setLine(line, add(base, side), add(at(length - 4), side));
    for (const arm of arms) {
      const hand = at(arm.grip);
      const elbow = { x: (arm.shoulder.x + hand.x) / 2 - 6, y: (arm.shoulder.y + hand.y) / 2 + 38 };
      const [outline, fill, palm] = arm.el.children;
      const d = `M${arm.shoulder.x} ${arm.shoulder.y}Q${elbow.x} ${elbow.y} ${hand.x} ${hand.y}`;
      outline.setAttribute('d', d);
      fill.setAttribute('d', d);
      palm.setAttribute('cx', hand.x);
      palm.setAttribute('cy', hand.y);
    }
    brush.setAttribute('transform', `translate(${tip.x} ${tip.y}) scale(${tip.s})`);
  }

  render();
  return { tip, render };
}

// The brush tip sits 32 units below the brush head's centre.
const brushAt = (x, y, s = 1) => ({ x, y: y + 32, s });
const FRAME_PASS = [[540, 223], [620, 223], [672, 252], [672, 352], [620, 387], [540, 387], [488, 352], [488, 252], [540, 223]];
const GLASS_PASS = [[528, 262], [632, 262], [528, 300], [632, 300], [528, 338], [632, 338], [580, 360]];

function play(root, svg, stages, pipes, balloons) {
  const $ = (sel) => root.querySelector(sel);
  const overlay = $('[data-leaders]');
  const leaders = drawLeaders(overlay, stages);
  const streaks = drawStreaks(svg.querySelector('[data-streaks]'), stages);
  const crew = makeCrew(svg);
  const cart = svg.querySelector('[data-cart]');
  const world = svg.querySelector('[data-world]');
  const meter = $('[data-meter]');
  const meterValue = $('[data-meter-value]');
  const reading = { tds: stages[0].tds };
  const showReading = () => { meterValue.textContent = String(Math.round(reading.tds)).padStart(3, '0'); };
  const parts = stages.flatMap((stage) => stage.parts.map((part) => part.el));
  const cutaways = [...svg.querySelectorAll('.ws-cutaway')];
  const pipeLines = (list) => list.flatMap(({ el }) => [...el.querySelectorAll('.ws-pipe__case, .ws-pipe__water')]);
  const q = (sel) => svg.querySelector(sel);
  const [jets, fan, sheet, gleam, sparkle] = ['[data-jets]', '[data-fan]', '[data-sheet]', '[data-gleam]', '[data-sparkle]'].map(q);
  const dirt = (side) => q(`[data-dirt="${side}"]`);

  gsap.set(stages.flatMap(wetIn), { opacity: 0 });
  gsap.set([...cutaways, ...pipes.map((pipe) => pipe.el), ...streaks, meter, $('[data-sky]'), q('[data-crew]'), jets, fan], { opacity: 0 });
  gsap.set(pipeLines(pipes), { strokeDasharray: '1 2', strokeDashoffset: 1 });
  gsap.set(leaders, { strokeDasharray: '1 2', strokeDashoffset: 1 });
  gsap.set(balloons, { scale: 0, opacity: 0, transformOrigin: '50% 50%' });
  gsap.set(q('[data-building]'), { x: 660, opacity: 0 });
  gsap.set(sparkle, { scale: 0, rotation: -70, transformOrigin: '50% 50%' });
  showReading();

  const tl = gsap.timeline({ paused: true, defaults: { duration: 1, ease: 'power3.inOut' } });
  tl.to($('[data-cue]'), { opacity: 0, duration: 0.4 }, 0.15);

  const toIfAny = (targets, vars, position) => { if (targets.length) tl.to(targets, vars, position); };
  stages.forEach((stage, i) => {
    const at = stage.id;
    const later = (s) => `${at}+=${s}`;
    tl.addLabel(at, i ? '+=0.25' : 0.45);
    tl.to(stage.parts.map((part) => part.el), {
      x: (j) => stage.parts[j].explode.x,
      y: (j) => stage.parts[j].explode.y,
      duration: 1.1,
      ease: 'back.out(1.5)',
      stagger: 0.14,
    }, at);
    tl.to(streaks[i], { opacity: 1, duration: 0.2, ease: 'none' }, later(0.1));
    tl.to(streaks[i], { opacity: 0, duration: 0.35, ease: 'none' }, later(0.55));
    toIfAny(stage.parts.flatMap((part) => [...part.el.querySelectorAll('.ws-cutaway')]), { opacity: 1, duration: 0.4 }, later(0.8));
    const own = pipes.filter((pipe) => pipe.stage === stage);
    toIfAny(own.map((pipe) => pipe.el), { opacity: 1, duration: 0.1 }, later(0.55));
    toIfAny(pipeLines(own), { strokeDashoffset: 0, duration: 0.6, ease: 'power1.inOut' }, later(0.55));
    toIfAny(wetIn(stage), { opacity: 1, duration: 0.45 }, later(0.95));
    tl.to(balloons[i], { scale: 1, opacity: 1, duration: 0.45, ease: 'back.out(2.4)' }, later(0.75));
    tl.to(leaders[i], { strokeDashoffset: 0, duration: 0.5, ease: 'power2.out' }, later(0.9));
    if (i === 0) tl.to(meter, { opacity: 1, duration: 0.4 }, later(0.8));
    tl.to(reading, { tds: stage.tds, duration: 0.7, ease: 'power2.out' }, later(0.95));
    tl.to(meterValue, { color: stage.water, duration: 0.5 }, later(0.95));
    tl.to({}, { duration: 0.55 });
  });

  tl.addLabel('assemble', '+=0.5');
  tl.to(leaders, { strokeDashoffset: 1, duration: 0.35, ease: 'power2.in' }, 'assemble');
  tl.to([...pipes.map((pipe) => pipe.el), ...cutaways], { opacity: 0, duration: 0.35 }, 'assemble');
  tl.to(balloons, { scale: 0, opacity: 0, duration: 0.3, ease: 'power2.in' }, 'assemble');
  tl.to([...parts].reverse(), { x: 0, y: 0, duration: 0.6, ease: 'power4.in', stagger: 0.06 }, 'assemble+=0.2');
  tl.to(cart, { y: -12, duration: 0.12, ease: 'power2.out' });
  tl.to(cart, { y: 0, duration: 0.45, ease: 'bounce.out' });

  tl.addLabel('scene', '+=0.2');
  tl.to(meter, { opacity: 0, duration: 0.4 }, 'scene');
  tl.to($('[data-sky]'), { opacity: 1, duration: 1 }, 'scene');
  tl.to(q('[data-spot]'), { opacity: 0, duration: 0.6 }, 'scene');
  tl.to(cart, { scale: 0.3, x: -330, svgOrigin: '480 900', duration: 1.3 }, 'scene');
  tl.to(q('[data-building]'), { x: 0, opacity: 1, duration: 1.3, ease: 'power3.out' }, 'scene+=0.2');
  tl.fromTo(q('[data-crew]'), { x: -140 }, { x: 0, opacity: 1, duration: 0.8, ease: 'power3.out', immediateRender: false }, 'scene+=0.7');

  tl.addLabel('reach', '+=0.1');
  tl.to(crew.tip, { ...brushAt(...FRAME_PASS[0]), duration: 1.2, ease: 'power2.inOut' }, 'reach');
  tl.to(world, { scale: 1.45, x: -20, y: 75, svgOrigin: '580 305', duration: 1.3 }, 'reach+=0.3');
  tl.to(jets, { opacity: 1, duration: 0.3 }, 'reach+=1');

  tl.addLabel('frames', '+=0.15');
  const frameStep = 0.3;
  FRAME_PASS.slice(1).forEach(([x, y], k) => {
    tl.to(crew.tip, { ...brushAt(x, y), duration: frameStep, ease: 'none' }, `frames+=${k * frameStep}`);
  });
  [['top', 0, 1], ['right', 1, 2], ['bottom', 3, 2], ['left', 5, 2]].forEach(([side, from, span]) => {
    tl.to(dirt(side), { opacity: 0, duration: span * frameStep, ease: 'none' }, `frames+=${from * frameStep}`);
  });

  tl.addLabel('glass', '+=0.3');
  const glassStep = 0.38;
  GLASS_PASS.forEach(([x, y], k) => {
    tl.to(crew.tip, { ...brushAt(x, y), duration: glassStep, ease: k ? 'none' : 'power2.inOut' }, `glass+=${k * glassStep}`);
  });
  tl.to(q('[data-grime-clip]'), { attr: { y: 379, height: 0 }, duration: GLASS_PASS.length * glassStep, ease: 'none' }, 'glass+=0.1');

  tl.addLabel('rinse', '+=0.3');
  tl.to(crew.tip, { ...brushAt(580, 238, 0.86), duration: 0.6 }, 'rinse');
  tl.to(jets, { opacity: 0, duration: 0.2 }, 'rinse+=0.2');
  tl.to(fan, { opacity: 1, duration: 0.3 }, 'rinse+=0.5');
  tl.to(sheet, { y: 340, duration: 1.6, ease: 'power1.in' }, 'rinse+=0.6');
  tl.to(fan, { opacity: 0, duration: 0.3 }, 'rinse+=1.8');
  tl.to(crew.tip, { ...brushAt(470, 520), duration: 1 }, 'rinse+=1.9');
  tl.fromTo(gleam, { x: 0 }, { x: 330, duration: 0.8, ease: 'power2.inOut', immediateRender: false }, 'rinse+=2.1');
  tl.to(sparkle, { scale: 1, rotation: 0, duration: 0.7, ease: 'back.out(2.6)' }, 'rinse+=2.4');
  tl.to({}, { duration: 0.9 });

  const steps = [...root.querySelectorAll('[data-wash-step]')];
  const beats = [
    { time: 0 },
    ...stages.map((stage) => ({ time: tl.labels[stage.id], group: 'stages', card: stage.card })),
    { time: tl.labels.assemble },
    ...steps.map((card) => ({ time: tl.labels[card.dataset.washStep], group: 'wash', card })),
  ];
  let current = -1;
  const sync = () => {
    crew.render();
    showReading();
    const index = beats.findLastIndex((beat) => beat.time <= tl.time() + 1e-3);
    if (index === current) return;
    current = index;
    const now = beats[index];
    beats.forEach((beat, i) => {
      if (!beat.card) return;
      beat.card.classList.toggle('is-shown', beat.group === now.group && i <= index);
      beat.card.classList.toggle('is-active', i === index);
    });
    stages.forEach((stage, i) => balloons[i].classList.toggle('is-active', stage.card === now.card));
    root.dataset.beat = now.group || 'none';
  };
  tl.eventCallback('onUpdate', sync);
  sync();

  ScrollTrigger.create({
    trigger: $('[data-wash-pin]'),
    start: 'top top',
    end: () => `+=${Math.round(tl.duration() * window.innerHeight * SCROLL_PER_UNIT)}`,
    pin: true,
    scrub: 0.6,
    anticipatePin: 1,
    animation: tl,
    onRefresh: () => layoutLeaders(svg, overlay, stages, leaders),
  });
  layoutLeaders(svg, overlay, stages, leaders);
  // Safari often lays out before web fonts and images land; re-measure once they do.
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
}

const root = document.querySelector('[data-wash]');
if (root) init(root);
