const MAX_PIXEL_RATIO = 1.5;
const MAX_FRAME_SECONDS = 0.05;
const TAU = Math.PI * 2;

// Only part of the pool is visible at once (see densityAt), so about 140 at 1080p.
const POOL_PER_PIXEL = 360 / (1920 * 1080);
const FADE_RANGE = 0.12;
const OFFSCREEN_MARGIN = 0.03;

const FAR = { radius: 2.3, fall: 7, sway: 5, alpha: 0.7 };
const NEAR = { radius: 16, fall: 26, sway: 22, alpha: 1 };
const CREASE_MIN_RADIUS = 5;
const CREASE_SHADE = 0.2;

const BRONZE = [122, 90, 34];
const GOLD = [217, 164, 65];
const FLASH = [255, 240, 194];
const GOLD_STOP = 0.6;
const SHADE_STEPS = 48;
const SHADES = buildShades();

const LIGHT_ANGLE = 0.95;
const GLINT_SHARPNESS = 36;
const MIN_WIDTH = 0.07;

const lerp = (from, to, t) => from + (to - from) * t;
const clamp01 = (value) => Math.min(1, Math.max(0, value));
const randomBetween = (min, max) => lerp(min, max, Math.random());

function smoothstep(from, to, value) {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

function buildShades() {
  return Array.from({ length: SHADE_STEPS + 1 }, (_, step) => {
    const light = step / SHADE_STEPS;
    const [from, to, t] = light < GOLD_STOP
      ? [BRONZE, GOLD, light / GOLD_STOP]
      : [GOLD, FLASH, (light - GOLD_STOP) / (1 - GOLD_STOP)];
    const channels = from.map((channel, i) => Math.round(channel + (to[i] - channel) * t));
    return `rgb(${channels.join(',')})`;
  });
}

const shadeFor = (light) => SHADES[Math.round(clamp01(light) * SHADE_STEPS)];

// Share of flakes shown at a point (0..1 coordinates): sparse behind the timer,
// fuller toward the edges and the bottom.
function densityAt(x, y) {
  const distance = Math.hypot((x - 0.5) / 0.44, (y - 0.5) / 0.34);
  return 0.05 + smoothstep(0.6, 1.3, distance) * (0.45 + 0.5 * y);
}

function createShape() {
  const sides = 3 + Math.floor(Math.random() * 4);
  return Array.from({ length: sides }, (_, i) => {
    const angle = ((i + randomBetween(-0.3, 0.3)) / sides) * TAU;
    const reach = randomBetween(0.6, 1.1);
    return [Math.cos(angle) * reach, Math.sin(angle) * reach];
  });
}

function createFlake() {
  const depth = Math.random() ** 3.2;
  const direction = Math.random() < 0.5 ? -1 : 1;
  return {
    shape: createShape(),
    x: Math.random(),
    y: Math.random(),
    // Large flakes get a higher threshold, which keeps them away from the timer.
    threshold: Math.max(Math.random(), depth * 0.3),
    radius: lerp(FAR.radius, NEAR.radius, depth) * randomBetween(0.8, 1.2),
    fall: lerp(FAR.fall, NEAR.fall, depth) * randomBetween(0.8, 1.2),
    sway: lerp(FAR.sway, NEAR.sway, depth),
    alpha: lerp(FAR.alpha, NEAR.alpha, Math.sqrt(depth)),
    drift: randomBetween(-3, 5),
    swayPhase: randomBetween(0, TAU),
    swaySpeed: randomBetween(0.3, 0.7),
    tilt: randomBetween(0, TAU),
    tiltSpeed: randomBetween(0.5, 1.4) * direction,
    axis: randomBetween(0, TAU),
    axisSpeed: randomBetween(-0.15, 0.15),
  };
}

function wrap(value) {
  const span = 1 + OFFSCREEN_MARGIN * 2;
  return ((value + OFFSCREEN_MARGIN + span) % span) - OFFSCREEN_MARGIN;
}

function moveFlake(flake, seconds, width, height) {
  flake.swayPhase += flake.swaySpeed * seconds;
  flake.tilt += flake.tiltSpeed * seconds;
  flake.axis += flake.axisSpeed * seconds;
  const sideways = flake.drift + Math.cos(flake.swayPhase) * flake.sway;
  flake.x = wrap(flake.x + (sideways * seconds) / width);
  flake.y = wrap(flake.y + (flake.fall * seconds) / height);
}

function lightOn(tilt) {
  const facing = Math.abs(Math.cos(tilt));
  const glint = Math.abs(Math.cos(tilt - LIGHT_ANGLE)) ** GLINT_SHARPNESS;
  return 0.1 + facing * 0.4 + glint * 0.7;
}

function fillShape(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.fill();
}

function drawFlake(ctx, flake, width, height) {
  const visibility = clamp01((densityAt(flake.x, flake.y) - flake.threshold) / FADE_RANGE);
  if (visibility === 0) return;

  const light = lightOn(flake.tilt);
  const narrowed = Math.max(MIN_WIDTH, Math.abs(Math.cos(flake.tilt)));

  ctx.save();
  ctx.globalAlpha = visibility * flake.alpha;
  ctx.translate(flake.x * width, flake.y * height);
  ctx.rotate(flake.axis);
  ctx.scale(flake.radius * narrowed, flake.radius);
  fillShape(ctx, flake.shape, shadeFor(light));
  if (flake.radius > CREASE_MIN_RADIUS) {
    fillShape(ctx, flake.shape.slice(0, 3), shadeFor(light - CREASE_SHADE));
  }
  ctx.restore();
}

export function createGold(canvas) {
  const ctx = canvas.getContext('2d');
  let flakes = [];
  let width = 0;
  let height = 0;
  let running = false;
  let frameId = 0;
  let lastTime = null;

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    const count = Math.round(width * height * POOL_PER_PIXEL);
    flakes = flakes.slice(0, count);
    while (flakes.length < count) flakes.push(createFlake());
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    for (const flake of flakes) drawFlake(ctx, flake, width, height);
  }

  function tick(time) {
    const seconds = lastTime === null ? 0 : Math.min((time - lastTime) / 1000, MAX_FRAME_SECONDS);
    lastTime = time;
    for (const flake of flakes) moveFlake(flake, seconds, width, height);
    draw();
    frameId = requestAnimationFrame(tick);
  }

  function handleResize() {
    resize();
    draw();
  }

  function start() {
    if (running) return;
    running = true;
    lastTime = null;
    window.addEventListener('resize', handleResize);
    handleResize();

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reducedMotion) frameId = requestAnimationFrame(tick);
  }

  function stop() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(frameId);
    window.removeEventListener('resize', handleResize);
    ctx.clearRect(0, 0, width, height);
  }

  return { start, stop };
}
