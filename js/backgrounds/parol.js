// Parol: capiz star lanterns hung on sagging wires, lit from inside.
// Every pane is pre-rendered once per layout; a frame only composites sprites.

const MAX_DPR = 1.5;
const SEED = 1231;
const STATIC_TIME = 2.4;
const TAU = Math.PI * 2;
const ARM_ANGLE = TAU / 5;
const HALF_ARM = ARM_ANGLE / 2;

const COLORS = {
  cream: '#f3e4c1',
  amber: '#f0a63a',
  red: '#d2452f',
  green: '#3f8f5b',
  magenta: '#c2407a',
};
const NIGHT = '#0b1a1e';
const UNLIT = '#4a2a12';
const METAL = '#17120d';
const BRASS = '#9a7440';
const WIRE = '#4a4436';
const HOT = '#fff3cf';

// Lantern proportions, as fractions of the ring radius.
const HUB = 0.15;
const SPINE_START = 0.4;
const VALLEY = 0.4;
const RING_INNER = 0.84;
const SCALLOP = 0.1;
const RING_PANES_PER_ARM = 4;
const ARM_CUTS = [0, 0.36, 0.68, 1];
const SPRITE_HALF = 1.18;
const TASSEL_LENGTH = 0.85;
const TASSEL_WIDTH = 0.36;

// Panes are grouped into five channels that chase around the star, plus the hub.
const HUB_CHANNEL = 5;
const CHANNEL_COUNT = 6;
const CHASE_SECONDS = 9;
const MIN_LIGHT = 0.25;

const SWAY_PX = 9;
const MAX_SWAY = 0.045;
const BULB_SPACING = 0.034;
const GLOW_REACH = 2;

const { cream, amber, red, green, magenta } = COLORS;
// Designs without gap colours stay open between the star and the ring.
const DESIGNS = {
  classic: { hub: cream, inner: amber, arm: [red, red, amber], ring: [amber, cream], tassel: [red, amber] },
  leaf: { hub: amber, inner: cream, arm: [amber, cream, red], gap: [green, green], ring: [green, cream], tassel: [green, cream] },
  pearl: { hub: amber, inner: red, arm: [cream, cream, amber], ring: [red, cream], tassel: [cream, red] },
  fiesta: { hub: amber, inner: cream, arm: [magenta, amber, cream], ring: [amber, red], tassel: [magenta, amber] },
};

// Wires: [x1, x2, sag]; lanterns: x and y are fractions of the viewport, r of the layout unit.
const LANDSCAPE = {
  unit: (w, h) => Math.min(h, w * 0.5625),
  wires: [[-0.03, 0.34, 0.075], [0.34, 0.66, 0.06], [0.66, 1.03, 0.075]],
  lanterns: [
    { x: 0.037, y: 0.3, r: 0.057, design: 'pearl' },
    { x: 0.115, y: 0.42, r: 0.076, design: 'leaf', scallops: true },
    { x: 0.071, y: 0.73, r: 0.104, design: 'classic', scallops: true },
    { x: 0.215, y: 0.135, r: 0.056, design: 'classic' },
    { x: 0.325, y: 0.085, r: 0.04, design: 'fiesta' },
    { x: 0.45, y: 0.138, r: 0.058, design: 'pearl' },
    { x: 0.565, y: 0.105, r: 0.044, design: 'leaf' },
    { x: 0.685, y: 0.09, r: 0.04, design: 'classic' },
    { x: 0.785, y: 0.138, r: 0.056, design: 'fiesta' },
    { x: 0.885, y: 0.32, r: 0.07, design: 'classic', scallops: true },
    { x: 0.96, y: 0.47, r: 0.061, design: 'leaf' },
    { x: 0.924, y: 0.76, r: 0.096, design: 'pearl', scallops: true },
  ],
};
const PORTRAIT = {
  unit: (w, h) => Math.min(w, h * 0.5),
  wires: [[-0.05, 0.52, 0.04], [0.52, 1.05, 0.045]],
  lanterns: [
    { x: 0.075, y: 0.38, r: 0.06, design: 'leaf' },
    { x: 0.21, y: 0.105, r: 0.1, design: 'classic' },
    { x: 0.5, y: 0.14, r: 0.12, design: 'pearl', scallops: true },
    { x: 0.8, y: 0.11, r: 0.095, design: 'fiesta' },
    { x: 0.925, y: 0.5, r: 0.06, design: 'classic' },
  ],
};

function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function mix(hexA, hexB, amount) {
  const channel = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const parts = [0, 1, 2].map((i) =>
    Math.round(channel(hexA, i) * (1 - amount) + channel(hexB, i) * amount));
  return '#' + parts.map((v) => v.toString(16).padStart(2, '0')).join('');
}

const polar = (radius, angle) => [Math.cos(angle) * radius, Math.sin(angle) * radius];
const between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function arcPoints(radius, from, to, steps = 5) {
  return Array.from({ length: steps + 1 }, (_, i) =>
    polar(radius, from + ((to - from) * i) / steps));
}

function armPanes(arm, design) {
  const angle = -Math.PI / 2 + arm * ARM_ANGLE;
  const tip = polar(RING_INNER, angle);
  const spine = polar(SPINE_START, angle);
  const panes = [];
  for (const side of [-1, 1]) {
    const valley = polar(VALLEY, angle + side * HALF_ARM);
    const shade = side > 0 ? 0.16 : 0;
    panes.push({
      channel: arm, color: design.inner, shade,
      points: [polar(HUB, angle), spine, valley, polar(HUB, angle + side * HALF_ARM)],
    });
    design.arm.forEach((color, i) => {
      const [from, to] = [ARM_CUTS[i], ARM_CUTS[i + 1]];
      panes.push({
        channel: arm, color, shade,
        points: [between(spine, tip, from), between(spine, tip, to), between(valley, tip, to), between(valley, tip, from)],
      });
    });
  }
  return panes;
}

function gapPanes(arm, design) {
  if (!design.gap) return [];
  const angle = -Math.PI / 2 + arm * ARM_ANGLE;
  const channel = (arm + 2) % 5;
  return [-1, 1].flatMap((side) => {
    const valleyAngle = angle + side * HALF_ARM;
    const valley = polar(VALLEY, valleyAngle);
    const edgeMid = between(valley, polar(RING_INNER, angle), 0.5);
    const axisMid = polar((VALLEY + RING_INNER) / 2, valleyAngle);
    return [
      { channel, color: design.gap[0], shade: 0.3, points: [valley, edgeMid, axisMid] },
      { channel, color: design.gap[1], shade: 0.38, points: [edgeMid, ...arcPoints(RING_INNER, angle, valleyAngle), axisMid] },
    ];
  });
}

function ringPanes(arm, design, scallops) {
  const step = ARM_ANGLE / RING_PANES_PER_ARM;
  const start = -Math.PI / 2 + arm * ARM_ANGLE - HALF_ARM;
  const channel = (arm + 3) % 5;
  const panes = [];
  for (let i = 0; i < RING_PANES_PER_ARM; i++) {
    const [from, to] = [start + i * step, start + (i + 1) * step];
    const color = design.ring[i % 2];
    panes.push({ channel, color, shade: 0.08, points: [...arcPoints(RING_INNER, from, to), ...arcPoints(1, to, from)] });
    if (!scallops) continue;
    const petal = Array.from({ length: 9 }, (_, k) =>
      polar(1 + Math.sin((k / 8) * Math.PI) * SCALLOP, from + (step * k) / 8));
    panes.push({ channel, color: design.ring[(i + 1) % 2], shade: 0.05, points: petal });
  }
  return panes;
}

function buildPanes(design, scallops, random) {
  const hub = { channel: HUB_CHANNEL, color: design.hub, shade: 0, points: arcPoints(HUB, 0, TAU, 20) };
  const panes = [0, 1, 2, 3, 4].flatMap((arm) => [
    ...gapPanes(arm, design), ...armPanes(arm, design), ...ringPanes(arm, design, scallops),
  ]);
  return [...panes, hub].map((pane) => ({ ...pane, shade: pane.shade + random() * 0.12 }));
}

// A canvas whose drawing origin and scale are set by the caller, in CSS pixels.
function createSprite(width, height, dpr, originX, originY, draw) {
  const image = document.createElement('canvas');
  image.width = Math.ceil(width * dpr);
  image.height = Math.ceil(height * dpr);
  const ctx = image.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.translate(originX, originY);
  draw(ctx);
  return { image, width: image.width / dpr, height: image.height / dpr, originX, originY };
}

function drawSprite(ctx, sprite, scale = 1) {
  ctx.drawImage(sprite.image, -sprite.originX * scale, -sprite.originY * scale, sprite.width * scale, sprite.height * scale);
}

function tracePane(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
}

function fillHotspot(ctx, points) {
  const sum = points.reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]);
  const centre = [sum[0] / points.length, sum[1] / points.length];
  tracePane(ctx, points.map((p) => between(centre, p, 0.55)));
  ctx.globalAlpha = 0.26;
  ctx.fillStyle = HOT;
  ctx.fill();
  ctx.globalAlpha = 1;
}

function leadingWidth(radius) {
  return Math.max(1.1, radius * 0.024) / radius;
}

function lanternSprite(radius, dpr, draw) {
  const half = radius * SPRITE_HALF;
  return createSprite(half * 2, half * 2, dpr, half, half, (ctx) => {
    ctx.scale(radius, radius);
    ctx.lineJoin = 'round';
    ctx.lineWidth = leadingWidth(radius);
    draw(ctx);
  });
}

function drawUnlitLantern(ctx, panes, radius) {
  for (const pane of panes) {
    tracePane(ctx, pane.points);
    ctx.fillStyle = mix(pane.color, UNLIT, 0.52 + pane.shade * 0.5);
    ctx.fill();
    ctx.strokeStyle = METAL;
    ctx.stroke();
  }
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = leadingWidth(radius) * 1.3;
  for (const ring of [1, HUB]) {
    ctx.beginPath();
    ctx.arc(0, 0, ring, 0, TAU);
    ctx.stroke();
  }
}

function drawLitPanes(ctx, panes) {
  for (const pane of panes) {
    tracePane(ctx, pane.points);
    ctx.fillStyle = mix(pane.color, METAL, pane.shade);
    ctx.fill();
    fillHotspot(ctx, pane.points);
  }
  ctx.globalCompositeOperation = 'source-atop';
  const lamp = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.8);
  lamp.addColorStop(0, 'rgba(255, 240, 196, 0.6)');
  lamp.addColorStop(1, 'rgba(255, 214, 130, 0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(-2, -2, 4, 4);

  // Cut the leading out so the dark metal of the unlit sprite stays visible.
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineWidth *= 1.15;
  for (const pane of panes) {
    tracePane(ctx, pane.points);
    ctx.stroke();
  }
}

function drawTassel(ctx, radius, [main, accent]) {
  const strands = 11;
  const length = TASSEL_LENGTH * radius;
  const width = TASSEL_WIDTH * radius;
  const knot = length * 0.2;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1, radius * 0.028);
  ctx.strokeStyle = BRASS;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, knot);
  ctx.stroke();
  for (let i = 0; i < strands; i++) {
    const spread = i / (strands - 1) - 0.5;
    ctx.strokeStyle = mix(i % 3 === 1 ? accent : main, NIGHT, 0.2 + Math.abs(spread) * 0.5);
    ctx.beginPath();
    ctx.moveTo(spread * width * 0.25, knot);
    ctx.quadraticCurveTo(spread * width * 0.7, length * 0.45, spread * width * 0.8, length * (0.96 - Math.abs(spread) * 0.16));
    ctx.stroke();
  }
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(0, knot, radius * 0.06, 0, TAU);
  ctx.fill();
}

function createGlow(radius, dpr, stops) {
  return createSprite(radius * 2, radius * 2, dpr, radius, radius, (ctx) => {
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
    ctx.fillStyle = gradient;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  });
}

function createBulb(color, size, dpr) {
  const reach = size * 4;
  return createSprite(reach * 2, reach * 2, dpr, reach, reach, (ctx) => {
    const halo = ctx.createRadialGradient(0, 0, size * 0.5, 0, 0, reach);
    halo.addColorStop(0, color + '66');
    halo.addColorStop(1, color + '00');
    ctx.fillStyle = halo;
    ctx.fillRect(-reach, -reach, reach * 2, reach * 2);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.8, size * 1.15, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = HOT;
    ctx.beginPath();
    ctx.ellipse(0, size * 0.1, size * 0.35, size * 0.6, 0, 0, TAU);
    ctx.fill();
  });
}

function wirePoint([x1, x2, sag], t) {
  return [x1 + (x2 - x1) * t, -0.006 + sag * 4 * t * (1 - t)];
}

function wireHeightAt(wires, x) {
  const wire = wires.find(([x1, x2]) => x >= x1 && x <= x2);
  return wirePoint(wire, (x - wire[0]) / (wire[1] - wire[0]))[1];
}

function buildLantern(spec, plan, view, random) {
  const { width, height, dpr } = view;
  const radius = spec.r * plan.unit(width, height);
  const design = DESIGNS[spec.design];
  const panes = buildPanes(design, spec.scallops, random);
  const anchorY = wireHeightAt(plan.wires, spec.x) * height;
  const length = spec.y * height - anchorY;
  const tasselWidth = TASSEL_WIDTH * radius * 1.2;
  return {
    x: spec.x * width,
    anchorY,
    length,
    radius,
    top: spec.scallops ? radius * (1 + SCALLOP) : radius,
    unlit: lanternSprite(radius, dpr, (ctx) => drawUnlitLantern(ctx, panes, radius)),
    lit: Array.from({ length: CHANNEL_COUNT }, (_, channel) =>
      lanternSprite(radius, dpr, (ctx) => drawLitPanes(ctx, panes.filter((p) => p.channel === channel)))),
    tassel: createSprite(tasselWidth, radius * (TASSEL_LENGTH + 0.05), dpr, tasselWidth / 2, 0,
      (ctx) => drawTassel(ctx, radius, design.tassel)),
    sway: Math.min(MAX_SWAY, SWAY_PX / length),
    swaySpeed: TAU / (5 + 4 * (length / height) + random()),
    phase: random() * TAU,
    chaseOffset: random(),
    chaseDirection: random() < 0.5 ? -1 : 1,
  };
}

function buildBulbs(plan, view, sprites, random) {
  return plan.wires.flatMap((wire) => {
    const spacing = BULB_SPACING * Math.max(1, 900 / view.width);
    const count = Math.round((wire[1] - wire[0]) / spacing);
    return Array.from({ length: count - 1 }, (_, i) => {
      const [x, y] = wirePoint(wire, (i + 1) / count);
      return { x: x * view.width, y: y * view.height, sprite: sprites[i % sprites.length], phase: random() * TAU };
    });
  });
}

function buildWireLayer(plan, view, bulbs, bulbSize) {
  const bandHeight = view.height * 0.12;
  return createSprite(view.width, bandHeight, view.dpr, 0, 0, (ctx) => {
    ctx.strokeStyle = WIRE;
    ctx.lineWidth = Math.max(1.2, bulbSize * 0.35);
    ctx.beginPath();
    for (const wire of plan.wires) {
      for (let i = 0; i <= 40; i++) {
        const [x, y] = wirePoint(wire, i / 40);
        ctx[i ? 'lineTo' : 'moveTo'](x * view.width, y * view.height);
      }
    }
    ctx.stroke();
    ctx.fillStyle = WIRE;
    for (const bulb of bulbs) {
      ctx.fillRect(bulb.x - bulbSize * 0.45, bulb.y - bulbSize * 0.2, bulbSize * 0.9, bulbSize * 1.2);
    }
  });
}

function buildScene(view) {
  const { width, height, dpr } = view;
  const random = createRandom(SEED);
  const plan = width >= height ? LANDSCAPE : PORTRAIT;
  const bulbSize = Math.max(2.6, plan.unit(width, height) * 0.0046);
  const bulbSprites = [amber, cream, red, cream].map((color) => createBulb(color, bulbSize, dpr));
  const bulbs = buildBulbs(plan, view, bulbSprites, random);
  return {
    bulbs,
    bulbDrop: bulbSize * 1.9,
    wires: buildWireLayer(plan, view, bulbs, bulbSize),
    lanterns: plan.lanterns.map((spec) => buildLantern(spec, plan, view, random)),
    glow: createGlow(128, 1, [[0, 'rgba(240, 166, 58, 0.42)'], [0.45, 'rgba(240, 150, 58, 0.17)'], [1, 'rgba(240, 150, 58, 0)']]),
  };
}

function channelLight(lantern, channel, time) {
  const turn = time / CHASE_SECONDS + lantern.chaseOffset;
  if (channel === HUB_CHANNEL) return 0.82 + 0.18 * Math.sin(turn * TAU);
  const wave = 0.5 + 0.5 * Math.cos((turn - (lantern.chaseDirection * channel) / 5) * TAU);
  return MIN_LIGHT + (1 - MIN_LIGHT) * wave;
}

function drawLantern(ctx, lantern, glow, time) {
  const { radius, length } = lantern;
  const swing = time * lantern.swaySpeed + lantern.phase;
  const angle = lantern.sway * Math.sin(swing);
  const tasselAngle = -angle + lantern.sway * 1.6 * Math.sin(swing - 0.9);

  ctx.save();
  ctx.translate(lantern.x, lantern.anchorY);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, length - lantern.top);
  ctx.stroke();

  ctx.translate(0, length);
  drawSprite(ctx, glow, (radius * GLOW_REACH) / glow.originX);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * Math.sin(HALF_ARM) * lantern.top, Math.cos(HALF_ARM) * lantern.top);
    ctx.rotate(tasselAngle);
    drawSprite(ctx, lantern.tassel);
    ctx.restore();
  }
  drawSprite(ctx, lantern.unlit);
  lantern.lit.forEach((sprite, channel) => {
    ctx.globalAlpha = channelLight(lantern, channel, time);
    drawSprite(ctx, sprite);
  });
  ctx.restore();
}

function drawScene(ctx, scene, view, time) {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.width, view.height);
  drawSprite(ctx, scene.wires);
  for (const bulb of scene.bulbs) {
    ctx.save();
    ctx.globalAlpha = 0.72 + 0.28 * Math.sin(time * 0.7 + bulb.phase);
    ctx.translate(bulb.x, bulb.y + scene.bulbDrop);
    drawSprite(ctx, bulb.sprite);
    ctx.restore();
  }
  ctx.strokeStyle = WIRE;
  ctx.lineWidth = 1.4;
  for (const lantern of scene.lanterns) drawLantern(ctx, lantern, scene.glow, time);
}

export function createParol(canvas) {
  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let running = false;
  let frameId = 0;
  let view = null;
  let scene = null;
  let time = STATIC_TIME;

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    view = { width: window.innerWidth, height: window.innerHeight, dpr };
    canvas.width = Math.round(view.width * dpr);
    canvas.height = Math.round(view.height * dpr);
    scene = buildScene(view);
    drawScene(ctx, scene, view, time);
  }

  function tick(now) {
    time = now / 1000;
    drawScene(ctx, scene, view, time);
    frameId = requestAnimationFrame(tick);
  }

  function start() {
    if (running) return;
    running = true;
    window.addEventListener('resize', layout);
    layout();
    if (!reducedMotion.matches) frameId = requestAnimationFrame(tick);
  }

  function stop() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(frameId);
    window.removeEventListener('resize', layout);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    scene = null;
  }

  return { start, stop };
}
