// Capiz: the sliding shell windows of a bahay na bato at night, seen from inside a dark room.
// Woodwork and panes are pre-rendered once per layout; a frame only composites sprites.

const MAX_DPR = 1.5;
const MAX_STEP = 0.05;
const SEED = 1898;
const STATIC_TIME = 12;
const TAU = Math.PI * 2;

const WOOD = '#3b2115';
const WOOD_LIGHT = '#74482b';
const WOOD_DARK = '#1a0d08';
const WOOD_DEEP = '#24140d';
const SHELL = '#6b6250';
const SHELL_DARK = '#3f3a2e';
const CREAM = '#f3e4c1';
const HOT = '#ffedc2';
const AMBER = '#e59d42';
const EMBER = '#a45c26';
const PEARL_GREEN = '#8fc0a4';
const PEARL_PINK = '#dd9d98';
const TRANSOM_DIM = '#6b3f1d';

// Heights are fractions of the viewport height, panel and reveal of its width.
const LANDSCAPE = { transom: 0.136, sill: 0.892, rail: 0.03, panel: 0.136, reveal: 0.008, columns: 5, stars: 16 };
const PORTRAIT = { transom: 0.105, sill: 0.918, rail: 0.02, panel: 0.092, reveal: 0.01, columns: 2, stars: 12 };

// Callado proportions, in units of the pierced opening height.
const UNIT_HALF = 1.36;
const OPENING_HALF = 1.29;
const VOLUTE = { x: 0.82, y: 0.54, outer: 0.36, inner: 0.1, turn: TAU * 1.45 };
const TRANSOM_GLOWS = [{ seconds: 95, phase: 0.6 }, { seconds: 130, phase: 3.4 }];

// Lanterns wandering behind a panel: positions and reach are fractions of the panel size.
const LAMPS = [
  { reach: 1.05, seconds: 74, crossing: 47, phase: 0.4 },
  { reach: 0.8, seconds: 98, crossing: 61, phase: 2.7 },
  { reach: 0.62, seconds: 61, crossing: 39, phase: 4.6 },
];
const MIN_LIGHT = 0.05;
const SPILL = 2;

// Turned baluster outline: [height, half width], both from 0 to 1.
const BALUSTER = [
  [0, 0.8], [0.09, 0.8], [0.1, 0.4], [0.15, 0.62], [0.2, 0.36], [0.32, 0.44], [0.5, 0.86],
  [0.62, 1], [0.74, 0.8], [0.83, 0.36], [0.87, 0.62], [0.91, 0.4], [0.92, 0.8], [1, 0.8],
];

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

const polar = (cx, cy, radius, angle) => [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];

function createSprite(x, y, width, height, dpr, draw) {
  const image = document.createElement('canvas');
  image.width = Math.ceil(width * dpr);
  image.height = Math.ceil(height * dpr);
  const ctx = image.getContext('2d');
  ctx.scale(dpr, dpr);
  draw(ctx);
  return { image, x, y, width: image.width / dpr, height: image.height / dpr };
}

function drawSprite(ctx, sprite) {
  ctx.drawImage(sprite.image, sprite.x, sprite.y, sprite.width, sprite.height);
}

// A plank with grain streaks along its long side and a lit upper-left edge.
function drawPlank(ctx, x, y, width, height, tone, random) {
  const horizontal = width > height;
  const long = Math.max(width, height);
  const short = Math.min(width, height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.fillStyle = tone;
  ctx.fillRect(x, y, width, height);
  const streaks = Math.round((long * short) / 170);
  for (let i = 0; i < streaks; i++) {
    const along = random() * long - short;
    const across = random() * short;
    const length = short * (2 + random() * 7);
    const thickness = 0.5 + random() * 0.9;
    ctx.globalAlpha = 0.1 + random() * 0.22;
    ctx.fillStyle = random() < 0.4 ? WOOD_LIGHT : WOOD_DARK;
    if (horizontal) ctx.fillRect(x + along, y + across, length, thickness);
    else ctx.fillRect(x + across, y + along, thickness, length);
  }
  const edge = Math.max(1, short * 0.06);
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = WOOD_LIGHT;
  ctx.fillRect(x, y, horizontal ? width : edge, horizontal ? edge : height);
  ctx.fillStyle = WOOD_DARK;
  if (horizontal) ctx.fillRect(x, y + height - edge * 1.5, width, edge * 1.5);
  else ctx.fillRect(x + width - edge * 1.5, y, edge * 1.5, height);
  ctx.restore();
}

function drawPeg(ctx, x, y, radius) {
  ctx.fillStyle = WOOD_DARK;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
  ctx.fillStyle = WOOD_LIGHT;
  ctx.beginPath();
  ctx.arc(x - radius * 0.15, y - radius * 0.15, radius * 0.6, 0, TAU);
  ctx.fill();
}

// ---- Capiz panes ----

function createPane(x, y, width, height, random) {
  const angle = random() * TAU;
  const rings = [];
  for (let r = 0.22; r < 1.3; r += 0.085 + random() * 0.09) rings.push({ radius: r, strength: 0.4 + random() * 0.6 });
  return {
    x, y, width, height, rings,
    umbo: polar(x + width / 2, y + height / 2, width * 0.62, angle),
    angle,
    tone: random(),
    pearl: 0.12 + random() * 0.2,
    translucency: 0.68 + random() * 0.32,
  };
}

function drawGrowthLines(ctx, pane, dark, light) {
  const [cx, cy] = pane.umbo;
  ctx.lineWidth = Math.max(0.6, pane.width * 0.022);
  pane.rings.forEach(({ radius, strength }) => {
    [[dark, 0], [light, ctx.lineWidth]].forEach(([color, offset]) => {
      ctx.globalAlpha = strength * 0.34;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.ellipse(cx, cy, radius * pane.width + offset, radius * pane.width * 0.86 + offset, pane.angle, 0, TAU);
      ctx.stroke();
    });
  });
  ctx.globalAlpha = 1;
}

function drawPearlTint(ctx, pane, strength) {
  const cx = pane.x + pane.width / 2;
  const cy = pane.y + pane.height / 2;
  const [x1, y1] = polar(cx, cy, pane.width * 0.6, pane.angle);
  const [x2, y2] = polar(cx, cy, pane.width * 0.6, pane.angle + Math.PI);
  const sheen = ctx.createLinearGradient(x1, y1, x2, y2);
  sheen.addColorStop(0, PEARL_PINK);
  sheen.addColorStop(0.5, CREAM);
  sheen.addColorStop(1, PEARL_GREEN);
  ctx.globalAlpha = pane.pearl * strength;
  ctx.fillStyle = sheen;
  ctx.fillRect(pane.x, pane.y, pane.width, pane.height);
  ctx.globalAlpha = 1;
}

function clipPane(ctx, pane, draw) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(pane.x, pane.y, pane.width, pane.height);
  ctx.clip();
  draw();
  const rim = pane.width * 0.09;
  ctx.globalAlpha = 0.3;
  ctx.strokeStyle = WOOD_DARK;
  ctx.lineWidth = rim;
  ctx.strokeRect(pane.x, pane.y, pane.width, pane.height);
  ctx.restore();
}

function drawUnlitPane(ctx, pane) {
  clipPane(ctx, pane, () => {
    ctx.fillStyle = mix(SHELL_DARK, SHELL, pane.tone);
    ctx.fillRect(pane.x, pane.y, pane.width, pane.height);
    drawPearlTint(ctx, pane, 1.1);
    drawGrowthLines(ctx, pane, WOOD_DEEP, CREAM);
  });
}

function drawLitPane(ctx, pane) {
  // Light leaking onto the lattice around the pane.
  ctx.fillStyle = AMBER;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(pane.x - SPILL, pane.y - SPILL, pane.width + SPILL * 2, pane.height + SPILL * 2);
  ctx.globalAlpha = 1;
  clipPane(ctx, pane, () => {
    const cx = pane.x + pane.width * (0.4 + pane.tone * 0.2);
    const cy = pane.y + pane.height * 0.52;
    const lamp = ctx.createRadialGradient(cx, cy, 0, cx, cy, pane.width * 0.85);
    lamp.addColorStop(0, HOT);
    lamp.addColorStop(0.45, mix(AMBER, CREAM, 0.1 + pane.tone * 0.3));
    lamp.addColorStop(1, EMBER);
    ctx.fillStyle = lamp;
    ctx.fillRect(pane.x, pane.y, pane.width, pane.height);
    drawPearlTint(ctx, pane, 0.5);
    drawGrowthLines(ctx, pane, EMBER, HOT);
  });
}

// ---- Sliding panels ----

function buildPanes(frame, columns, random) {
  const { x, y, width, height } = frame;
  const bar = Math.max(1.8, (width / columns) * 0.13);
  const pitchX = (width + bar) / columns;
  const rows = Math.round((height + bar) / pitchX);
  const pitchY = (height + bar) / rows;
  // Whole pixels keep the panes crisp and cheap to composite.
  return Array.from({ length: rows * columns }, (_, i) => {
    const left = Math.round(x + (i % columns) * pitchX);
    const top = Math.round(y + Math.floor(i / columns) * pitchY);
    return createPane(left, top, Math.round(pitchX - bar), Math.round(pitchY - bar), random);
  });
}

function drawPanelFrame(ctx, width, height, stile, footRail, random) {
  drawPlank(ctx, 0, 0, width, height, WOOD, random);
  drawPlank(ctx, 0, 0, stile, height, WOOD, random);
  drawPlank(ctx, width - stile, 0, stile, height, WOOD, random);
  drawPlank(ctx, stile, height - footRail, width - stile * 2, footRail, WOOD, random);
  for (const x of [stile / 2, width - stile / 2]) {
    for (const y of [height - footRail * 0.72, height - footRail * 0.3]) drawPeg(ctx, x, y, stile * 0.13);
  }
}

// Bevelled edge of the lattice: light under each pane, shade above it.
function drawPaneBevel(ctx, pane) {
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = WOOD_LIGHT;
  ctx.fillRect(pane.x, pane.y + pane.height, pane.width, 1);
  ctx.fillRect(pane.x + pane.width, pane.y, 1, pane.height);
  ctx.fillStyle = WOOD_DARK;
  ctx.fillRect(pane.x, pane.y - 1.2, pane.width, 1.2);
  ctx.fillRect(pane.x - 1.2, pane.y, 1.2, pane.height);
  ctx.globalAlpha = 1;
}

function buildPanel(side, plan, view, random) {
  const width = Math.round(view.width * plan.panel);
  const reveal = Math.round(view.width * plan.reveal);
  const top = Math.round(view.height * plan.transom);
  const height = Math.round(view.height * plan.sill) - top;
  const stile = Math.max(4, width * 0.085);
  const footRail = stile * 1.7;
  const panes = buildPanes(
    { x: stile, y: stile * 0.9, width: width - stile * 2, height: height - footRail - stile * 0.9 }, plan.columns, random);
  const x = side < 0 ? 0 : view.width - width;

  const body = createSprite(x - (side < 0 ? 0 : reveal), top, width + reveal, height, view.dpr, (ctx) => {
    // The stile of a second sash, parked behind this one on the outer track.
    drawPlank(ctx, side < 0 ? width : 0, 0, reveal, height, WOOD_DEEP, random);
    ctx.translate(side < 0 ? 0 : reveal, 0);
    drawPanelFrame(ctx, width, height, stile, footRail, random);
    panes.forEach((pane) => {
      drawPaneBevel(ctx, pane);
      drawUnlitPane(ctx, pane);
    });
    const shade = ctx.createLinearGradient(0, 0, 0, height * 0.09);
    shade.addColorStop(0, 'rgba(10, 5, 3, 0.75)');
    shade.addColorStop(1, 'rgba(10, 5, 3, 0)');
    ctx.fillStyle = shade;
    ctx.fillRect(-reveal, 0, width + reveal * 2, height * 0.09);
  });
  const lit = createSprite(x, top, width, height, view.dpr, (ctx) => panes.forEach((pane) => drawLitPane(ctx, pane)));
  return { side, width, height, body, lit, panes };
}

function lampPositions(panel, time) {
  return LAMPS.map((lamp) => {
    const phase = lamp.phase + (panel.side > 0 ? 2.1 : 0);
    return {
      x: panel.width * (0.5 + 0.55 * Math.sin((time / lamp.crossing) * TAU + phase * 1.7)),
      y: panel.height * (0.5 + 0.46 * Math.sin((time / lamp.seconds) * TAU + phase)),
      reach: Math.max(panel.width * lamp.reach, panel.height * lamp.reach * 0.24),
    };
  });
}

function paneLight(pane, lamps) {
  let light = MIN_LIGHT;
  for (const lamp of lamps) {
    const dx = pane.x + pane.width / 2 - lamp.x;
    const dy = pane.y + pane.height / 2 - lamp.y;
    const falloff = Math.max(0, 1 - (dx * dx + dy * dy) / (lamp.reach * lamp.reach));
    light += falloff * falloff;
  }
  return Math.min(1, light) * pane.translucency;
}

function drawPanel(ctx, panel, dpr, time) {
  drawSprite(ctx, panel.body);
  const lamps = lampPositions(panel, time);
  const { image, x, y } = panel.lit;
  for (const pane of panel.panes) {
    const left = pane.x - SPILL;
    const top = pane.y - SPILL;
    const width = pane.width + SPILL * 2;
    const height = pane.height + SPILL * 2;
    ctx.globalAlpha = paneLight(pane, lamps);
    ctx.drawImage(image, left * dpr, top * dpr, width * dpr, height * dpr, x + left, y + top, width, height);
  }
  ctx.globalAlpha = 1;
}

// ---- Callado transom ----

function fillCarving(ctx) {
  ctx.fillStyle = WOOD;
  ctx.fill();
  ctx.lineWidth = 0.014;
  ctx.strokeStyle = WOOD_LIGHT;
  ctx.stroke();
}

// A stem that narrows from startWidth to endWidth along the points.
function drawStem(ctx, points, startWidth, endWidth) {
  const last = points.length - 1;
  const edge = (side) => points.map(([x, y], i) => {
    const [ax, ay] = points[Math.max(0, i - 1)];
    const [bx, by] = points[Math.min(last, i + 1)];
    const length = Math.hypot(bx - ax, by - ay);
    const half = (side * (startWidth + ((endWidth - startWidth) * i) / last)) / 2;
    return [x - ((by - ay) / length) * half, y + ((bx - ax) / length) * half];
  });
  ctx.beginPath();
  [...edge(1), ...edge(-1).reverse()].forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  fillCarving(ctx);
}

// A carved leaf growing from its base along an angle; bend curves the tip sideways.
function drawLeaf(ctx, x, y, angle, length, width, bend) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(length * 0.25, -width * 0.75, length * 0.7, bend * 0.4 - width * 0.6, length, bend);
  ctx.bezierCurveTo(length * 0.75, bend * 0.6 + width * 0.55, length * 0.3, width * 0.75, 0, 0);
  fillCarving(ctx);
  ctx.beginPath();
  ctx.moveTo(length * 0.12, 0);
  ctx.quadraticCurveTo(length * 0.55, bend * 0.1, length * 0.86, bend * 0.72);
  ctx.strokeStyle = WOOD_DARK;
  ctx.lineWidth = 0.018;
  ctx.stroke();
  ctx.restore();
}

// The volute winds inward as the angle falls from straight down (PI / 2).
function volutePoint(angle) {
  const { x, y, outer, inner, turn } = VOLUTE;
  return polar(x, y, outer + ((inner - outer) * (Math.PI / 2 - angle)) / turn, angle);
}

function volutePoints() {
  const { x, y, outer, turn } = VOLUTE;
  const leadIn = Array.from({ length: 9 }, (_, i) => {
    const t = i / 9;
    return [t * x, 0.99 - (0.99 - y - outer) * t * t];
  });
  const spiral = Array.from({ length: 61 }, (_, i) => volutePoint(Math.PI / 2 - (turn * i) / 60));
  return [...leadIn, ...spiral];
}

function drawHalfMotif(ctx, vine) {
  const sprout = (at, direction, length, width, bend) => {
    const [px, py] = volutePoint(at);
    drawLeaf(ctx, px, py, direction, length, width, bend);
  };
  sprout(-0.95, -0.5, 0.44, 0.18, -0.06);
  sprout(-0.1, 0.55, 0.38, 0.16, 0.08);
  sprout(0.75, 0.42, 0.33, 0.15, 0.06);
  sprout(-1.9, -2.45, 0.44, 0.18, 0.08);
  drawStem(ctx, vine, 0.1, 0.045);
  const [eyeX, eyeY] = vine[vine.length - 1];
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, 0.07, 0, TAU);
  fillCarving(ctx);
  drawLeaf(ctx, 0, 0.95, -0.42, 0.42, 0.15, -0.07);
  drawLeaf(ctx, 0, 0.95, -0.86, 0.56, 0.18, 0.06);
  drawLeaf(ctx, 0, 0.95, -1.24, 0.74, 0.18, 0.06);
}

function drawCalladoUnit(ctx, vine) {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    drawHalfMotif(ctx, vine);
    ctx.restore();
  }
  drawLeaf(ctx, 0, 0.97, -Math.PI / 2, 0.93, 0.24, 0);
  ctx.beginPath();
  ctx.arc(0, 0.97, 0.13, 0, TAU);
  fillCarving(ctx);
}

// Opening with notched (inward-curved) corners.
function traceOpening(ctx) {
  const notch = 0.13;
  ctx.beginPath();
  ctx.arc(-OPENING_HALF, 0, notch, Math.PI / 2, 0, true);
  ctx.arc(OPENING_HALF, 0, notch, Math.PI, Math.PI / 2, true);
  ctx.arc(OPENING_HALF, 1, notch, -Math.PI / 2, -Math.PI, true);
  ctx.arc(-OPENING_HALF, 1, notch, 0, -Math.PI / 2, true);
  ctx.closePath();
}

function drawValance(ctx, width, y, size) {
  const count = Math.round(width / (size * 2.4));
  const pitch = width / count;
  for (let i = 0; i < count; i++) {
    ctx.beginPath();
    ctx.arc((i + 0.5) * pitch, y, pitch * 0.46, 0, Math.PI);
    ctx.fillStyle = WOOD_DEEP;
    ctx.fill();
    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function buildTransom(plan, view, random) {
  const { width, dpr } = view;
  const height = Math.round(view.height * plan.transom);
  const cornice = Math.round(height * 0.12);
  const lintel = height * 0.17;
  const opening = height - cornice - lintel;
  const count = Math.max(1, Math.round(width / (opening * UNIT_HALF * 2)));
  const unit = width / count;
  const vine = volutePoints();
  const valance = lintel * 0.34;
  const wood = createSprite(0, 0, width, height + valance * 1.4, dpr, (ctx) => {
    const mullion = unit * (1 - OPENING_HALF / UNIT_HALF);
    ctx.fillStyle = WOOD_DEEP;
    ctx.fillRect(0, cornice, width, opening);
    for (let i = 0; i <= count; i++) drawPlank(ctx, i * unit - mullion / 2, cornice, mullion, opening, WOOD, random);
    for (let i = 0; i < count; i++) {
      ctx.save();
      ctx.translate((i + 0.5) * unit, cornice);
      ctx.scale(unit / (UNIT_HALF * 2), opening);
      traceOpening(ctx);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineWidth = 0.025;
      ctx.strokeStyle = WOOD_LIGHT;
      ctx.stroke();
      drawCalladoUnit(ctx, vine);
      ctx.restore();
    }
    drawValance(ctx, width, height - 1, valance);
    drawPlank(ctx, 0, 0, width, cornice, WOOD, random);
    drawPlank(ctx, 0, height - lintel, width, lintel * 0.42, WOOD, random);
    drawPlank(ctx, 0, height - lintel * 0.58, width, lintel * 0.58, WOOD_DEEP, random);
  });
  return { wood, light: { y: cornice, height: opening, width } };
}

// A soft-edged vertical band of lamplight, stretched behind the fretwork.
function buildGlowBand() {
  return createSprite(0, 0, 256, 1, 1, (ctx) => {
    const band = ctx.createLinearGradient(0, 0, 256, 0);
    band.addColorStop(0, 'rgba(229, 157, 66, 0)');
    band.addColorStop(0.5, 'rgba(229, 157, 66, 0.52)');
    band.addColorStop(1, 'rgba(229, 157, 66, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, 256, 1);
  });
}

function drawTransom(ctx, transom, glowBand, time) {
  const { y, height, width } = transom.light;
  ctx.fillStyle = TRANSOM_DIM;
  ctx.fillRect(0, y, width, height);
  for (const { seconds, phase } of TRANSOM_GLOWS) {
    const centre = width * (0.5 + 0.5 * Math.sin((time / seconds) * TAU + phase));
    ctx.drawImage(glowBand.image, centre - width * 0.3, y, width * 0.6, height);
  }
  drawSprite(ctx, transom.wood);
}

// ---- Sill and balusters ----

function drawBaluster(ctx, x, top, height, half, tone) {
  const outline = (side) => BALUSTER.map(([t, w]) => [x + side * w * half, top + t * height]);
  ctx.beginPath();
  [...outline(-1), ...outline(1).reverse()].forEach(([px, py]) => ctx.lineTo(px, py));
  ctx.closePath();
  const round = ctx.createLinearGradient(x - half, 0, x + half, 0);
  round.addColorStop(0, WOOD_DARK);
  round.addColorStop(0.35, tone);
  round.addColorStop(1, WOOD_DARK);
  ctx.fillStyle = round;
  ctx.fill();
}

function buildSill(plan, view, random) {
  const { width, height, dpr } = view;
  const top = Math.round(height * plan.sill);
  const rail = height * plan.rail;
  const foot = rail * 0.4;
  const span = height - top - rail - foot;
  const half = span * 0.15;
  const count = Math.round(width / (half * 5.6));
  return createSprite(0, top, width, height - top, dpr, (ctx) => {
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) / count) * width;
      const nearPanel = Math.pow(Math.abs(x / width - 0.5) * 2, 3);
      drawBaluster(ctx, x, rail, span, half, mix(WOOD_DEEP, WOOD_LIGHT, 0.12 + nearPanel * 0.4));
    }
    drawPlank(ctx, 0, rail + span, width, foot, WOOD_DEEP, random);
    drawPlank(ctx, 0, 0, width, rail * 0.68, WOOD, random);
    drawPlank(ctx, 0, rail * 0.68, width, rail * 0.32, WOOD_DEEP, random);
    // The groove the panels slide in.
    ctx.fillStyle = WOOD_DARK;
    ctx.fillRect(0, rail * 0.2, width, Math.max(1, rail * 0.09));
  });
}

// ---- Scene ----

function buildStars(plan, view, random) {
  const left = plan.panel + 0.04;
  return Array.from({ length: plan.stars }, () => ({
    x: view.width * (left + random() * (1 - left * 2)),
    y: view.height * (plan.transom + 0.03 + random() * random() * 0.6),
    size: 0.7 + random() * 0.8,
    phase: random() * TAU,
  }));
}

function drawStars(ctx, stars, time) {
  ctx.fillStyle = CREAM;
  for (const star of stars) {
    ctx.globalAlpha = 0.36 + 0.16 * Math.sin(time * 0.5 + star.phase);
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function buildScene(view) {
  const random = createRandom(SEED);
  const plan = view.width >= view.height ? LANDSCAPE : PORTRAIT;
  return {
    stars: buildStars(plan, view, random),
    panels: [-1, 1].map((side) => buildPanel(side, plan, view, random)),
    transom: buildTransom(plan, view, random),
    sill: buildSill(plan, view, random),
    glowBand: buildGlowBand(),
  };
}

function drawScene(ctx, scene, view, time) {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.width, view.height);
  drawStars(ctx, scene.stars, time);
  for (const panel of scene.panels) drawPanel(ctx, panel, view.dpr, time);
  drawTransom(ctx, scene.transom, scene.glowBand, time);
  drawSprite(ctx, scene.sill);
}

export function createCapiz(canvas) {
  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let running = false;
  let frameId = 0;
  let view = null;
  let scene = null;
  let time = STATIC_TIME;
  let lastNow = 0;

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    view = { width: window.innerWidth, height: window.innerHeight, dpr };
    canvas.width = Math.round(view.width * dpr);
    canvas.height = Math.round(view.height * dpr);
    scene = buildScene(view);
    drawScene(ctx, scene, view, time);
  }

  function tick(now) {
    time += Math.min(MAX_STEP, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;
    drawScene(ctx, scene, view, time);
    frameId = requestAnimationFrame(tick);
  }

  function start() {
    if (running) return;
    running = true;
    window.addEventListener('resize', layout);
    layout();
    lastNow = performance.now();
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
