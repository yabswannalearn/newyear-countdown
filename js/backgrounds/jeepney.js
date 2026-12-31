// Jeepney: hand-painted side-panel art with chrome trim and marker lamps.
// Panels are painted once per layout; a frame adds only the lit lamps and the glint.
// Panel coordinates: x runs from the screen centre outwards, y from the screen edge
// inwards, and 1 is the panel height. Both halves and both panels share them.

const MAX_DPR = 1.5;
const MAX_DT = 0.1;
const STATIC_TIME = 1.2;
const TAU = Math.PI * 2;

const RED = '#c8362b';
const MARIGOLD = '#f2ae2e';
const COBALT = '#2b5ea8';
const GREEN = '#2f8a57';
const CREAM = '#f3e4c1';
const INK = '#14100e';
const DEEP = { [RED]: '#8f231f', [MARIGOLD]: '#d27a22', [COBALT]: '#1c3f78', [GREEN]: '#1d5e3b', [CREAM]: '#cfae78' };
const CHROME = { dark: '#4d5457', mid: '#9ba2a2', light: '#d5d8d2', shine: '#fbf6e6' };
const LAMP_BAND = '#1d1815';

// Panel construction, in panel heights.
const LAMP_LINE = 0.115;
const LAMP_RADIUS = 0.062;
const LAMP_SPACING = 0.4;
const TRIM_LINE = 0.24;
const TRIM_WIDTH = 0.05;
const EDGE_WIDTH = 0.075;
const RIVET_RADIUS = 0.03;
const FIELD_TOP = 0.27;
const FIELD_BOTTOM = 0.96;
const FIELD_MIDDLE = (FIELD_TOP + FIELD_BOTTOM) / 2;
const BEND_WIDTH = 1.45;
const BEND_DROP = 0.85;
const SEAM_OVERLAP = 0.02;
const BAND_DEPTH = 2.5;
const DIVIDER = 0.24;
const CORNER_WIDTH = 1.75;
const FIELD_WIDTH = 2.4;
const STAR_RADIUS = 0.32;
const SCROLL_TURNS = 1.35;
const LEAF_ANGLE = 0.5;
const LEAF_CURL = 0.42;
const OUTLINE = 0.017;
const OFF_REGISTER = 0.011;

const CHASE_SECONDS = 7;
const CHASE_LAMPS = 9;
const GLINT_PERIOD = 12;
const GLINT_SECONDS = 4;

const LANDSCAPE = { top: 0.155, bottom: 0.14, centre: 1.05 };
const PORTRAIT = { top: 0.088, bottom: 0.08, centre: 0.75 };
const TOP_COLORS = { centre: COBALT, fields: RED, corner: COBALT, accents: { leaf: GREEN, star: COBALT } };
const BOTTOM_COLORS = { centre: GREEN, fields: COBALT, corner: RED, accents: { leaf: GREEN, star: RED } };

const polar = (x, y, radius, angle) => [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
const clamp01 = (value) => Math.min(1, Math.max(0, value));

// --- Brush strokes -------------------------------------------------------

// A spine whose curvature grows towards its ends, so each end winds into a clean spiral.
// Turns are signed: equal signs give a C-scroll, opposite signs an S-scroll.
function spiralSpine(from, to, startTurns, endTurns) {
  const steps = 160;
  const points = [[0, 0]];
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const heading = TAU * (endTurns * Math.pow(t, 2.6) - startTurns * Math.pow(1 - t, 2.6));
    const [x, y] = points[i];
    points.push([x + Math.cos(heading), y + Math.sin(heading)]);
  }
  return fitSpine(points, from, to);
}

function fitSpine(points, from, to) {
  const [endX, endY] = points[points.length - 1];
  const turn = Math.atan2(to[1] - from[1], to[0] - from[0]) - Math.atan2(endY, endX);
  const scale = Math.hypot(to[0] - from[0], to[1] - from[1]) / Math.hypot(endX, endY);
  const cos = Math.cos(turn) * scale;
  const sin = Math.sin(turn) * scale;
  return points.map(([x, y]) => [from[0] + x * cos - y * sin, from[1] + x * sin + y * cos]);
}

function headingAt(points, i) {
  const a = points[Math.max(0, i - 1)];
  const b = points[Math.min(points.length - 1, i + 1)];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

// Outline of a brush stroke along a spine. `left` and `right` pick the part of its width.
function strokeOutline(spine, widthAt, left = -1, right = 1) {
  const side = (factor) => spine.map(([x, y], i) =>
    polar(x, y, widthAt(i / (spine.length - 1)) * factor, headingAt(spine, i) + Math.PI / 2));
  return side(left).concat(side(right).reverse());
}

const scrollWidth = (width) => (t) => width * (0.3 + 0.7 * Math.pow(Math.sin(Math.PI * t), 0.8));
const leafWidth = (width) => (t) => width * Math.sin(Math.PI * Math.pow(t, 0.62));

function circle(x, y, radius) {
  return Array.from({ length: 24 }, (_, i) => polar(x, y, radius, (i / 24) * TAU));
}

function trace(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
}

function fillShape(ctx, points, color) {
  trace(ctx, points);
  ctx.fillStyle = color;
  ctx.fill();
}

// Ink first, then the flat colour a hair off, like a second pass with the brush.
function paint(ctx, shapes, color) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = OUTLINE * 2;
  for (const shape of shapes) {
    fillShape(ctx, shape, INK);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(OFF_REGISTER, -OFF_REGISTER * 0.6);
  for (const shape of shapes) fillShape(ctx, shape, color);
  ctx.restore();
}

function paintLeaf(ctx, from, angle, length, curl, width, color) {
  const to = polar(from[0], from[1], length, angle);
  const spine = spiralSpine(from, to, 0, curl);
  paint(ctx, [strokeOutline(spine, leafWidth(width))], color);
  fillShape(ctx, strokeOutline(spine, leafWidth(width), 0.1, 0.9), DEEP[color]);
}

// leaves: [position on the spine, length, colour]. Each one also grows from the other end,
// turned half a circle, on the outside of the bend.
function paintScroll(ctx, { from, to, turns, width, color, leaves = [] }) {
  const spine = spiralSpine(from, to, turns[0], turns[1]);
  const last = spine.length - 1;
  const side = -Math.sign(turns[0]);
  for (const [at, length, leafColor] of leaves) {
    const near = Math.round(at * last);
    const roots = [[spine[near], headingAt(spine, near)], [spine[last - near], headingAt(spine, last - near) + Math.PI]];
    for (const [root, heading] of roots) {
      paintLeaf(ctx, root, heading + side * LEAF_ANGLE, length, side * LEAF_CURL, length * 0.16, leafColor);
    }
  }
  const widthAt = scrollWidth(width);
  const balls = turns.map((turn, end) => {
    const [x, y] = spine[end * last];
    return circle(x, y, turn ? width * 1.05 : width * 0.3);
  });
  paint(ctx, [strokeOutline(spine, widthAt), ...balls], color);
  fillShape(ctx, strokeOutline(spine, widthAt, 0.15, 0.95), DEEP[color]);
  fillShape(ctx, strokeOutline(spine, (t) => width * 0.6 * Math.sin(Math.PI * t), -0.75, -0.4), CREAM);
}

// --- Motifs --------------------------------------------------------------

function starPoints(x, y, radius, points, inner, rotation) {
  return Array.from({ length: points * 2 }, (_, i) =>
    polar(x, y, i % 2 ? radius * inner : radius, rotation + (i * Math.PI) / points));
}

function paintStar(ctx, x, y, radius, points, inner, rotation, color) {
  const outline = starPoints(x, y, radius, points, inner, rotation);
  paint(ctx, [outline], color);
  for (let i = 0; i < outline.length; i += 2) {
    fillShape(ctx, [[x, y], outline[i], outline[i + 1]], DEEP[color]);
  }
}

function paintEightStar(ctx, x, y, radius, colors) {
  paintStar(ctx, x, y, radius * 0.74, 4, 0.42, Math.PI / 4, colors[1]);
  paintStar(ctx, x, y, radius, 4, 0.34, 0, colors[0]);
  paint(ctx, [circle(x, y, radius * 0.13)], CREAM);
}

function paintDiamond(ctx, x, y, width, height, color) {
  paint(ctx, [[[x, y - height], [x + width, y], [x, y + height], [x - width, y]]], color);
  fillShape(ctx, [[x, y - height * 0.5], [x + width * 0.5, y], [x, y + height * 0.5], [x - width * 0.5, y]], CREAM);
}

function rayLength(angle, reach) {
  return Math.min(reach / Math.abs(Math.cos(angle)), (FIELD_BOTTOM - FIELD_TOP - 0.05) / Math.sin(angle));
}

function paintSunRay(ctx, angle, reach, halfWidth, color) {
  const base = 0.27;
  const tip = polar(0, FIELD_BOTTOM, rayLength(angle, reach), -angle);
  const left = polar(0, FIELD_BOTTOM, base, -angle - halfWidth);
  const right = polar(0, FIELD_BOTTOM, base, -angle + halfWidth);
  paint(ctx, [[left, tip, right]], color);
  fillShape(ctx, [[0, FIELD_BOTTOM], tip, right], DEEP[color]);
}

// A rising sun with grouped rays, one long between two short.
function paintSun(ctx, reach) {
  for (const turn of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const angle = Math.PI * turn;
    for (const side of [-1, 1]) paintSunRay(ctx, angle + side * 0.2, reach * 0.84, 0.1, RED);
    paintSunRay(ctx, angle, reach * 0.97, 0.19, MARIGOLD);
  }
  paint(ctx, [circle(0, FIELD_BOTTOM, 0.27)], CREAM);
  fillShape(ctx, circle(0, FIELD_BOTTOM, 0.205), MARIGOLD);
}

// An eight-pointed star between two mirrored S-scrolls.
function paintStarAndScrolls(ctx, centre, halfWidth, { leaf, star }) {
  const room = halfWidth - STAR_RADIUS;
  const chord = Math.min(0.56, room * 0.53);
  const middle = STAR_RADIUS + room * 0.5;
  for (const side of [-1, 1]) {
    paintScroll(ctx, {
      from: [centre + side * (middle - chord / 2), FIELD_MIDDLE + chord * 0.16],
      to: [centre + side * (middle + chord / 2), FIELD_MIDDLE - chord * 0.16],
      turns: [side * SCROLL_TURNS, -side * SCROLL_TURNS], width: chord * 0.07, color: MARIGOLD,
      leaves: [[0.36, chord * 0.62, leaf]],
    });
  }
  paintEightStar(ctx, centre, FIELD_MIDDLE, STAR_RADIUS, [CREAM, star]);
}

function paintDivider(ctx, x) {
  ctx.fillStyle = INK;
  ctx.fillRect(x, FIELD_TOP, DIVIDER, 1 - FIELD_TOP);
  ctx.fillStyle = CREAM;
  ctx.fillRect(x + 0.025, FIELD_TOP, DIVIDER - 0.05, 1 - FIELD_TOP);
  const centre = x + DIVIDER / 2;
  for (const row of [-1, 0, 1]) {
    paintDiamond(ctx, centre, FIELD_MIDDLE + row * 0.225, 0.062, 0.095, row ? GREEN : RED);
  }
}

function paintCorner(ctx, half, leaf, upright) {
  paintLeaf(ctx, [half - 0.58, 0.78], 1.2, 0.68, 0.14, 0.06, leaf);
  paintScroll(ctx, {
    from: [half - 1.34, 0.7], to: [half - 0.7, 0.66],
    turns: [SCROLL_TURNS, -1.6], width: 0.052, color: MARIGOLD,
    leaves: [[0.34, 0.44, leaf]],
  });
  paintStar(ctx, half - 0.41, 0.44, 0.115, 5, 0.42, upright * -Math.PI / 2, CREAM);
}

// --- Panel construction --------------------------------------------------

function bezier(a, b, c, d, steps) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const s = 1 - t;
    return [0, 1].map((k) =>
      s * s * s * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t * t * t * d[k]);
  });
}

// The edge towards the middle of the screen: straight, then curling down the side.
function innerEdge(half) {
  const side = half - TRIM_LINE;
  const end = 1 + BEND_DROP;
  const curl = bezier([half - BEND_WIDTH, 1], [half - BEND_WIDTH * 0.35, 1], [side, 1 + BEND_DROP * 0.3], [side, end], 40);
  const cap = Array.from({ length: 12 }, (_, i) => polar(half, end, TRIM_LINE, Math.PI - ((i + 1) / 12) * (Math.PI / 2)));
  return [[-SEAM_OVERLAP, 1]].concat(curl, cap);
}

function strokeChrome(ctx, points, width, lightY) {
  const pass = (color, scale, offset) => {
    ctx.save();
    ctx.translate(-offset * width, offset * width * lightY);
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.strokeStyle = color;
    ctx.lineWidth = width * scale;
    ctx.stroke();
    ctx.restore();
  };
  pass(INK, 1.5, 0);
  pass(CHROME.dark, 1, 0);
  pass(CHROME.light, 0.5, -0.2);
  pass(CHROME.shine, 0.16, -0.26);
  pass(CHROME.mid, 0.16, 0.32);
}

function drawRivet(ctx, x, y, radius, lightY) {
  fillShape(ctx, circle(x, y, radius), INK);
  fillShape(ctx, circle(x, y, radius * 0.75), CHROME.mid);
  fillShape(ctx, circle(x - radius * 0.2, y - radius * 0.2 * lightY, radius * 0.38), CHROME.shine);
}

function lampPositions(half) {
  const end = half - LAMP_LINE;
  const count = Math.round(end / LAMP_SPACING);
  const spacing = end / (count - 0.5);
  const top = Array.from({ length: count }, (_, i) => [(i + 0.5) * spacing, LAMP_LINE]);
  const sideCount = Math.floor((1 + BEND_DROP) / spacing);
  const side = Array.from({ length: sideCount }, (_, i) => [end, LAMP_LINE + (i + 1) * spacing]);
  return top.concat(side);
}

function drawLampBand(ctx, half, lamps, lightY) {
  const side = half - TRIM_LINE;
  const end = 1 + BEND_DROP;
  const trim = [[-SEAM_OVERLAP, TRIM_LINE], [side - 0.1, TRIM_LINE], [side, TRIM_LINE + 0.1], [side, end]];
  fillShape(ctx, [[-SEAM_OVERLAP, 0]].concat(trim, [[half, end], [half, 0]]), LAMP_BAND);
  fillShape(ctx, circle(half, end, TRIM_LINE), LAMP_BAND);
  strokeChrome(ctx, trim, TRIM_WIDTH, lightY);
  lamps.forEach(([x, y], i) => {
    const next = lamps[i + 1];
    if (next && next[1] === LAMP_LINE) drawRivet(ctx, (x + next[0]) / 2, TRIM_LINE, RIVET_RADIUS, lightY);
    fillShape(ctx, circle(x, y, LAMP_RADIUS * 1.42), INK);
    fillShape(ctx, circle(x, y, LAMP_RADIUS * 1.28), CHROME.mid);
    fillShape(ctx, circle(x - 0.008, y - 0.01 * lightY, LAMP_RADIUS * 1.12), CHROME.shine);
    fillShape(ctx, circle(x, y, LAMP_RADIUS * 1.05), INK);
    fillShape(ctx, circle(x, y, LAMP_RADIUS), i % 3 === 2 ? '#4f1713' : '#6b3d10');
  });
}

function paintPinstripes(ctx, half) {
  const start = [0.34, 1.13];
  const bend = bezier([half - BEND_WIDTH - 0.05, 1.13], [half - BEND_WIDTH * 0.42, 1.13],
    [half - TRIM_LINE - 0.13, 1 + BEND_DROP * 0.35], [half - TRIM_LINE - 0.13, 1.1 + BEND_DROP], 40);
  const line = Array.from({ length: 20 }, (_, i) => [start[0] + ((bend[0][0] - start[0]) * i) / 20, 1.13]);
  const widthAt = (t) => 0.013 * Math.min(1, t * 12, (1 - t) * 6);
  fillShape(ctx, strokeOutline(line.concat(bend), widthAt), MARIGOLD);
  paintLeaf(ctx, [0.3, 1.13], Math.PI, 0.16, 0, 0.022, MARIGOLD);
  const eye = [half - 0.8, 1.47];
  const cornerScroll = spiralSpine([half - 1.6, 1.25], eye, 0, -1.4);
  fillShape(ctx, strokeOutline(cornerScroll, (t) => 0.02 * Math.min(1, t * 3, 1.3 - t)), MARIGOLD);
  fillShape(ctx, circle(eye[0], eye[1], 0.026), MARIGOLD);
}

function planFields(half, centre) {
  const available = half - centre - DIVIDER - CORNER_WIDTH;
  const count = Math.max(0, Math.round(available / FIELD_WIDTH));
  const width = count ? available / count : 0;
  return Array.from({ length: count }, (_, i) => ({ x: centre + DIVIDER + i * width, width: width - DIVIDER }));
}

function paintHalfPanel(ctx, half, plan, lamps, isTop) {
  const { fields: fieldColor, corner, accents } = isTop ? TOP_COLORS : BOTTOM_COLORS;
  const lightY = isTop ? 1 : -1;
  const edge = innerEdge(half);
  const fields = planFields(half, plan.centre);
  const cornerX = fields.reduce((x, field) => field.x + field.width, plan.centre);

  paintPinstripes(ctx, half);
  fillShape(ctx, [[cornerX, 1], [cornerX, 0], [half, 0]].concat(edge.slice(1).reverse()), corner);
  for (const field of fields) {
    ctx.fillStyle = fieldColor;
    ctx.fillRect(field.x, 0, field.width, 1);
    paintStarAndScrolls(ctx, field.x + field.width / 2, field.width / 2, accents);
    paintDivider(ctx, field.x - DIVIDER);
  }
  paintDivider(ctx, cornerX);
  paintCorner(ctx, half, isTop ? RED : GREEN, lightY);
  drawLampBand(ctx, half, lamps, lightY);
  strokeChrome(ctx, edge, EDGE_WIDTH, lightY);
}

// Painted once, before the mirrored halves, so no seam runs through its middle.
function paintCentre(ctx, reach, isTop) {
  const { centre } = isTop ? TOP_COLORS : BOTTOM_COLORS;
  ctx.fillStyle = centre;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-reach, 0, reach * 2, 1);
  ctx.clip();
  ctx.fillRect(-reach, 0, reach * 2, 1);
  if (isTop) paintSun(ctx, reach);
  else paintStarAndScrolls(ctx, 0, reach, { leaf: RED, star: RED });
  ctx.restore();
  paintDiamond(ctx, 0, 1.13, 0.12, 0.055, RED);
}

// --- Sprites and scene ---------------------------------------------------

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

function drawSprite(ctx, sprite, x, y) {
  ctx.drawImage(sprite.image, x - sprite.originX, y - sprite.originY, sprite.width, sprite.height);
}

function createLitLamp(radius, dpr, lens, core) {
  const reach = radius * 2.6;
  return createSprite(reach * 2, reach * 2, dpr, reach, reach, (ctx) => {
    const halo = ctx.createRadialGradient(0, 0, radius, 0, 0, reach);
    halo.addColorStop(0, lens + '55');
    halo.addColorStop(1, lens + '00');
    ctx.fillStyle = halo;
    ctx.fillRect(-reach, -reach, reach * 2, reach * 2);
    fillShape(ctx, circle(0, 0, radius), lens);
    fillShape(ctx, circle(0, 0, radius * 0.55), core);
    ctx.strokeStyle = 'rgba(60, 20, 8, 0.35)';
    ctx.lineWidth = radius * 0.1;
    trace(ctx, circle(0, 0, radius * 0.76));
    ctx.stroke();
  });
}

function createGlint(unit, dpr) {
  const long = unit * 0.42;
  const thick = unit * EDGE_WIDTH * 0.42;
  const tall = unit * 0.13;
  return createSprite(long * 2, tall * 2, dpr, long, tall, (ctx) => {
    const streak = ctx.createLinearGradient(-long, 0, long, 0);
    streak.addColorStop(0, 'rgba(255, 250, 232, 0)');
    streak.addColorStop(0.5, 'rgba(255, 250, 232, 0.95)');
    streak.addColorStop(1, 'rgba(255, 250, 232, 0)');
    ctx.fillStyle = streak;
    ctx.fillRect(-long, -thick, long * 2, thick * 2);
    fillShape(ctx, starPoints(0, 0, tall, 4, 0.16, 0), CHROME.shine);
  });
}

// Cumulative lengths let the glint travel the chrome at an even speed.
function measurePath(points) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  return { points, lengths, total: lengths[lengths.length - 1] };
}

function pointAlong(path, progress) {
  const distance = clamp01(progress) * path.total;
  const i = Math.max(1, path.lengths.findIndex((length) => length >= distance));
  const [a, b] = [path.points[i - 1], path.points[i]];
  const t = (distance - path.lengths[i - 1]) / (path.lengths[i] - path.lengths[i - 1]);
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}

function buildPanel(view, plan, isTop) {
  const unit = view.height * (isTop ? plan.top : plan.bottom);
  const half = view.width / 2 / unit;
  const lamps = lampPositions(half);
  const depth = BAND_DEPTH * unit;
  const direction = isTop ? 1 : -1;
  const art = createSprite(view.width, depth, view.dpr, view.width / 2, isTop ? 0 : depth, (ctx) => {
    ctx.lineJoin = 'round';
    ctx.save();
    ctx.scale(unit, direction * unit);
    paintCentre(ctx, plan.centre, isTop);
    ctx.restore();
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * unit, direction * unit);
      paintHalfPanel(ctx, half, plan, lamps, isTop);
      ctx.restore();
    }
    ctx.scale(unit, direction * unit);
    for (const line of [TRIM_LINE, 1]) drawRivet(ctx, 0, line, RIVET_RADIUS * 1.6, direction);
  });
  const radius = LAMP_RADIUS * unit;
  return {
    art,
    unit,
    direction,
    originY: isTop ? 0 : view.height,
    lamps,
    lit: { amber: createLitLamp(radius, view.dpr, '#f59a23', '#ffe2a0'), red: createLitLamp(radius, view.dpr, '#e03a28', '#ffb08a') },
    glint: createGlint(unit, view.dpr),
    glintPath: measurePath(innerEdge(half)),
    glintDelay: isTop ? 0 : GLINT_PERIOD / 2,
  };
}

function buildScene(view) {
  const plan = view.width >= view.height ? LANDSCAPE : PORTRAIT;
  return [true, false].map((isTop) => buildPanel(view, plan, isTop));
}

function drawLamps(ctx, panel, centreX, time) {
  panel.lamps.forEach(([x, y], i) => {
    const wave = 0.5 + 0.5 * Math.cos(TAU * (time / CHASE_SECONDS - i / CHASE_LAMPS));
    const sprite = i % 3 === 2 ? panel.lit.red : panel.lit.amber;
    ctx.globalAlpha = 0.12 + 0.88 * wave * wave;
    for (const side of [-1, 1]) {
      drawSprite(ctx, sprite, centreX + side * x * panel.unit, panel.originY + panel.direction * y * panel.unit);
    }
  });
  ctx.globalAlpha = 1;
}

function drawGlint(ctx, panel, centreX, time) {
  const progress = ((time + panel.glintDelay) % GLINT_PERIOD) / GLINT_SECONDS;
  if (progress >= 1) return;
  const { x, y, angle } = pointAlong(panel.glintPath, progress);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.globalAlpha = Math.sin(Math.PI * progress);
    ctx.translate(centreX + side * x * panel.unit, panel.originY + panel.direction * y * panel.unit);
    ctx.scale(side, panel.direction);
    ctx.rotate(angle);
    drawSprite(ctx, panel.glint, 0, 0);
    ctx.restore();
  }
}

function drawScene(ctx, scene, view, time) {
  const centreX = view.width / 2;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.width, view.height);
  for (const panel of scene) {
    drawSprite(ctx, panel.art, centreX, panel.originY);
    drawLamps(ctx, panel, centreX, time);
    drawGlint(ctx, panel, centreX, time);
  }
}

export function createJeepney(canvas) {
  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let running = false;
  let frameId = 0;
  let view = null;
  let scene = null;
  let time = STATIC_TIME;
  let lastFrame = 0;

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    view = { width: window.innerWidth, height: window.innerHeight, dpr };
    canvas.width = Math.round(view.width * dpr);
    canvas.height = Math.round(view.height * dpr);
    scene = buildScene(view);
    drawScene(ctx, scene, view, time);
  }

  function tick(now) {
    time += Math.min(MAX_DT, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    drawScene(ctx, scene, view, time);
    frameId = requestAnimationFrame(tick);
  }

  function start() {
    if (running) return;
    running = true;
    window.addEventListener('resize', layout);
    layout();
    lastFrame = performance.now();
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
