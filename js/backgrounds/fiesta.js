// Fiesta: cut-paper banderitas fanned from bamboo poles over a barangay street at night.
// Flags come from pre-rendered sheets; the street is one static layer.

const MAX_DPR = 1.5;
const MAX_STEP = 0.05;
const SEED = 1231;
const STATIC_TIME = 6;
const TAU = Math.PI * 2;

const NIGHT = '#0b1a1e';
const PAPER = {
  tomato: '#d8432b',
  marigold: '#eda52e',
  leaf: '#43944f',
  sky: '#4b9dc2',
  pink: '#d84a80',
  cream: '#f0e0bb',
};
const { tomato, marigold, leaf, sky, pink, cream } = PAPER;
const PAPER_COLORS = [tomato, marigold, leaf, sky, pink, cream];

const FLAG_ASPECT = 0.8;
const FLAG_PITCH = 1.24;
const SHEET_PADDING = 2;
const FOLD_HEIGHT = 0.07;

// night: how far the paper sinks into the dark; bands: slices used to bend a flag.
const DEPTHS = {
  far: { night: 0.62, bands: 1, string: '#2b3a39', stringWidth: 0.8 },
  mid: { night: 0.36, bands: 2, string: '#4a5048', stringWidth: 1.1 },
  near: { night: 0.1, bands: 3, string: '#7d755f', stringWidth: 1.6 },
};

const GUST_SECONDS = 17;
const GUST_WIDTH = 0.13;
const GUST_TRAVEL = 3;
const GUST_LEAN = 0.62;
const SWAY_LEAN = 0.09;
const RIPPLE_LEAN = 0.13;
const STRING_TILT = 0.45;
const SAG_BREATH = 0.05;

const ALL = PAPER_COLORS;
const WARM = [tomato, cream, marigold, pink];
const COOL = [sky, marigold, leaf, cream];

// Positions are fractions of the viewport, sizes (flag height) of the layout unit.
// Flags grow from the pole towards the viewer; range leaves bare string at the knots.
const LANDSCAPE = {
  unit: (w, h) => Math.min(h, w * 0.5625),
  poles: [{ x: 0.112, top: 0.1, lean: -0.012 }, { x: 0.893, top: 0.075, lean: 0.01 }],
  strings: [
    { from: [0.112, 0.1], to: [0.893, 0.075], sag: 0.05, size: [0.021, 0.021], depth: 'far', shapes: ['zigzag'], colors: COOL },
    { from: [-0.02, 0.04], to: [0.893, 0.075], sag: 0.062, size: [0.026, 0.02], depth: 'far', shapes: ['pennant'], colors: WARM },
    { from: [0.112, 0.1], to: [1.02, 0.01], sag: 0.045, size: [0.02, 0.027], depth: 'far', shapes: ['scallop'], colors: ALL },
    { from: [0.112, 0.1], to: [-0.02, 0.8], sag: 0.05, size: [0.03, 0.042], depth: 'mid', shapes: ['pennant'], colors: COOL },
    { from: [0.893, 0.075], to: [1.02, 0.68], sag: 0.05, size: [0.03, 0.042], depth: 'mid', shapes: ['zigzag'], colors: WARM },
    { from: [0.112, 0.1], to: [0.68, -0.04], sag: 0.03, size: [0.031, 0.05], depth: 'mid', shapes: ['swallow', 'zigzag'], colors: COOL },
    { from: [0.893, 0.075], to: [0.36, -0.04], sag: 0.035, size: [0.031, 0.05], depth: 'mid', shapes: ['fringe'], colors: WARM },
    { from: [0.112, 0.1], to: [0.37, -0.05], sag: 0.012, size: [0.045, 0.072], depth: 'near', shapes: ['scallop', 'fringe'], colors: ALL },
    { from: [0.893, 0.075], to: [0.65, -0.05], sag: 0.014, size: [0.045, 0.072], depth: 'near', shapes: ['zigzag', 'swallow'], colors: ALL },
    { from: [0.112, 0.1], to: [-0.02, -0.02], sag: 0.012, size: [0.05, 0.075], depth: 'near', shapes: ['zigzag'], colors: WARM },
    { from: [0.893, 0.075], to: [1.02, -0.03], sag: 0.012, size: [0.05, 0.075], depth: 'near', shapes: ['scallop'], colors: COOL },
    { from: [0.112, 0.1], to: [-0.02, 0.47], sag: 0.05, size: [0.05, 0.085], depth: 'near', shapes: ['fringe', 'scallop'], colors: ALL },
    { from: [0.893, 0.075], to: [1.02, 0.42], sag: 0.05, size: [0.05, 0.085], depth: 'near', shapes: ['swallow', 'fringe'], colors: ALL },
  ],
  ridge: 0.075,
  houses: [
    { x: 0.17, size: 0.19, kind: 'nipa', lit: true },
    { x: 0.29, size: 0.17, kind: 'yero' },
    { x: 0.405, size: 0.13, kind: 'nipa' },
    { x: 0.52, size: 0.16, kind: 'slab' },
    { x: 0.635, size: 0.14, kind: 'nipa' },
    { x: 0.745, size: 0.17, kind: 'yero', lit: true },
    { x: 0.86, size: 0.2, kind: 'slab', lit: true },
  ],
  post: { x: 0.95, top: 0.66, drops: [[0.82, 0.9], [0.736, 0.906]] },
  banana: { x: 0.035, reach: 0.3 },
};
const PORTRAIT = {
  unit: (w, h) => Math.min(w, h * 0.5),
  poles: [{ x: 0.07, top: 0.19, lean: -0.02 }, { x: 0.94, top: 0.165, lean: 0.015 }],
  strings: [
    { from: [0.07, 0.19], to: [0.94, 0.165], sag: 0.045, size: [0.04, 0.04], depth: 'far', shapes: ['zigzag'], colors: COOL },
    { from: [0.07, 0.19], to: [1.05, 0.06], sag: 0.045, size: [0.04, 0.052], depth: 'far', shapes: ['pennant'], colors: WARM },
    { from: [-0.05, 0.07], to: [0.94, 0.165], sag: 0.03, size: [0.055, 0.045], depth: 'far', shapes: ['scallop'], colors: ALL },
    { from: [0.07, 0.19], to: [-0.06, 0.42], sag: 0.02, size: [0.06, 0.08], depth: 'mid', shapes: ['pennant'], colors: COOL },
    { from: [0.94, 0.165], to: [1.06, 0.4], sag: 0.02, size: [0.06, 0.08], depth: 'mid', shapes: ['zigzag'], colors: WARM },
    { from: [0.07, 0.19], to: [0.95, -0.03], sag: 0.025, size: [0.065, 0.1], depth: 'mid', shapes: ['swallow', 'zigzag'], colors: COOL },
    { from: [0.94, 0.165], to: [0.12, -0.03], sag: 0.03, size: [0.065, 0.1], depth: 'mid', shapes: ['fringe'], colors: WARM },
    { from: [0.07, 0.19], to: [0.5, -0.03], sag: 0.01, size: [0.09, 0.14], depth: 'near', shapes: ['scallop', 'fringe'], colors: ALL },
    { from: [0.94, 0.165], to: [0.62, -0.03], sag: 0.01, size: [0.09, 0.14], depth: 'near', shapes: ['zigzag', 'swallow'], colors: ALL },
  ],
  ridge: 0.13,
  houses: [
    { x: 0.27, size: 0.36, kind: 'nipa', lit: true },
    { x: 0.56, size: 0.3, kind: 'yero' },
    { x: 0.8, size: 0.32, kind: 'slab', lit: true },
  ],
  post: { x: 0.93, top: 0.77, drops: [[0.72, 0.926], [0.535, 0.922]] },
  banana: { x: 0.05, reach: 0.36 },
};

const STREET = {
  back: '#10252a',
  front: '#050d10',
  line: '#22383a',
  rim: '#3b4a42',
  window: '#e3a044',
  windowDim: '#8a5a26',
  bamboo: '#39402a',
  bambooDark: '#1d2418',
  wire: '#2c3c3c',
  leaves: ['#12301f', '#1a3d26', '#23492b'],
  rib: '#48663a',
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

const lerp = (a, b, t) => a + (b - a) * t;

function createLayer(width, height) {
  const image = document.createElement('canvas');
  image.width = Math.ceil(width);
  image.height = Math.ceil(height);
  return image;
}

function tracePolygon(ctx, points) {
  ctx.moveTo(points[0][0], points[0][1]);
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
}

function fillPolygon(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  tracePolygon(ctx, points);
  ctx.fill();
}

function strokeLine(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.stroke();
}

// --- Flags: outlines and cut-outs live in a unit square, y down from the string.

const range = (count, make) => Array.from({ length: count }, (_, i) => make(i));

function diamond(x, y, radius, stretch = 1) {
  const ry = radius * FLAG_ASPECT * stretch;
  return [[x, y - ry], [x + radius, y], [x, y + ry], [x - radius, y]];
}

function petal(x, y, angle, inner, outer, width) {
  const point = (r, a) => [x + Math.cos(a) * r, y + Math.sin(a) * r * FLAG_ASPECT];
  const middle = (inner + outer) / 2;
  return [point(inner, angle), point(middle, angle - width), point(outer, angle), point(middle, angle + width)];
}

function chevron(y, drop, thickness) {
  return [[0.14, y], [0.5, y + drop], [0.86, y], [0.86, y + thickness], [0.5, y + drop + thickness], [0.14, y + thickness]];
}

function toothedEdge(count, top) {
  return range(count * 2, (i) => [1 - (i + 1) / (count * 2), i % 2 ? top : 1]);
}

function scallopedEdge(count, top) {
  const steps = 8;
  return range(count * steps, (i) => [
    1 - (i + 1) / (count * steps),
    top + (1 - top) * Math.sin((((i + 1) % steps) / steps) * Math.PI),
  ]);
}

const SHAPES = {
  zigzag: {
    outline: [[0, 0], [1, 0], [1, 0.82], ...toothedEdge(4, 0.82)],
    cuts: [
      ...range(4, (i) => petal(0.5, 0.42, (i * TAU) / 4, 0.06, 0.29, 0.5)),
      ...[[0.17, 0.2], [0.83, 0.2], [0.17, 0.62], [0.83, 0.62]].map(([x, y]) => diamond(x, y, 0.075)),
      ...range(4, (i) => diamond((i + 0.5) / 4, 0.82, 0.055, 1.3)),
    ],
  },
  scallop: {
    outline: [[0, 0], [1, 0], [1, 0.82], ...scallopedEdge(3, 0.82)],
    cuts: [
      ...range(6, (i) => petal(0.5, 0.42, (i * TAU) / 6 + TAU / 12, 0.07, 0.3, 0.32)),
      ...range(3, (i) => diamond((i + 0.5) / 3, 0.83, 0.07)),
      ...[0.12, 0.88].map((x) => diamond(x, 0.42, 0.055, 2)),
    ],
  },
  fringe: {
    outline: [[0, 0], [1, 0], [1, 1], [0, 1]],
    cuts: [
      ...range(3, (i) => diamond(0.2 + i * 0.3, 0.3, 0.115)),
      ...range(4, (i) => diamond(0.05 + i * 0.3, 0.46, 0.045)),
      ...range(7, (i) => {
        const x = (i + 1) / 8;
        return [[x, 0.58], [x + 0.022, 0.64], [x + 0.022, 1.02], [x - 0.022, 1.02], [x - 0.022, 0.64]];
      }),
    ],
  },
  swallow: {
    outline: [[0, 0], [1, 0], [1, 1], [0.5, 0.74], [0, 1]],
    cuts: [
      diamond(0.5, 0.25, 0.13),
      ...[0.2, 0.8].map((x) => diamond(x, 0.25, 0.075)),
      chevron(0.6, -0.14, 0.06),
      chevron(0.75, -0.14, 0.06),
    ],
  },
  pennant: {
    outline: [[0, 0], [1, 0], [0.5, 1]],
    cuts: [
      ...[0.26, 0.5, 0.74].map((x) => diamond(x, 0.2, 0.085)),
      diamond(0.5, 0.44, 0.11),
      diamond(0.5, 0.66, 0.06),
    ],
  },
};
const SHAPE_NAMES = Object.keys(SHAPES);

function drawPaper(ctx, shape, color) {
  fillPolygon(ctx, shape.outline, color);
  ctx.save();
  ctx.clip();
  // The paper was folded in half to cut it, so one side catches less light.
  ctx.fillStyle = 'rgba(8, 18, 22, 0.13)';
  ctx.fillRect(0, 0, 0.5, 1);
  const shade = ctx.createLinearGradient(0, 0, 0, 1);
  shade.addColorStop(0, 'rgba(8, 18, 22, 0.3)');
  shade.addColorStop(0.45, 'rgba(8, 18, 22, 0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1, 1);
  ctx.fillStyle = 'rgba(8, 18, 22, 0.32)';
  ctx.fillRect(0, 0, 1, FOLD_HEIGHT);
  ctx.restore();

  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  shape.cuts.forEach((cut) => tracePolygon(ctx, cut));
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
}

// One sheet per depth: a row for each shape, a column for each paper colour.
function buildSheet(flagHeight, night) {
  const height = Math.ceil(flagHeight);
  const width = Math.ceil(flagHeight * FLAG_ASPECT);
  const cellWidth = width + SHEET_PADDING * 2;
  const cellHeight = height + SHEET_PADDING * 2;
  const image = createLayer(cellWidth * PAPER_COLORS.length, cellHeight * SHAPE_NAMES.length);
  const ctx = image.getContext('2d');
  SHAPE_NAMES.forEach((name, row) => {
    PAPER_COLORS.forEach((color, column) => {
      ctx.setTransform(width, 0, 0, height, column * cellWidth + SHEET_PADDING, row * cellHeight + SHEET_PADDING);
      drawPaper(ctx, SHAPES[name], mix(color, NIGHT, night));
    });
  });
  const cell = (name, color) => ({
    x: PAPER_COLORS.indexOf(color) * cellWidth + SHEET_PADDING,
    y: SHAPE_NAMES.indexOf(name) * cellHeight + SHEET_PADDING,
  });
  return { image, width, height, cell };
}

function buildSheets(plan, view) {
  const unit = plan.unit(view.width, view.height);
  const sheets = {};
  Object.keys(DEPTHS).forEach((depth) => {
    const sizes = plan.strings.filter((s) => s.depth === depth).map((s) => Math.max(s.size[0], s.size[1]));
    sheets[depth] = buildSheet(Math.max(...sizes) * unit * view.dpr, DEPTHS[depth].night);
  });
  return sheets;
}

function buildFlags(spec, length, unit, sheet, random) {
  const flags = [];
  let t = (spec.size[0] * unit * 1.1) / length;
  while (t < 1) {
    const height = lerp(spec.size[0], spec.size[1], t) * unit;
    const step = (height * FLAG_ASPECT * FLAG_PITCH) / length;
    const index = flags.length;
    flags.push({
      t: t + step / 2,
      height,
      cell: sheet.cell(spec.shapes[index % spec.shapes.length], spec.colors[index % spec.colors.length]),
      phase: index * 0.55 + random() * 1.8,
      pace: 0.85 + random() * 0.3,
    });
    t += step;
  }
  return flags;
}

function buildString(spec, plan, view, sheets, random) {
  const [x1, y1] = [spec.from[0] * view.width, spec.from[1] * view.height];
  const [x2, y2] = [spec.to[0] * view.width, spec.to[1] * view.height];
  const sheet = sheets[spec.depth];
  return {
    x1, y1, x2, y2, sheet,
    sag: spec.sag * view.height,
    depth: DEPTHS[spec.depth],
    flags: buildFlags(spec, Math.hypot(x2 - x1, y2 - y1), plan.unit(view.width, view.height), sheet, random),
    phase: random() * TAU,
    gustOffset: random(),
    // Wind blows to the right, whichever end the string starts from.
    gustForward: x2 > x1,
  };
}

// --- Street: a static silhouette along the bottom, drawn once per layout.

function drawPole(ctx, pole, view, unit) {
  const top = pole.top * view.height - unit * 0.02;
  const bottom = view.height;
  const x = (y) => pole.x * view.width - pole.lean * view.width * ((y - top) / (bottom - top));
  const halfWidth = (y) => unit * lerp(0.0028, 0.0052, (y - top) / (bottom - top));
  const side = (offset, y) => [x(y) + halfWidth(y) * offset, y];
  fillPolygon(ctx, [side(-1, top), side(1, top), side(1, bottom), side(-1, bottom)], STREET.bambooDark);
  fillPolygon(ctx, [side(-0.7, top), side(0.1, top), side(0.1, bottom), side(-0.7, bottom)], STREET.bamboo);
  ctx.strokeStyle = STREET.bambooDark;
  ctx.lineWidth = Math.max(1, unit * 0.0022);
  for (let y = top + unit * 0.05; y < bottom; y += unit * 0.062) {
    strokeLine(ctx, [side(-1.35, y), side(1.35, y)]);
  }
  ctx.strokeStyle = DEPTHS.near.string;
  for (let i = 0; i < 4; i++) {
    const y = pole.top * view.height + (i - 1.5) * unit * 0.0035;
    strokeLine(ctx, [side(-1.3, y + 1), side(1.3, y - 1)]);
  }
}

function drawBackRow(ctx, view, height, random) {
  const base = view.height;
  const points = [[0, base]];
  let x = -height * 0.4;
  while (x < view.width) {
    const width = height * (0.9 + random() * 0.9);
    const eave = base - height * (0.5 + random() * 0.2);
    const peak = eave - height * (0.18 + random() * 0.2);
    points.push([x, eave], [x + width * (0.3 + random() * 0.4), peak], [x + width, eave]);
    x += width;
  }
  points.push([view.width, base]);
  fillPolygon(ctx, points, STREET.back);
}

function drawWindow(ctx, x, y, width, height, lit, slats) {
  ctx.fillStyle = lit ? STREET.window : STREET.line;
  ctx.fillRect(x, y, width, height);
  if (lit) {
    ctx.fillStyle = STREET.windowDim;
    ctx.fillRect(x, y, width, height * 0.3);
  }
  ctx.fillStyle = STREET.front;
  ctx.fillRect(x + width * 0.47, y, width * 0.06, height);
  for (let i = 1; i < slats; i++) ctx.fillRect(x, y + (height * i) / slats, width, height * 0.07);
}

// Houses are drawn in units of their own size, with the ground at y = 0.
const HOUSES = {
  nipa(ctx, lit, random) {
    ctx.fillStyle = STREET.front;
    ctx.fillRect(-0.42, -0.34, 0.84, 0.34);
    drawWindow(ctx, -0.13, -0.24, 0.26, 0.15, lit, 1);
    fillPolygon(ctx, [[-0.15, -0.25], [0.15, -0.25], [0.19, -0.18], [-0.11, -0.18]], STREET.line);
    const ragged = range(25, (i) => [0.6 - i * 0.05, -0.28 + (i % 2 ? 0.025 : 0) + random() * 0.012]);
    fillPolygon(ctx, [[-0.6, -0.28], [-0.27, -0.66], [0.27, -0.66], [0.6, -0.28], ...ragged], STREET.front);
    ctx.strokeStyle = STREET.line;
    for (let row = 0; row < 4; row++) {
      const y = -0.6 + row * 0.085;
      const half = 0.31 + row * 0.074;
      for (let x = -half; x < half; x += 0.035) {
        strokeLine(ctx, [[x, y], [x * 1.05, y + 0.035 + random() * 0.025]]);
      }
    }
    ctx.strokeStyle = STREET.rim;
    strokeLine(ctx, [[-0.6, -0.28], [-0.27, -0.66], [0.27, -0.66], [0.6, -0.28]]);
    for (const x of [-0.22, 0, 0.22]) {
      strokeLine(ctx, [[x - 0.035, -0.7], [x + 0.025, -0.63]]);
      strokeLine(ctx, [[x + 0.035, -0.7], [x - 0.025, -0.63]]);
    }
  },
  yero(ctx, lit) {
    ctx.fillStyle = STREET.front;
    ctx.fillRect(-0.46, -0.4, 0.92, 0.4);
    fillPolygon(ctx, [[-0.56, -0.36], [-0.12, -0.56], [0.56, -0.36]], STREET.front);
    ctx.strokeStyle = STREET.line;
    for (let x = -0.48; x < 0.52; x += 0.06) {
      const ridge = x < -0.12 ? -0.56 + ((-0.12 - x) / 0.44) * 0.2 : -0.56 + ((x + 0.12) / 0.68) * 0.2;
      strokeLine(ctx, [[x, ridge + 0.015], [x, -0.37]]);
    }
    ctx.strokeStyle = STREET.rim;
    strokeLine(ctx, [[-0.56, -0.36], [-0.12, -0.56], [0.56, -0.36], [-0.56, -0.36]]);
    drawWindow(ctx, -0.3, -0.27, 0.24, 0.17, lit, 5);
    drawWindow(ctx, 0.1, -0.27, 0.24, 0.17, false, 5);
    strokeLine(ctx, [[0.2, -0.45], [0.2, -0.78]]);
    [0.1, 0.075, 0.05].forEach((half, i) => {
      strokeLine(ctx, [[0.2 - half, -0.66 - i * 0.05], [0.2 + half, -0.67 - i * 0.05]]);
    });
  },
  slab(ctx, lit) {
    ctx.fillStyle = STREET.front;
    ctx.fillRect(-0.45, -0.46, 0.9, 0.46);
    ctx.fillRect(-0.52, -0.5, 1.04, 0.055);
    ctx.fillRect(0.12, -0.66, 0.2, 0.17);
    ctx.strokeStyle = STREET.rim;
    strokeLine(ctx, [[-0.52, -0.445], [-0.52, -0.5], [0.52, -0.5], [0.52, -0.445]]);
    strokeLine(ctx, [[0.12, -0.5], [0.12, -0.66], [0.32, -0.66], [0.32, -0.5]]);
    // Rebar left standing for a second floor that is still to come.
    for (const x of [-0.44, -0.18, 0.4]) {
      ctx.fillStyle = STREET.front;
      ctx.fillRect(x, -0.57, 0.07, 0.08);
      for (const offset of [0.01, 0.035, 0.06]) {
        strokeLine(ctx, [[x + offset, -0.57], [x + offset * 1.2 - 0.005, -0.64 - offset * 0.4]]);
      }
    }
    drawWindow(ctx, -0.32, -0.34, 0.24, 0.18, lit, 5);
    drawWindow(ctx, 0.08, -0.34, 0.24, 0.18, false, 5);
  },
};

function drawHouse(ctx, house, view, unit, random) {
  const size = house.size * unit;
  ctx.save();
  ctx.translate(house.x * view.width, view.height);
  ctx.scale(size, size);
  ctx.lineWidth = Math.max(1, unit * 0.0014) / size;
  HOUSES[house.kind](ctx, house.lit, random);
  ctx.restore();
}

function strokeWire(ctx, from, to, sag) {
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.quadraticCurveTo((from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + sag, to[0], to[1]);
  ctx.stroke();
}

function drawPost(ctx, post, view, unit, random) {
  const x = post.x * view.width;
  const top = post.top * view.height;
  const half = unit * 0.0065;
  const arms = [[top + unit * 0.022, unit * 0.05], [top + unit * 0.06, unit * 0.038]];
  fillPolygon(ctx, [[x - half * 0.7, top], [x + half * 0.7, top], [x + half, view.height], [x - half, view.height]], STREET.line);
  fillPolygon(ctx, [[x, top], [x + half * 0.7, top], [x + half, view.height], [x, view.height]], STREET.front);
  ctx.fillStyle = STREET.line;
  ctx.fillRect(x + half, top + unit * 0.085, unit * 0.026, unit * 0.042);
  ctx.fillRect(x + half + unit * 0.004, top + unit * 0.077, unit * 0.005, unit * 0.01);
  ctx.fillRect(x + half + unit * 0.016, top + unit * 0.077, unit * 0.005, unit * 0.01);
  ctx.strokeStyle = STREET.wire;
  for (const [y, reach] of arms) {
    ctx.fillRect(x - reach, y, reach * 2, unit * 0.006);
    for (const offset of [-0.92, -0.45, 0.45, 0.92]) {
      const pinX = x + reach * offset;
      ctx.fillRect(pinX - unit * 0.002, y - unit * 0.009, unit * 0.004, unit * 0.009);
      ctx.lineWidth = Math.max(0.8, unit * 0.0012);
      const [dropX, dropY] = post.drops[offset < 0 ? 0 : 1];
      strokeWire(ctx, [pinX, y - unit * 0.009], [dropX * view.width, dropY * view.height], unit * (0.02 + random() * 0.05));
      strokeWire(ctx, [pinX, y - unit * 0.009], [view.width + 10, y - unit * (0.02 - random() * 0.05)], unit * (0.01 + random() * 0.03));
    }
  }
  for (let i = 0; i < 9; i++) {
    const radius = unit * (0.009 + random() * 0.013);
    ctx.beginPath();
    ctx.ellipse(x + (random() - 0.7) * unit * 0.03, top + unit * (0.075 + random() * 0.03), radius, radius * 1.5, random() * 2, 0, TAU * 0.85);
    ctx.stroke();
  }
}

function drawBananaLeaf(ctx, base, angle, length, color, random) {
  const steps = 26;
  const bend = Math.cos(angle) * 0.9;
  const spine = (t) => [
    base[0] + Math.cos(angle) * length * t,
    base[1] + Math.sin(angle) * length * t + Math.abs(bend) * length * 0.55 * t * t,
  ];
  const edge = (side) => range(steps + 1, (i) => {
    const t = i / steps;
    const [x, y] = spine(t);
    const [nextX, nextY] = spine(t + 0.01);
    const heading = Math.atan2(nextY - y, nextX - x) + (side * Math.PI) / 2;
    const torn = i % 5 === 2 ? 0.35 + random() * 0.3 : 1;
    const width = length * 0.13 * torn * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)), 0.7);
    return [x + Math.cos(heading) * width, y + Math.sin(heading) * width];
  });
  fillPolygon(ctx, [...edge(-1), ...edge(1).reverse()], color);
  ctx.strokeStyle = STREET.rib;
  ctx.lineWidth = Math.max(1, length * 0.01);
  strokeLine(ctx, range(steps + 1, (i) => spine(i / steps)));
}

function drawBanana(ctx, banana, view, unit, random) {
  const base = [banana.x * view.width, view.height + unit * 0.015];
  const reach = banana.reach * unit;
  const leaves = [[-2.75, 0.85], [-0.45, 0.8], [-2.2, 1], [-0.95, 1], [-1.62, 1.08], [-1.25, 0.72]];
  leaves.forEach(([angle, scale], i) => {
    drawBananaLeaf(ctx, base, angle, reach * scale, STREET.leaves[i % 3], random);
  });
}

function buildStreet(plan, view, random) {
  const image = createLayer(view.width * view.dpr, view.height * view.dpr);
  const ctx = image.getContext('2d');
  const unit = plan.unit(view.width, view.height);
  ctx.scale(view.dpr, view.dpr);
  ctx.lineCap = 'round';
  drawBackRow(ctx, view, plan.ridge * unit * 1.3, random);
  plan.poles.forEach((pole) => drawPole(ctx, pole, view, unit));
  drawPost(ctx, plan.post, view, unit, random);
  plan.houses.forEach((house) => drawHouse(ctx, house, view, unit, random));
  drawBanana(ctx, plan.banana, view, unit, random);
  return image;
}

function buildScene(view) {
  const random = createRandom(SEED);
  const plan = view.width >= view.height ? LANDSCAPE : PORTRAIT;
  const sheets = buildSheets(plan, view);
  return {
    street: buildStreet(plan, view, random),
    strings: plan.strings.map((spec) => buildString(spec, plan, view, sheets, random)),
  };
}

// --- Frame

function gustAt(string, t, time) {
  const cycle = (time / GUST_SECONDS + string.gustOffset) % 1;
  const front = cycle * GUST_TRAVEL - 0.5;
  const distance = ((string.gustForward ? t : 1 - t) - front) / GUST_WIDTH;
  return Math.exp(-distance * distance);
}

function drawFlag(ctx, string, flag, sag, time, dpr) {
  const { sheet, depth } = string;
  const { t, height } = flag;
  const dx = string.x2 - string.x1;
  const slope = string.y2 - string.y1 + sag * 4 * (1 - 2 * t);
  const angle = Math.atan(slope / dx);
  const gust = gustAt(string, t, time);
  const beat = time * flag.pace + flag.phase;
  const lean = SWAY_LEAN * Math.sin(beat) + gust * (GUST_LEAN + 0.16 * Math.sin(beat * 3));
  const bandHeight = height / depth.bands;
  const sourceBand = sheet.height / depth.bands;
  const scaleX = (height * FLAG_ASPECT) / sheet.width;
  const scaleY = height / sheet.height;
  const [acrossX, acrossY] = [Math.cos(angle) * scaleX * dpr, Math.sin(angle) * scaleX * dpr];
  let x = string.x1 + dx * t;
  let y = string.y1 + (string.y2 - string.y1) * t + sag * 4 * t * (1 - t);

  ctx.globalAlpha = 0.93 - 0.07 * Math.sin(beat) - gust * 0.1;
  for (let band = 0; band < depth.bands; band++) {
    const ripple = RIPPLE_LEAN * Math.sin(beat * 1.4 - band * 1.1) * band;
    const hang = angle * STRING_TILT - lean * (0.7 + band * 0.35) - ripple;
    const [downX, downY] = [-Math.sin(hang), Math.cos(hang)];
    const overlap = band < depth.bands - 1 ? 0.6 : 0;
    ctx.setTransform(acrossX, acrossY, downX * scaleY * dpr, downY * scaleY * dpr, x * dpr, y * dpr);
    ctx.drawImage(sheet.image, flag.cell.x, flag.cell.y + band * sourceBand, sheet.width, sourceBand + overlap,
      -sheet.width / 2, 0, sheet.width, sourceBand + overlap);
    x += downX * bandHeight;
    y += downY * bandHeight;
  }
}

function drawString(ctx, string, time, dpr) {
  const { x1, y1, x2, y2, depth } = string;
  const sag = string.sag * (1 + SAG_BREATH * Math.sin(time * 0.5 + string.phase));
  for (const flag of string.flags) drawFlag(ctx, string, flag, sag, time, dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = depth.string;
  ctx.lineWidth = depth.stringWidth;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag * 2, x2, y2);
  ctx.stroke();
}

function drawScene(ctx, scene, view, time) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.drawImage(scene.street, 0, 0);
  for (const string of scene.strings) drawString(ctx, string, time, view.dpr);
}

export function createFiesta(canvas) {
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
    time += Math.min((now - lastNow) / 1000, MAX_STEP);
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
