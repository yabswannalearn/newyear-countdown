// Deco: gilded linework in the manner of Manila's Metropolitan Theater (1931).
// One quadrant is drawn once and mirrored, so the symmetry is exact to the pixel.
// All coordinates are device pixels, which keeps the frame lines crisp.

const MAX_DPR = 1.5;
const MAX_FRAME_SECONDS = 0.05;
const STATIC_TIME = 2.7;
const TAU = Math.PI * 2;
const QUARTER = Math.PI / 2;

const BRONZE = '#7a5a22';
const GOLD = '#c9973f';
const PALE = '#f3dca0';
const JADE = '#2f6b5a';

// Line widths at a layout unit of 1080 pixels.
const HAIR = 1.2;
const MEDIUM = 2;
const STRONG = 3.6;

// Sizes are fractions of the layout unit.
const LANDSCAPE = {
  unit: (w, h) => Math.min(h, w * 0.5625),
  margin: 0.027, band: 0.031, corner: 0.238, crest: 0.083, boss: 0.042,
  leaf: 0.38, leafDepth: 0.042, bird: 0.13, birdOnSide: true, scale: 0.07,
};
const PORTRAIT = {
  unit: (w, h) => Math.min(w, h * 0.5),
  margin: 0.032, band: 0.036, corner: 0.275, crest: 0.105, boss: 0.05,
  leaf: 0, leafDepth: 0, bird: 0.19, birdOnSide: false, scale: 0.12,
};
const FRAME_CLEARANCE = 0.013;
const FRAME_LINE_GAP = 0.0075;

// Anahaw fan, as fractions of its radius.
const SUN_ARCS = [0.07, 0.115, 0.16];
const INNER_LEAF = { from: 0.16, notch: 0.33, tip: 0.43 };
const JADE_RING = [0.47, 0.54];
const OUTER_LEAF = { from: 0.54, notch: 0.77, tip: 0.92 };
const RIM_ARCS = [0.965, 1];
const HATCH_SPACING = 4;
const MAX_HATCHES = 4;

// Bird of paradise: angle from its mirror axis, length and width of each blade.
const BIRD_CREST = [[1.34, 0.8, 0.07], [1.03, 0.96, 0.075], [0.72, 0.92, 0.075]];
const BIRD_BEAK = [0.2, 1, 0.085];
const BLADE_BELLY = 0.55;

const LEAF_RIBS = 20;
const LEAF_LOBE = 4;
const LEAF_SLANT = 0.75;

const PATTERN_ALPHA = 0.05;

const SWEEP_SECONDS = 9;
const SWEEP_TRAVEL = 0.8;
const SWEEP_ANGLE = 0.42;
const SWEEP_HALF_WIDTH = 0.17;
const RAY_SECONDS = 9;
const RAY_SPREAD = 0.6;

const polar = (radius, angle) => [Math.cos(angle) * radius, Math.sin(angle) * radius];
const between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const snap = (value, width) => Math.round(value - width / 2) + width / 2;

function createCanvas(width, height) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  return image;
}

function trace(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
}

// A light pen records only where the lines are; the moving light uses that as a mask.
function createPen(ctx, unit, isLight) {
  const weight = (size, min) => Math.max(min, Math.round((size * unit) / 1080));
  const stroke = (width, color) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = isLight ? PALE : color;
    ctx.stroke();
  };
  return {
    ctx,
    hair: weight(HAIR, 1),
    medium: weight(MEDIUM, 1),
    strong: weight(STRONG, 2),
    line(points, width, color) {
      trace(ctx, points);
      stroke(width, color);
    },
    arc(radius, from, to, width, color) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, from, to);
      stroke(width, color);
    },
    fill(points, color) {
      if (isLight) return;
      trace(ctx, points);
      ctx.fillStyle = color;
      ctx.fill();
    },
    dot([x, y], radius, color) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fillStyle = isLight ? PALE : color;
      ctx.fill();
    },
  };
}

function withTransform(ctx, matrix, draw) {
  ctx.save();
  ctx.transform(...matrix);
  draw();
  ctx.restore();
}

function measure(view) {
  const plan = view.width >= view.height ? LANDSCAPE : PORTRAIT;
  const unit = plan.unit(view.width, view.height);
  const margin = Math.round(plan.margin * unit);
  const clearance = FRAME_CLEARANCE * unit;
  return {
    plan,
    unit,
    margin,
    centreX: view.width / 2,
    centreY: view.height / 2,
    bandEnd: margin + plan.band * unit,
    corner: plan.corner * unit,
    crest: plan.crest * unit,
    boss: plan.boss * unit,
    cornerStep: plan.corner * unit + clearance,
    crestStep: plan.crest * unit + clearance,
    bossStep: plan.boss * unit + clearance,
  };
}

// Inner frame of one quadrant, from the top centre to the left centre. It steps
// around the crest, the corner fan and the side boss; offset moves it inwards.
function steppedFrame(size, offset, width) {
  const { margin, centreX, centreY, bandEnd, cornerStep, crestStep, bossStep } = size;
  const [half, wide] = [Math.sin(Math.PI / 6), Math.cos(Math.PI / 6)];
  const diagonal = Math.SQRT1_2;
  const points = [
    [centreX - crestStep * diagonal - offset, margin + crestStep + offset],
    [centreX - crestStep * diagonal - offset, margin + crestStep * diagonal + offset],
    [centreX - crestStep - offset, margin + crestStep * diagonal + offset],
    [centreX - crestStep - offset, bandEnd + offset],
    [margin + cornerStep + offset, bandEnd + offset],
    [margin + cornerStep + offset, margin + cornerStep * half + offset],
    [margin + cornerStep * wide + offset, margin + cornerStep * half + offset],
    [margin + cornerStep * wide + offset, margin + cornerStep * wide + offset],
    [margin + cornerStep * half + offset, margin + cornerStep * wide + offset],
    [margin + cornerStep * half + offset, margin + cornerStep + offset],
    [bandEnd + offset, margin + cornerStep + offset],
    [bandEnd + offset, centreY - bossStep - offset],
    [margin + bossStep + offset, centreY - bossStep - offset],
  ].map(([x, y]) => [snap(x, width), snap(y, width)]);
  return [[centreX, points[0][1]], ...points, [points[points.length - 1][0], centreY]];
}

function drawFrame(pen, size) {
  const { margin, centreX, centreY, unit } = size;
  const gap = FRAME_LINE_GAP * unit;
  const rectangle = (inset, width, color) => {
    const edge = snap(inset, width);
    pen.line([[centreX, edge], [edge, edge], [edge, centreY]], width, color);
  };
  rectangle(margin - gap * 1.2, pen.hair, BRONZE);
  rectangle(margin, pen.strong, GOLD);
  rectangle(margin + gap, pen.hair, GOLD);
  pen.line(steppedFrame(size, 0, pen.medium), pen.medium, GOLD);
  pen.line(steppedFrame(size, gap, pen.hair), pen.hair, BRONZE);
}

function leafBlade(tier, radius, from, to) {
  return [
    polar(tier.from * radius, from),
    polar(tier.notch * radius, from),
    polar(tier.tip * radius, (from + to) / 2),
    polar(tier.notch * radius, to),
    polar(tier.from * radius, to),
  ];
}

// Engraved shading: fine lines that converge on one half of a pleat.
function drawHatching(pen, blade, side) {
  const [startA, notchA, tip, notchB, startB] = blade;
  const [start, notch] = side < 0 ? [startA, notchA] : [startB, notchB];
  const root = between(startA, startB, 0.5);
  const halfWidth = Math.hypot(notchA[0] - notchB[0], notchA[1] - notchB[1]) / 2;
  const count = Math.min(MAX_HATCHES, Math.floor(halfWidth / (HATCH_SPACING * pen.hair)) - 1);
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    pen.line([between(root, start, t), between(tip, notch, t)], pen.hair, BRONZE);
  }
}

function drawLeafTier(pen, tier, radius, step, count, width) {
  for (let i = 0; i < count; i++) {
    const blade = leafBlade(tier, radius, i * step, (i + 1) * step);
    const middle = (i + 0.5) * step;
    pen.fill(blade, BRONZE + '3a');
    if (middle < QUARTER / 2 + 0.01) drawHatching(pen, blade, -1);
    if (middle > QUARTER / 2 - 0.01) drawHatching(pen, blade, 1);
    pen.line([polar(tier.from * radius, middle), blade[2]], pen.hair, GOLD);
    pen.line(blade, width, GOLD);
  }
}

function drawJadeRing(pen, radius, step, count) {
  const [inner, outer] = JADE_RING.map((r) => r * radius);
  for (let i = 0; i < count; i++) {
    const middle = (i + 0.5) * step;
    pen.fill([
      polar(inner, middle), polar((inner + outer) / 2, middle + step * 0.36),
      polar(outer, middle), polar((inner + outer) / 2, middle - step * 0.36),
    ], JADE);
  }
  for (const ring of [inner, outer]) pen.arc(ring, 0, QUARTER, pen.hair, GOLD);
}

// A quarter of an anahaw palm leaf. With overhang, the last pleat straddles the
// mirror line so that the finished half fan has a pleat on its axis.
function drawAnahaw(pen, radius, outerCount, innerCount, overhang) {
  const outerStep = QUARTER / (outerCount - overhang);
  const innerStep = QUARTER / (innerCount - overhang);
  pen.fill([[0, 0], ...[0, 1, 2, 3, 4, 5, 6].map((i) => polar(SUN_ARCS[2] * radius, (i / 6) * QUARTER))], GOLD + '55');
  for (const arc of SUN_ARCS) pen.arc(arc * radius, 0, QUARTER, pen.hair, PALE);
  drawLeafTier(pen, INNER_LEAF, radius, innerStep, innerCount, pen.hair);
  drawJadeRing(pen, radius, outerStep, outerCount);
  drawLeafTier(pen, OUTER_LEAF, radius, outerStep, outerCount, pen.medium);
  for (let i = 1; i < outerCount; i++) {
    const tip = polar(radius * 0.9, i * outerStep);
    pen.line([polar(OUTER_LEAF.notch * radius, i * outerStep), tip], pen.hair, BRONZE);
    pen.dot(tip, pen.hair * 1.6, PALE);
  }
  pen.arc(RIM_ARCS[0] * radius, 0, QUARTER, pen.medium, GOLD);
  pen.arc(RIM_ARCS[1] * radius, 0, QUARTER, pen.hair, BRONZE);
}

// A row of small scallops with their flat side on the outer frame line.
function drawScallopRow(pen, from, to, base, depth) {
  const count = Math.round((to - from) / (depth * 2));
  if (count < 1) return;
  const radius = (to - from) / count / 2;
  for (let i = 0; i < count; i++) {
    withTransform(pen.ctx, [1, 0, 0, depth / radius, from + radius * (2 * i + 1), base], () => {
      pen.arc(radius, 0, Math.PI, pen.hair, GOLD);
      pen.arc(radius * 0.62, 0, Math.PI, pen.hair, BRONZE);
      for (let ray = 1; ray < 6; ray++) {
        const angle = (ray / 6) * Math.PI;
        pen.line([polar(radius * 0.62, angle), polar(radius, angle)], pen.hair, BRONZE);
      }
      pen.fill([[-radius * 0.3, 0], [0, radius * 0.34], [radius * 0.3, 0]], JADE);
    });
  }
}

// Half a banana leaf hanging from the frame line, torn along its veins.
function drawBananaLeaf(pen, root, base, length, depth) {
  const rib = (i) => [root - (i / LEAF_RIBS) * length, base];
  const edge = (i) => {
    const reach = depth * Math.sin(Math.PI * Math.pow(i / LEAF_RIBS, 0.8));
    return [rib(i)[0] - reach * LEAF_SLANT, base + reach];
  };
  for (let start = 0; start < LEAF_RIBS; start += LEAF_LOBE) {
    const end = start + LEAF_LOBE;
    const rim = [between(rib(start), edge(start), 0.6)];
    for (let i = start + 0.5; i < end; i++) rim.push(edge(i));
    rim.push(between(rib(end), edge(end), 0.6));
    pen.fill([rib(start), ...rim, rib(end)], (start / LEAF_LOBE) % 2 ? JADE + '99' : BRONZE + '40');
    for (let i = start + 0.5; i < end; i++) pen.line([rib(i), edge(i)], pen.hair, BRONZE);
    pen.line(rim, pen.medium, GOLD);
    pen.line([rib(end), rim[rim.length - 1]], pen.hair, GOLD);
  }
  pen.line([rib(0), rib(LEAF_RIBS + 1)], pen.medium, GOLD);
}

function drawBirdBlade(pen, root, size, [angle, reach, girth], color) {
  const along = polar(reach * size, angle);
  const across = polar(girth * size, angle + QUARTER);
  const tip = [root[0] + along[0], root[1] + along[1]];
  const belly = between(root, tip, BLADE_BELLY);
  const blade = [root, [belly[0] + across[0], belly[1] + across[1]], tip, [belly[0] - across[0], belly[1] - across[1]], root];
  pen.fill(blade, color);
  pen.line([root, tip], pen.hair, BRONZE);
  pen.line(blade, pen.medium, GOLD);
  pen.dot(tip, pen.hair * 1.6, PALE);
}

// Local x runs along the mirror axis, local y away from it.
function drawBirdOfParadise(pen, size) {
  for (const blade of BIRD_CREST) drawBirdBlade(pen, [0, 0], size, blade, GOLD + '2e');
  drawBirdBlade(pen, [0, 0], size, BIRD_BEAK, JADE);
  pen.fill([[0, 0], ...[0, 1, 2, 3, 4].map((i) => polar(size * 0.15, (i / 4) * QUARTER))], BRONZE);
  pen.arc(size * 0.15, 0, QUARTER, pen.medium, GOLD);
  pen.arc(size * 0.09, 0, QUARTER, pen.hair, PALE);
}

function drawQuadrant(pen, size) {
  const { ctx } = pen;
  const { plan, unit, margin, centreX, centreY, bandEnd } = size;
  const gap = FRAME_LINE_GAP * unit;
  const bandStart = margin + gap;
  const bandDepth = (bandEnd - bandStart) * 0.82;
  const rowStart = margin + size.cornerStep;

  drawScallopRow(pen, rowStart, centreX - size.crestStep, bandStart, bandDepth);
  withTransform(ctx, [0, 1, 1, 0, 0, 0], () =>
    drawScallopRow(pen, rowStart, centreY - size.bossStep, bandStart, bandDepth));

  withTransform(ctx, [1, 0, 0, 1, margin, margin], () => drawAnahaw(pen, size.corner, 9, 5, 0));
  withTransform(ctx, [-1, 0, 0, 1, centreX, margin], () => drawAnahaw(pen, size.crest, 5, 3, 0.5));
  withTransform(ctx, [0, -1, 1, 0, margin, centreY], () => drawAnahaw(pen, size.boss, 3, 2, 0.5));

  const leafRoot = centreX - size.crestStep - gap;
  const leafBase = snap(bandEnd + gap, pen.medium);
  const leafLength = Math.min(plan.leaf * unit, (leafRoot - rowStart) * 0.8);
  if (leafLength > 0) drawBananaLeaf(pen, leafRoot, leafBase, leafLength, plan.leafDepth * unit);

  const birdAxis = plan.birdOnSide
    ? [1, 0, 0, -1, margin + size.bossStep + gap, centreY]
    : [0, 1, -1, 0, centreX, margin + size.crestStep + gap];
  withTransform(ctx, birdAxis, () => drawBirdOfParadise(pen, plan.bird * unit));

  drawFrame(pen, size);
}

function eachMirror(view, draw) {
  for (const flipY of [false, true]) {
    for (const flipX of [false, true]) {
      draw([flipX ? -1 : 1, 0, 0, flipY ? -1 : 1, flipX ? view.width : 0, flipY ? view.height : 0], flipX, flipY);
    }
  }
}

function clipToInnerFrame(ctx, view, size) {
  const quadrant = steppedFrame(size, FRAME_LINE_GAP * size.unit * 2, 1);
  const lower = quadrant.map(([x, y]) => [x, view.height - y]).reverse();
  const left = [...quadrant, ...lower];
  const right = left.map(([x, y]) => [view.width - x, y]).reverse();
  trace(ctx, [...left, ...right]);
  ctx.clip();
}

// Faint field of palm-leaf scales behind the text.
function drawScalePattern(pen, view, size) {
  const { ctx } = pen;
  const radius = size.plan.scale * size.unit;
  const columns = Math.ceil(view.width / radius / 4) + 1;
  ctx.save();
  clipToInnerFrame(ctx, view, size);
  ctx.globalAlpha = PATTERN_ALPHA;
  for (let row = 0; row * radius < view.height + radius; row++) {
    for (let column = -columns; column <= columns; column++) {
      const x = size.centreX + (column * 2 + (row % 2)) * radius;
      withTransform(ctx, [1, 0, 0, 1, x, row * radius], () => {
        for (const ring of [1, 0.9, 0.36]) pen.arc(ring * radius, Math.PI, TAU, pen.hair, GOLD);
        for (let rib = 1; rib < 8; rib++) {
          const angle = Math.PI + (rib / 8) * Math.PI;
          pen.line([polar(radius * 0.36, angle), polar(radius * 0.9, angle)], pen.hair, GOLD);
        }
      });
    }
  }
  ctx.restore();
}

function buildLayer(view, size, isLight) {
  const quadrant = createCanvas(Math.ceil(view.width / 2), Math.ceil(view.height / 2));
  drawQuadrant(createPen(quadrant.getContext('2d'), size.unit, isLight), size);

  const layer = createCanvas(view.width, view.height);
  const ctx = layer.getContext('2d');
  drawScalePattern(createPen(ctx, size.unit, isLight), view, size);
  eachMirror(view, (matrix, flipX, flipY) => {
    // On odd sizes the middle row or column belongs to the unflipped side only.
    const width = flipX ? Math.floor(view.width / 2) : quadrant.width;
    const height = flipY ? Math.floor(view.height / 2) : quadrant.height;
    ctx.setTransform(...matrix);
    ctx.drawImage(quadrant, 0, 0, width, height, 0, 0, width, height);
  });
  return layer;
}

function buildScene(view) {
  const size = measure(view);
  const step = QUARTER / 9;
  return {
    margin: size.margin,
    lineWidth: Math.max(1, (MEDIUM * size.unit) / 1080),
    gilding: buildLayer(view, size, false),
    light: buildLayer(view, size, true),
    rays: Array.from({ length: 9 }, (_, i) => leafBlade(OUTER_LEAF, size.corner, i * step, (i + 1) * step)),
  };
}

function sweepGradient(ctx, view, progress) {
  const [dirX, dirY] = polar(1, SWEEP_ANGLE);
  const reach = view.width * dirX + view.height * dirY;
  const half = SWEEP_HALF_WIDTH * reach;
  const centre = -half + progress * (reach + half * 2);
  const gradient = ctx.createLinearGradient(
    dirX * (centre - half), dirY * (centre - half), dirX * (centre + half), dirY * (centre + half));
  gradient.addColorStop(0, PALE + '00');
  gradient.addColorStop(0.35, PALE + '99');
  gradient.addColorStop(0.5, PALE);
  gradient.addColorStop(0.65, PALE + '99');
  gradient.addColorStop(1, PALE + '00');
  return gradient;
}

// Paints the band of light, keeps it only where there are lines, then slides
// the gilding underneath.
function drawGilding(ctx, scene, view, time) {
  const progress = (time % SWEEP_SECONDS) / (SWEEP_SECONDS * SWEEP_TRAVEL);
  if (progress < 1) {
    ctx.fillStyle = sweepGradient(ctx, view, progress);
    ctx.fillRect(0, 0, view.width, view.height);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(scene.light, 0, 0);
    ctx.globalCompositeOperation = 'destination-over';
  }
  ctx.drawImage(scene.gilding, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
}

function rayLight(index, count, time) {
  const wave = Math.cos((time / RAY_SECONDS - (index / count) * RAY_SPREAD) * TAU);
  return Math.pow(Math.max(0, wave), 2);
}

function drawRays(ctx, scene, view, time) {
  ctx.lineWidth = scene.lineWidth;
  ctx.strokeStyle = PALE;
  ctx.fillStyle = GOLD;
  eachMirror(view, (matrix) => {
    ctx.setTransform(...matrix);
    ctx.translate(scene.margin, scene.margin);
    scene.rays.forEach((ray, i) => {
      const light = rayLight(i, scene.rays.length, time);
      if (light < 0.01) return;
      trace(ctx, ray);
      ctx.globalAlpha = light * 0.3;
      ctx.fill();
      ctx.globalAlpha = light * 0.8;
      ctx.stroke();
    });
  });
  ctx.globalAlpha = 1;
}

function drawScene(ctx, scene, view, time) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, view.width, view.height);
  drawGilding(ctx, scene, view, time);
  drawRays(ctx, scene, view, time);
}

export function createDeco(canvas) {
  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let running = false;
  let frameId = 0;
  let view = null;
  let scene = null;
  let time = STATIC_TIME;
  let previous = null;

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    view = { width: Math.round(window.innerWidth * dpr), height: Math.round(window.innerHeight * dpr) };
    canvas.width = view.width;
    canvas.height = view.height;
    scene = buildScene(view);
    drawScene(ctx, scene, view, time);
  }

  function tick(now) {
    if (previous !== null) time += Math.min((now - previous) / 1000, MAX_FRAME_SECONDS);
    previous = now;
    drawScene(ctx, scene, view, time);
    frameId = requestAnimationFrame(tick);
  }

  function start() {
    if (running) return;
    running = true;
    previous = null;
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
