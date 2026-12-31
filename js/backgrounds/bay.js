// Manila Bay: a layered city skyline across dark water, under a sparse sky with a thin moon.
// The city is pre-rendered once per layout; a frame adds stars, changing windows, water and boats.

const MAX_DPR = 1.5;
const MAX_STEP = 0.05;
const SEED = 3112;
const STATIC_TIME = 6;
const TAU = Math.PI * 2;
const DESIGN_HEIGHT = 1080;

const CREAM = '#f0dcae';
const AMBER = '#e8a545';
const EMBER = '#a9702f';
const AVIATION_RED = '#d8402c';
const MOON = '#f1e6c8';
const FAR_INK = '#18343a';
const MID_INK = '#10262b';
const NEAR_INK = '#060f12';
const PALM_INK = '#040b0d';
const STONE = '#2a4649';
const CHURCH_STONE = '#2b4544';
const RIPPLE = '#3c6a6c';
const HULL = '#35585a';
const BAMBOO = '#8d7a4c';
const WINDOW_COLORS = [AMBER, AMBER, CREAM, CREAM, EMBER];

// Each block is [left, width, bottom, top] as fractions of the building.
const SHAPES = {
  setback: { blocks: [[0, 1, 0, 0.72], [0.1, 0.8, 0.72, 0.9], [0.27, 0.46, 0.9, 1]], roof: drawMast },
  spire: { blocks: [[0, 1, 0, 0.6], [0.09, 0.82, 0.6, 0.8], [0.2, 0.6, 0.8, 0.93], [0.36, 0.28, 0.93, 1]], roof: drawSpire },
  slab: { blocks: [[0, 1, 0, 1]], roof: drawWaterTank },
  condo: { blocks: [[0, 0.45, 0, 1], [0.45, 0.1, 0, 0.94], [0.55, 0.45, 0, 0.97]], roof: drawPenthouse, balconies: true },
  slant: { blocks: [[0, 1, 0, 1]], roof: drawSlantRoof },
  shop: { blocks: [[0, 1, 0, 0.75], [0.08, 0.36, 0.75, 1]], roof: drawRoofSign },
  house: { blocks: [[0.06, 0.88, 0, 1]], roof: drawGable },
};

// Rows are [shape, width, height] in pixels of a 1080p screen, repeated along the shore.
const LAYERS = [
  {
    ink: FAR_INK, light: 0.42, gap: 10, cell: [7, 8], pane: [2.2, 2.8],
    row: [['slab', 58, 150], ['setback', 46, 225], ['slab', 74, 118], ['slant', 48, 190], ['condo', 56, 160],
      ['spire', 44, 240], ['slab', 84, 105], ['setback', 58, 170], ['slab', 38, 200]],
  },
  {
    ink: MID_INK, light: 0.8, gap: 26, cell: [9, 11], pane: [3.4, 4.4],
    row: [['condo', 72, 205], ['slab', 92, 112], ['setback', 66, 236], ['slab', 56, 160], ['slant', 62, 190],
      ['slab', 104, 88], ['condo', 64, 172], ['setback', 80, 140]],
    landmarks: [{ shape: 'setback', x: 0.055, width: 84, height: 285 }, { shape: 'spire', x: 0.945, width: 72, height: 325, beacon: true }],
  },
  {
    ink: NEAR_INK, light: 0.85, gap: 5, minRise: 0.85, cell: [11, 12], pane: [4, 5],
    row: [['shop', 96, 52], ['house', 58, 30], ['slab', 66, 84], ['house', 74, 36], ['shop', 122, 44],
      ['house', 52, 28], ['slab', 88, 62], ['house', 66, 34]],
    landmarks: [{ shape: 'church', x: 0.2, width: 190, height: 150 }],
  },
];

const LANDSCAPE = {
  scale: 1, shore: 0.868, centreHeight: 0.42, centreLight: 0.55, starCount: 105,
  moon: [0.925, 0.13], orion: [0.075, 0.2], churchX: 0.2,
  palms: [[0.012, 112], [0.034, 84], [0.105, 96], [0.132, 72], [0.285, 66], [0.303, 52], [0.52, 42], [0.688, 56], [0.704, 68],
    [0.812, 78], [0.868, 100], [0.886, 76], [0.976, 104]],
};
const PORTRAIT = {
  scale: 0.86, shore: 0.875, centreHeight: 0.72, centreLight: 0.8, starCount: 60,
  moon: [0.84, 0.085], orion: [0.17, 0.12], churchX: 0.34,
  palms: [[0.04, 100], [0.11, 74], [0.64, 62], [0.7, 80], [0.93, 104]],
};

const LAMP_SPACING = 118;
const LAMP_HEIGHT = 25;
const WALL_HEIGHT = 9;
const LIVE_WINDOW_COUNT = 90;
const RIPPLE_COUNT = 110;
const STROKE_HEIGHT = 2.2;

// Orion stands high over Manila at New Year: [x, y, size] around the belt.
const ORION = [[-34, -62, 2.1], [26, -54, 1.6], [-11, 3, 1.5], [0, 0, 1.5], [11, -4, 1.5], [-22, 56, 1.5], [33, 50, 2.2]];

const BOATS = [
  { length: 200, depth: 0.5, speed: 8, start: 0.2 },
  { length: 112, depth: 0.17, speed: -4.5, start: 0.7 },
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

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const pick = (list, random) => list[Math.floor(random() * list.length)];

// 0 across the middle of the screen, rising to 1 at the left and right edges.
function edgeAmount(fraction) {
  const t = clamp((Math.abs(fraction - 0.5) - 0.24) / 0.22, 0, 1);
  return t * t * (3 - 2 * t);
}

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

function drawSprite(ctx, sprite) {
  ctx.drawImage(sprite.image, -sprite.originX, -sprite.originY, sprite.width, sprite.height);
}

function fillPolygon(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fill();
}

function strokeLine(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function fillCircle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

// Roofs: y is 0 at the shore and negative upwards; s is the design scale.

function drawMast(ctx, { x, width, height }, s) {
  const mastX = x + width * 0.5;
  const top = -height - 34 * s;
  strokeLine(ctx, mastX, -height, mastX, top);
  strokeLine(ctx, mastX - 4 * s, top + 9 * s, mastX + 4 * s, top + 9 * s);
  strokeLine(ctx, mastX - 6 * s, top + 16 * s, mastX + 6 * s, top + 16 * s);
}

function drawSpire(ctx, { x, width, height }, s) {
  const centre = x + width * 0.5;
  fillPolygon(ctx, [[centre - width * 0.14, -height], [centre, -height - spireHeight(s)], [centre + width * 0.14, -height]]);
}

const spireHeight = (s) => 44 * s;

function drawWaterTank(ctx, { x, width, height }, s) {
  const left = x + width * 0.16;
  const size = Math.min(15 * s, width * 0.3);
  strokeLine(ctx, left + 1, -height, left + 1, -height - 9 * s);
  strokeLine(ctx, left + size - 1, -height, left + size - 1, -height - 9 * s);
  strokeLine(ctx, left + 1, -height, left + size - 1, -height - 8 * s);
  ctx.fillRect(left - s, -height - 19 * s, size + 2 * s, 11 * s);
  fillPolygon(ctx, [[left - s, -height - 19 * s], [left + size / 2, -height - 23 * s], [left + size + s, -height - 19 * s]]);
  ctx.fillRect(x + width * 0.58, -height - 7 * s, width * 0.3, 7 * s);
  strokeLine(ctx, x + width * 0.8, -height, x + width * 0.8, -height - 24 * s);
  strokeLine(ctx, x + width * 0.8 - 4 * s, -height - 20 * s, x + width * 0.8 + 4 * s, -height - 20 * s);
}

function drawPenthouse(ctx, { x, width, height }, s) {
  ctx.fillRect(x + width * 0.08, -height - 8 * s, width * 0.28, 8 * s);
  ctx.fillRect(x + width * 0.62, -height - 5 * s, width * 0.24, 8 * s + height * 0.03);
  strokeLine(ctx, x + width * 0.2, -height, x + width * 0.2, -height - 26 * s);
}

function drawSlantRoof(ctx, { x, width, height }, s) {
  fillPolygon(ctx, [[x, -height + 1], [x, -height - 26 * s], [x + width * 0.86, -height - 6 * s], [x + width, -height + 1]]);
}

function drawRoofSign(ctx, { x, width, height }, s) {
  const [left, right, base] = [x + width * 0.52, x + width * 0.94, -height * 0.75];
  for (let i = 0; i <= 3; i++) {
    const postX = left + ((right - left) * i) / 3;
    strokeLine(ctx, postX, base, postX, base - 8 * s);
  }
  ctx.fillRect(left, base - 24 * s, right - left, 17 * s);
}

function drawGable(ctx, { x, width, height }, s) {
  fillPolygon(ctx, [[x, -height + 1], [x + width * 0.24, -height - 13 * s], [x + width * 0.76, -height - 13 * s], [x + width, -height + 1]]);
}

function drawCross(ctx, x, y, size) {
  strokeLine(ctx, x, y, x, y - size);
  strokeLine(ctx, x - size * 0.3, y - size * 0.66, x + size * 0.3, y - size * 0.66);
}

function fillArch(ctx, x, y, width, height) {
  ctx.beginPath();
  ctx.moveTo(x - width / 2, y);
  ctx.lineTo(x - width / 2, y - height + width / 2);
  ctx.arc(x, y - height + width / 2, width / 2, Math.PI, 0);
  ctx.lineTo(x + width / 2, y);
  ctx.fill();
}

function drawBellTower(ctx, s, shade) {
  ctx.fillRect(-77 * s, -62 * s, 34 * s, 62 * s);
  ctx.fillRect(-74 * s, -92 * s, 28 * s, 30 * s);
  ctx.fillRect(-70 * s, -114 * s, 20 * s, 22 * s);
  ctx.beginPath();
  ctx.ellipse(-60 * s, -114 * s, 11 * s, 14 * s, 0, Math.PI, TAU);
  ctx.fill();
  drawCross(ctx, -60 * s, -127 * s, 13 * s);
  ctx.fillStyle = shade;
  for (const y of [-62, -92, -114]) ctx.fillRect(-79 * s, y * s, 38 * s, 2 * s);
}

function drawDome(ctx, s, shade) {
  ctx.fillRect(8 * s, -78 * s, 60 * s, 30 * s);
  ctx.beginPath();
  ctx.ellipse(38 * s, -78 * s, 30 * s, 36 * s, 0, Math.PI, TAU);
  ctx.fill();
  ctx.fillRect(32 * s, -124 * s, 12 * s, 13 * s);
  ctx.beginPath();
  ctx.ellipse(38 * s, -124 * s, 7 * s, 8 * s, 0, Math.PI, TAU);
  ctx.fill();
  drawCross(ctx, 38 * s, -131 * s, 15 * s);
  ctx.save();
  ctx.strokeStyle = shade;
  for (const rib of [0.33, 0.72]) {
    ctx.beginPath();
    ctx.ellipse(38 * s, -78 * s, 30 * s * rib, 36 * s, 0, Math.PI, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = shade;
  ctx.fillRect(5 * s, -79 * s, 66 * s, 2.4 * s);
  ctx.restore();
}

function drawChurch(ctx, church, s) {
  const shade = mix(CHURCH_STONE, NEAR_INK, 0.6);
  ctx.save();
  ctx.translate(church.x + church.width / 2, 0);
  ctx.fillStyle = CHURCH_STONE;
  ctx.strokeStyle = CHURCH_STONE;
  drawDome(ctx, s, shade);
  ctx.fillRect(-42 * s, -46 * s, 134 * s, 46 * s);
  fillPolygon(ctx, [[-46 * s, -46 * s], [-18 * s, -72 * s], [10 * s, -46 * s]]);
  drawBellTower(ctx, s, shade);
  ctx.fillRect(-42 * s, -47 * s, 136 * s, 2 * s);
  ctx.fillRect(10 * s, -46 * s, 1.6 * s, 46 * s);
  ctx.fillStyle = AMBER;
  fillArch(ctx, -18 * s, 0, 13 * s, 30 * s);
  fillArch(ctx, -60 * s, -68 * s, 8 * s, 17 * s);
  fillArch(ctx, -60 * s, -97 * s, 6 * s, 12 * s);
  for (const x of [20, 32, 44, 56]) fillArch(ctx, x * s, -56 * s, 5 * s, 13 * s);
  ctx.fillStyle = CREAM;
  for (const x of [26, 44, 62, 80]) fillArch(ctx, x * s, -14 * s, 6 * s, 18 * s);
  fillCircle(ctx, -18 * s, -47 * s, 4.5 * s);
  ctx.restore();
}

function blockRect(building, [left, width, bottom, top]) {
  return {
    x: building.x + building.width * left,
    width: building.width * width,
    bottom: building.height * bottom,
    top: building.height * top,
  };
}

function drawBuilding(ctx, building, s) {
  if (building.shape === 'church') {
    drawChurch(ctx, building, s);
    return;
  }
  const shape = SHAPES[building.shape];
  ctx.fillStyle = building.ink;
  ctx.strokeStyle = building.ink;
  shape.roof(ctx, building, s);
  for (const block of shape.blocks) {
    const rect = blockRect(building, block);
    ctx.fillStyle = building.ink;
    ctx.fillRect(rect.x, -rect.top, rect.width, rect.top - rect.bottom + 1);
    ctx.fillStyle = building.trim;
    ctx.fillRect(rect.x + rect.width * 0.8, -rect.top, rect.width * 0.2, rect.top - rect.bottom + 1);
    ctx.fillRect(rect.x, -rect.top, rect.width, Math.max(1, 1.5 * s));
  }
}

function blockWindows(building, block, s, random) {
  const { cell, pane } = building.layer;
  const rect = blockRect(building, block);
  const wide = building.wideWindows ? 1.9 : 1;
  const [cellX, cellY] = [cell[0] * wide * s, cell[1] * s];
  const [paneX, paneY] = [pane[0] * (wide > 1 ? 2.3 : 1) * s, pane[1] * s];
  const columns = Math.floor((rect.width - 4 * s) / cellX);
  const rows = Math.floor((rect.top - rect.bottom - 6 * s) / cellY);
  const inset = (rect.width - columns * cellX + cellX - paneX) / 2;
  const windows = [];
  for (let row = 0; row < rows; row++) {
    const floorShare = building.litShare * (0.4 + random() * 1.2);
    for (let column = 0; column < columns; column++) {
      windows.push({
        x: rect.x + inset + column * cellX,
        y: -rect.top + 6 * s + row * cellY,
        width: paneX,
        height: paneY,
        color: pick(WINDOW_COLORS, random),
        alpha: building.light * (0.6 + random() * 0.4),
        lit: random() < floorShare,
      });
    }
  }
  return windows;
}

function createBuilding(shape, x, width, height, layer, plan, view, random) {
  const edge = edgeAmount((x + width / 2) / view.width);
  const ink = mix(layer.ink, NEAR_INK, random() * 0.22);
  const building = {
    shape, x, width, height, layer, ink,
    trim: mix(ink, STONE, 0.3),
    light: layer.light * (plan.centreLight + (1 - plan.centreLight) * edge),
    litShare: 0.16 + random() * 0.26,
    wideWindows: random() < 0.25,
    windows: [],
  };
  if (SHAPES[shape]) {
    building.windows = SHAPES[shape].blocks.reduce(
      (all, block) => all.concat(blockWindows(building, block, view.scale, random)), []);
  }
  return building;
}

function buildLayer(layer, plan, view, random) {
  const s = view.scale;
  const landmarks = (layer.landmarks || []).map((spec) => {
    const centre = (spec.shape === 'church' ? plan.churchX : spec.x) * view.width;
    const building = createBuilding(spec.shape, centre - (spec.width * s) / 2, spec.width * s, spec.height * s, layer, plan, view, random);
    building.beacon = spec.beacon;
    return building;
  });
  const buildings = [];
  let x = -20 * s;
  for (let i = 0; x < view.width; i++) {
    const [shape, designWidth, designHeight] = layer.row[i % layer.row.length];
    const width = designWidth * s * (0.88 + random() * 0.24);
    const blocker = landmarks.find((mark) => x < mark.x + mark.width && x + width > mark.x);
    if (blocker) {
      x = blocker.x + blocker.width + 2 * s;
      continue;
    }
    const lowest = layer.minRise || plan.centreHeight;
    const rise = lowest + (1 - lowest) * edgeAmount((x + width / 2) / view.width);
    const height = designHeight * s * rise * (0.88 + random() * 0.24);
    buildings.push(createBuilding(shape, x, width, height, layer, plan, view, random));
    x += width + random() * layer.gap * s;
  }
  return buildings.concat(landmarks);
}

function isHidden(pane, index, buildings) {
  return buildings.some((other, i) => i > index
    && pane.x + pane.width > other.x && pane.x < other.x + other.width
    && -pane.y < other.height + 26);
}

// Takes windows out of the static picture so a frame can switch them on and off.
function takeLiveWindows(buildings, random) {
  const candidates = buildings.reduce((all, building, index) => all.concat(
    building.windows.filter(() => random() < 0.07).filter((pane) => !isHidden(pane, index, buildings))), []);
  const step = Math.max(1, candidates.length / LIVE_WINDOW_COUNT);
  const live = [];
  for (let i = 0; i < candidates.length; i += step) live.push(candidates[Math.floor(i)]);
  live.forEach((pane) => {
    pane.lit = false;
    pane.speed = TAU / (18 + random() * 34);
    pane.phase = random() * TAU;
  });
  return live;
}

function drawWindows(ctx, building) {
  for (const pane of building.windows) {
    ctx.globalAlpha = pane.lit ? pane.alpha : 0.22;
    ctx.fillStyle = pane.lit ? pane.color : STONE;
    ctx.fillRect(pane.x, pane.y, pane.width, pane.height);
  }
  ctx.globalAlpha = 1;
}

function drawBalconies(ctx, building, s) {
  if (!SHAPES[building.shape] || !SHAPES[building.shape].balconies) return;
  ctx.fillStyle = building.trim;
  const step = building.layer.cell[1] * s;
  for (let y = 12 * s; y < building.height * 0.97; y += step) {
    ctx.fillRect(building.x - 2 * s, -building.height + y, building.width * 0.16, Math.max(1, 1.3 * s));
    ctx.fillRect(building.x + building.width * 0.84, -building.height + y, building.width * 0.16 + 2 * s, Math.max(1, 1.3 * s));
  }
}

function buildSkyline(buildings, view) {
  const s = view.scale;
  const bandHeight = Math.ceil(400 * s);
  return createSprite(view.width, bandHeight, view.dpr, 0, bandHeight, (ctx) => {
    const haze = ctx.createLinearGradient(0, 0, 0, -bandHeight * 0.8);
    haze.addColorStop(0, 'rgba(214, 150, 74, 0.15)');
    haze.addColorStop(1, 'rgba(214, 150, 74, 0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, -bandHeight, view.width, bandHeight);
    ctx.lineWidth = Math.max(1, 1.4 * s);
    for (const building of buildings) {
      drawBuilding(ctx, building, s);
      drawWindows(ctx, building);
      drawBalconies(ctx, building, s);
    }
  });
}

function drawFrond(ctx, x, y, angle, length) {
  const point = (t) => [
    x + Math.cos(angle) * length * t,
    y + Math.sin(angle) * length * t + length * 0.7 * t * t,
  ];
  ctx.beginPath();
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const [px, py] = point(t);
    const leaflet = length * 0.3 * Math.sin(Math.PI * (0.12 + t * 0.8));
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(angle) * leaflet * 0.55, py + leaflet);
    if (i < 10) {
      ctx.moveTo(px, py);
      ctx.lineTo(...point((i + 1) / 10));
    }
  }
  ctx.stroke();
}

function drawPalm(ctx, x, height, s, random) {
  const lean = (random() - 0.5) * 0.34 * height;
  const [topX, topY] = [x + lean, -height];
  const thick = Math.max(1.6, height * 0.03);
  ctx.beginPath();
  ctx.moveTo(x - thick, 0);
  ctx.quadraticCurveTo(x - thick * 0.6 + lean * 0.2, -height * 0.55, topX - thick * 0.5, topY);
  ctx.lineTo(topX + thick * 0.5, topY);
  ctx.quadraticCurveTo(x + thick * 0.7 + lean * 0.2, -height * 0.55, x + thick, 0);
  ctx.fill();
  ctx.lineWidth = Math.max(1, 1.5 * s);
  const fronds = 9;
  for (let i = 0; i < fronds; i++) {
    const angle = -Math.PI * 0.99 + (Math.PI * 0.98 * i) / (fronds - 1) + (random() - 0.5) * 0.16;
    drawFrond(ctx, topX, topY, angle, height * (0.4 + random() * 0.08));
  }
  for (const side of [-1, 0, 1]) fillCircle(ctx, topX + side * thick, topY + thick * 1.3, thick * 0.75);
}

function drawLamp(ctx, x, s) {
  ctx.fillStyle = PALM_INK;
  ctx.fillRect(x - 0.8 * s, -(LAMP_HEIGHT + WALL_HEIGHT) * s, Math.max(1, 1.6 * s), LAMP_HEIGHT * s);
  ctx.fillStyle = 'rgba(240, 190, 110, 0.13)';
  fillCircle(ctx, x, -(LAMP_HEIGHT + WALL_HEIGHT) * s, 8 * s);
  ctx.fillStyle = CREAM;
  fillCircle(ctx, x, -(LAMP_HEIGHT + WALL_HEIGHT) * s, 2.6 * s);
}

function drawSeawall(ctx, view, random) {
  const s = view.scale;
  ctx.fillStyle = NEAR_INK;
  ctx.fillRect(0, -WALL_HEIGHT * s, view.width, WALL_HEIGHT * s + 2);
  ctx.fillStyle = STONE;
  ctx.fillRect(0, -WALL_HEIGHT * s, view.width, Math.max(1, 1.5 * s));
  for (let x = -6 * s; x < view.width; x += (7 + random() * 12) * s) {
    const [width, height] = [(9 + random() * 10) * s, (4 + random() * 5) * s];
    ctx.fillStyle = mix(NEAR_INK, STONE, 0.12 + random() * 0.32);
    fillPolygon(ctx, [[x, 3 * s], [x + width * 0.2, -height * 0.8], [x + width * 0.65, -height], [x + width, 3 * s]]);
  }
}

function lampPositions(view) {
  const count = Math.max(4, Math.round(view.width / (LAMP_SPACING * view.scale)));
  return Array.from({ length: count }, (_, i) => ((i + 0.5) / count) * view.width);
}

function buildShore(plan, view, random) {
  const s = view.scale;
  const above = Math.ceil(170 * s);
  const below = Math.ceil(6 * s);
  return createSprite(view.width, above + below, view.dpr, 0, above, (ctx) => {
    lampPositions(view).forEach((x) => drawLamp(ctx, x, s));
    ctx.fillStyle = PALM_INK;
    ctx.strokeStyle = PALM_INK;
    for (const [x, height] of plan.palms) drawPalm(ctx, x * view.width, (height + WALL_HEIGHT) * s, s, random);
    drawSeawall(ctx, view, random);
  });
}

function buildWater(view) {
  return createSprite(view.width, view.waterHeight, view.dpr, 0, 0, (ctx) => {
    const depth = ctx.createLinearGradient(0, 0, 0, view.waterHeight);
    depth.addColorStop(0, 'rgba(3, 12, 15, 0.72)');
    depth.addColorStop(1, 'rgba(3, 12, 15, 0.3)');
    ctx.fillStyle = depth;
    ctx.fillRect(0, 0, view.width, view.waterHeight);
  });
}

function buildRipples(view, random) {
  return Array.from({ length: RIPPLE_COUNT }, () => {
    const depth = Math.pow(random(), 1.3);
    return {
      x: random() * view.width,
      y: 5 + depth * view.waterHeight,
      width: (12 + depth * 62) * view.scale * (0.6 + random() * 0.8),
      drift: (4 + depth * 16) * view.scale,
      alpha: 0.16 + random() * 0.24,
      speed: 0.25 + random() * 0.3,
      phase: random() * TAU,
    };
  });
}

function createColumn(x, color, strength, width, random) {
  return { x, top: 0, color, strength, width, phase: random() * TAU };
}

// One broken vertical reflection per lamp and per few lit windows, plus the beacon and the moon.
function buildReflections(buildings, plan, view, random) {
  const s = view.scale;
  const lamps = lampPositions(view).map((x) => createColumn(x, CREAM, 0.8, 9 * s, random));
  const windows = buildings.reduce((all, building) => {
    const lit = building.windows.filter((pane) => pane.lit);
    if (!lit.length || building.layer.ink === FAR_INK) return all;
    const count = building.height > 130 * s ? 2 : 1;
    const strength = building.light * clamp(building.height / (170 * s), 0.5, 1);
    return all.concat(Array.from({ length: count }, () => {
      const pane = pick(lit, random);
      return createColumn(pane.x, pane.color, strength, 9 * s, random);
    }));
  }, []);
  const beacon = buildings.find((building) => building.beacon);
  const churchLights = [[-60, AMBER], [-18, AMBER], [26, CREAM], [38, AMBER], [62, CREAM], [80, CREAM]].map(([x, color]) =>
    createColumn(plan.churchX * view.width + x * s, color, 0.72, 10 * s, random));
  return lamps.concat(windows, churchLights, [
    createColumn(beacon.x + beacon.width / 2, AVIATION_RED, 0.95, 9 * s, random),
    createColumn(plan.moon[0] * view.width - 50 * s, MOON, 0.6, 26 * s, random),
  ]);
}

function buildStars(plan, view, random) {
  const { width, height, scale } = view;
  const scattered = Array.from({ length: plan.starCount }, (_, i) => {
    const [x, y] = [random(), Math.pow(random(), 1.5) * 0.62];
    const behindText = x > 0.15 && x < 0.85 && y > 0.17;
    return {
      x: x * width, y: y * height,
      size: (behindText ? 0.8 : 0.9 + random() * 0.8) * Math.max(scale, 0.8),
      alpha: behindText ? 0.3 : 0.5 + random() * 0.45,
      rays: !behindText && i % 11 === 0,
    };
  });
  const orion = ORION.map(([x, y, size]) => ({
    x: plan.orion[0] * width + x * scale, y: plan.orion[1] * height + y * scale,
    size: size * Math.max(scale, 0.8), alpha: 0.95, rays: size > 2,
  }));
  const [moonX, moonY] = [plan.moon[0] * width, plan.moon[1] * height];
  const clearOfMoon = scattered.filter((star) => Math.hypot(star.x - moonX, star.y - moonY) > 60 * scale);
  return clearOfMoon.concat(orion).map((star) => Object.assign(star, {
    speed: 0.5 + random() * 0.9,
    phase: random() * TAU,
  }));
}

function buildMoon(view) {
  const radius = 36 * view.scale;
  return createSprite(radius * 2 + 4, radius * 2 + 4, view.dpr, radius + 2, radius + 2, (ctx) => {
    ctx.fillStyle = 'rgba(200, 214, 200, 0.05)';
    fillCircle(ctx, 0, 0, radius);
    ctx.rotate(0.95);
    ctx.fillStyle = MOON;
    ctx.beginPath();
    ctx.arc(0, 0, radius, -Math.PI / 2, Math.PI / 2);
    ctx.ellipse(0, 0, radius * 0.7, radius, 0, Math.PI / 2, -Math.PI / 2, true);
    ctx.fill();
  });
}

function strokeCurve(ctx, from, control, to) {
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.quadraticCurveTo(control[0], control[1], to[0], to[1]);
  ctx.stroke();
}

function drawOutrigger(ctx, floatY, armTopY) {
  strokeCurve(ctx, [-0.62, floatY], [0.3, floatY + 0.025], [0.74, floatY - 0.07]);
  for (const x of [-0.36, 0.34]) strokeCurve(ctx, [x, -0.04], [x + 0.03, armTopY], [x - 0.05, floatY]);
}

function drawHull(ctx) {
  ctx.fillStyle = HULL;
  ctx.beginPath();
  ctx.moveTo(-1, -0.15);
  ctx.quadraticCurveTo(-0.6, -0.04, 0, -0.04);
  ctx.quadraticCurveTo(0.62, -0.04, 1, -0.25);
  ctx.quadraticCurveTo(0.8, 0.06, 0.4, 0.085);
  ctx.lineTo(-0.62, 0.085);
  ctx.quadraticCurveTo(-0.9, 0.05, -1, -0.15);
  ctx.fill();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 0.018;
  strokeCurve(ctx, [-1, -0.15], [-0.6, -0.04], [0, -0.04]);
  strokeCurve(ctx, [0, -0.04], [0.62, -0.04], [1, -0.25]);
}

function drawFisher(ctx) {
  ctx.fillStyle = PALM_INK;
  fillPolygon(ctx, [[0.44, -0.03], [0.47, -0.18], [0.55, -0.2], [0.62, -0.03]]);
  fillCircle(ctx, 0.52, -0.22, 0.035);
  ctx.fillStyle = BAMBOO;
  fillPolygon(ctx, [[0.44, -0.225], [0.52, -0.3], [0.6, -0.225]]);
}

function drawCanopy(ctx) {
  ctx.strokeStyle = BAMBOO;
  ctx.lineWidth = 0.014;
  for (const x of [-0.56, -0.25, 0.06]) strokeLine(ctx, x, -0.05, x, -0.35);
  ctx.fillStyle = mix(HULL, NEAR_INK, 0.25);
  ctx.beginPath();
  ctx.moveTo(-0.66, -0.33);
  ctx.quadraticCurveTo(-0.25, -0.43, 0.16, -0.33);
  ctx.lineTo(0.16, -0.31);
  ctx.quadraticCurveTo(-0.25, -0.38, -0.66, -0.31);
  ctx.fill();
}

const LANTERN = { x: 0.13, y: -0.24 };

function drawLantern(ctx) {
  ctx.fillStyle = 'rgba(240, 180, 90, 0.14)';
  fillCircle(ctx, LANTERN.x, LANTERN.y, 0.13);
  ctx.fillStyle = CREAM;
  ctx.fillRect(LANTERN.x - 0.03, LANTERN.y - 0.045, 0.06, 0.09);
  ctx.fillStyle = AMBER;
  ctx.fillRect(LANTERN.x - 0.04, LANTERN.y - 0.06, 0.08, 0.018);
  ctx.fillRect(LANTERN.x - 0.04, LANTERN.y + 0.042, 0.08, 0.018);
}

function buildBoat(spec, view, random) {
  const half = (spec.length * view.scale) / 2;
  const sprite = createSprite(half * 2.2, half * 0.9, view.dpr, half * 1.1, half * 0.6, (ctx) => {
    ctx.scale(half, half);
    ctx.lineCap = 'round';
    ctx.strokeStyle = mix(BAMBOO, NEAR_INK, 0.45);
    ctx.lineWidth = 0.018;
    drawOutrigger(ctx, -0.1, -0.13);
    drawCanopy(ctx);
    drawHull(ctx);
    drawFisher(ctx);
    ctx.strokeStyle = BAMBOO;
    ctx.lineWidth = 0.024;
    drawOutrigger(ctx, 0.19, -0.12);
    drawLantern(ctx);
  });
  return {
    sprite, half,
    start: spec.start,
    velocity: spec.speed * view.scale,
    y: spec.depth * view.waterHeight,
    glint: createColumn(0, AMBER, 0.9, 10 * view.scale, random),
    phase: random() * TAU,
  };
}

function buildScene(view, plan) {
  const random = createRandom(SEED);
  const buildings = LAYERS.reduce((all, layer) => all.concat(buildLayer(layer, plan, view, random)), []);
  const liveWindows = takeLiveWindows(buildings, random);
  const beacon = buildings.find((building) => building.beacon);
  return {
    liveWindows,
    skyline: buildSkyline(buildings, view),
    shore: buildShore(plan, view, random),
    water: buildWater(view),
    ripples: buildRipples(view, random),
    reflections: buildReflections(buildings, plan, view, random),
    beacon: { x: beacon.x + beacon.width / 2, y: -beacon.height - spireHeight(view.scale) },
    stars: buildStars(plan, view, random),
    moon: { x: plan.moon[0] * view.width, y: plan.moon[1] * view.height, sprite: buildMoon(view) },
    boats: BOATS.map((spec) => buildBoat(spec, view, random)),
  };
}

function drawStars(ctx, stars, time) {
  ctx.fillStyle = MOON;
  for (const star of stars) {
    const { x, y, size } = star;
    ctx.globalAlpha = star.alpha * (0.74 + 0.26 * Math.sin(time * star.speed + star.phase));
    fillCircle(ctx, x, y, size);
    if (!star.rays) continue;
    ctx.fillRect(x - size * 3.4, y - 0.4, size * 6.8, 0.8);
    ctx.fillRect(x - 0.4, y - size * 3.4, 0.8, size * 6.8);
  }
  ctx.globalAlpha = 1;
}

function drawLiveWindows(ctx, windows, time) {
  for (const pane of windows) {
    const level = clamp(0.5 + 5 * Math.sin(time * pane.speed + pane.phase), 0, 1);
    if (level === 0) continue;
    ctx.globalAlpha = pane.alpha * level;
    ctx.fillStyle = pane.color;
    ctx.fillRect(pane.x, pane.y, pane.width, pane.height);
  }
  ctx.globalAlpha = 1;
}

const beaconLevel = (time) => 0.6 + 0.4 * Math.sin(time * 1.3);

function drawBeacon(ctx, beacon, s, time) {
  ctx.fillStyle = AVIATION_RED;
  ctx.globalAlpha = 0.16 * beaconLevel(time);
  fillCircle(ctx, beacon.x, beacon.y, 8 * s);
  ctx.globalAlpha = beaconLevel(time);
  fillCircle(ctx, beacon.x, beacon.y, 2.8 * s);
  ctx.globalAlpha = 1;
}

function drawRipples(ctx, ripples, time) {
  ctx.fillStyle = RIPPLE;
  for (const ripple of ripples) {
    const swell = Math.sin(time * ripple.speed + ripple.phase);
    const width = ripple.width * (0.7 + 0.3 * swell);
    ctx.globalAlpha = ripple.alpha * (0.7 + 0.3 * swell);
    ctx.fillRect(ripple.x + ripple.drift * Math.sin(time * 0.3 + ripple.phase) - width / 2, ripple.y, width, 1.2);
  }
  ctx.globalAlpha = 1;
}

// Strokes widen, spread and fade as the reflection comes towards the viewer.
function drawReflection(ctx, column, view, time) {
  const reach = view.waterHeight * column.strength;
  ctx.fillStyle = column.color;
  for (let row = 0; ; row++) {
    const stagger = 2.2 * Math.sin(row * 3.7 + column.phase * 5);
    const offset = (7 + row * 5.5 + row * row * 0.32 + stagger) * view.scale;
    if (offset > reach) break;
    const near = offset / view.waterHeight;
    const swell = Math.sin(time * 0.9 + row * 2.1 + column.phase);
    const width = column.width * (1 + near * 2.2) * (0.62 + 0.38 * swell);
    const shift = Math.sin(time * 0.55 + row * 1.3 + column.phase) * (1 + near * 7) * view.scale;
    ctx.globalAlpha = column.strength * (1 - (offset * offset) / (reach * reach)) * (0.75 + 0.25 * swell);
    ctx.fillRect(column.x + shift - width / 2, column.top + offset, width, STROKE_HEIGHT);
  }
  ctx.globalAlpha = 1;
}

function drawBoat(ctx, boat, view, time) {
  const track = view.width + boat.half * 2.4;
  const travelled = boat.start * track + boat.velocity * time;
  const x = ((travelled % track) + track) % track - boat.half * 1.2;
  const facing = boat.velocity < 0 ? -1 : 1;
  const bob = Math.sin(time * 0.8 + boat.phase) * boat.half * 0.014;

  boat.glint.x = x + facing * LANTERN.x * boat.half;
  boat.glint.top = boat.y + boat.half * 0.16;
  drawReflection(ctx, boat.glint, view, time);
  ctx.save();
  ctx.translate(x, boat.y + bob);
  ctx.scale(facing, 1);
  ctx.rotate(Math.sin(time * 0.6 + boat.phase) * 0.012);
  drawSprite(ctx, boat.sprite);
  ctx.restore();
}

function drawScene(ctx, scene, view, time) {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.width, view.height);
  drawStars(ctx, scene.stars, time);
  ctx.save();
  ctx.translate(scene.moon.x, scene.moon.y);
  drawSprite(ctx, scene.moon.sprite);
  ctx.restore();

  ctx.translate(0, view.shoreY);
  drawSprite(ctx, scene.skyline);
  drawLiveWindows(ctx, scene.liveWindows, time);
  drawBeacon(ctx, scene.beacon, view.scale, time);
  drawSprite(ctx, scene.water);
  drawRipples(ctx, scene.ripples, time);
  for (const column of scene.reflections) drawReflection(ctx, column, view, time);
  drawSprite(ctx, scene.shore);
  // The far boat is listed last, so draw from the horizon forwards.
  for (let i = scene.boats.length - 1; i >= 0; i--) drawBoat(ctx, scene.boats[i], view, time);
}

function measureView(plan, width, height, dpr) {
  const shoreY = Math.round(height * plan.shore);
  return { width, height, dpr, scale: (height / DESIGN_HEIGHT) * plan.scale, shoreY, waterHeight: height - shoreY };
}

export function createBay(canvas) {
  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let running = false;
  let frameId = 0;
  let view = null;
  let scene = null;
  let time = STATIC_TIME;
  let lastNow = 0;

  function layout() {
    const [width, height] = [window.innerWidth, window.innerHeight];
    const plan = width >= height ? LANDSCAPE : PORTRAIT;
    view = measureView(plan, width, height, Math.min(window.devicePixelRatio || 1, MAX_DPR));
    canvas.width = Math.round(width * view.dpr);
    canvas.height = Math.round(height * view.dpr);
    scene = buildScene(view, plan);
    drawScene(ctx, scene, view, time);
  }

  function tick(now) {
    time += clamp((now - lastNow) / 1000, 0, MAX_STEP);
    lastNow = now;
    drawScene(ctx, scene, view, time);
    frameId = requestAnimationFrame(tick);
  }

  function start() {
    if (running) return;
    running = true;
    lastNow = performance.now();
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
