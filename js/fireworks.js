// Fireworks on a transparent canvas. Star positions come from a closed-form
// drag + gravity formula, so trails are just the same formula at earlier times
// and every frame can start from a full clear (no ghost residue).

const TAU = Math.PI * 2;
const MAX_STARS = 3500;
const LAUNCH_LIMIT = MAX_STARS * 0.8;
const MIN_STARS_PER_BURST = 12;
const MAX_DT = 0.05;
const BARRAGE_SECONDS = 20;
const HEAT_SECONDS = 0.28;
const FLASH_SECONDS = 0.16;
const GLOW_SECONDS = 1.1;
const FADE_START = 0.35;
const FLICKER_START = 0.6;
const SHELL_TRAIL_STEPS = 8;
const SHELL_TRAIL_SPAN = 0.26;

const WHITE_HOT = [255, 250, 235];
const RED = [255, 45, 50];
const GREEN = [50, 255, 110];
const BLUE = [70, 120, 255];
const GOLD = [255, 185, 75];
const AMBER = [255, 115, 35];
const SILVER = [215, 228, 255];
const MAGENTA = [255, 65, 205];
const COLORS = [RED, GREEN, BLUE, GOLD, SILVER, MAGENTA];

const PHASES = {
  full: {
    barrage: { shellGap: [0.14, 0.32], volleyGap: [1.7, 2.6], shellsPerStation: 2 },
    steady: { shellGap: [0.45, 0.95], volleyGap: [10, 15], shellsPerStation: 3 },
  },
  reduced: {
    barrage: { shellGap: [1.2, 2], volleyGap: null, shellsPerStation: 0 },
    steady: { shellGap: [2.5, 4], volleyGap: null, shellsPerStation: 0 },
  },
};
const VOLLEY_STATIONS = [0.16, 0.5, 0.84];

// drag: 1/s. fall: terminal droop speed in screen units/s. trail: seconds.
const PEONY = { count: 170, drag: 2.6, fall: 0.075, life: 2.1, trail: 0.3, steps: 3, width: 3.2 };
const CHRYSANTHEMUM = { count: 150, drag: 2.2, fall: 0.08, life: 2.5, trail: 0.65, steps: 5, width: 2.7 };
const WILLOW = { count: 120, drag: 1.8, fall: 0.11, life: 3.3, trail: 1.1, steps: 7, width: 2.2 };
const PALM = { count: 16, drag: 1.9, fall: 0.13, life: 2.4, trail: 0.9, steps: 6, width: 5 };
const RING = { count: 64, drag: 2.5, fall: 0.07, life: 1.9, trail: 0.2, steps: 2, width: 3.8 };
const PISTIL = { count: 45, drag: 2.6, fall: 0.075, life: 1.7, trail: 0.16, steps: 2, width: 3 };
const CROSSETTE = { count: 18, drag: 1.8, fall: 0.07, life: 0.8, trail: 0.4, steps: 4, width: 3.6 };
const CROSSETTE_SPLIT = { drag: 2.8, fall: 0.08, life: 1.2, trail: 0.35, steps: 3, width: 2.8 };
const CRACKLE_SPARKS = { drag: 2, fall: 0.06, life: 1.3, trail: 0.03, steps: 1, width: 2.8 };

const rand = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mix = (from, to, t) => from.map((channel, i) => channel + (to[i] - channel) * t);
const rgba = ([r, g, b], alpha) => `rgba(${r | 0},${g | 0},${b | 0},${alpha.toFixed(3)})`;

function sphereDirection() {
  const angle = rand(0, TAU);
  const z = rand(-1, 1);
  const flat = Math.sqrt(1 - z * z);
  return [Math.cos(angle) * flat, Math.sin(angle) * flat];
}

function sphereStars(count, speed, life, spread = 0.12) {
  return Array.from({ length: count }, () => {
    const [dx, dy] = sphereDirection();
    const v = speed * rand(1 - spread, 1);
    return { x: 0, y: 0, vx: dx * v, vy: dy * v, from: 0, until: life * rand(0.72, 1), on: true };
  });
}

function ringStars(count, speed, life) {
  const squash = rand(0.25, 0.95);
  const tilt = rand(0, TAU);
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * TAU;
    const px = Math.cos(angle) * speed;
    const py = Math.sin(angle) * speed * squash;
    return {
      x: 0,
      y: 0,
      vx: px * Math.cos(tilt) - py * Math.sin(tilt),
      vy: px * Math.sin(tilt) + py * Math.cos(tilt),
      from: 0,
      until: life * rand(0.85, 1),
      on: true,
    };
  });
}

function fanStars(count, speed, life) {
  const offset = rand(0, TAU);
  return Array.from({ length: count }, (_, i) => {
    const angle = offset + ((i + rand(-0.25, 0.25)) / count) * TAU;
    const v = speed * rand(0.75, 1);
    return { x: 0, y: 0, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, from: 0, until: life * rand(0.85, 1), on: true };
  });
}

function makeGlowSprite(color) {
  const size = 256;
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = size;
  const ctx = sprite.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, rgba(color, 1));
  gradient.addColorStop(0.2, rgba(color, 0.45));
  gradient.addColorStop(0.5, rgba(color, 0.12));
  gradient.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return sprite;
}

export function createFireworks(canvas, { onLaunch, onBurst } = {}) {
  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const glowSprites = new Map();

  let frameId = null;
  let lastFrame = null;
  let width = 0;
  let height = 0;
  let unit = 0;
  let calm = false;
  let time = 0;
  let nextShellAt = 0;
  let nextVolleyAt = 0;
  let shells = [];
  let bursts = [];
  let liveStars = 0;

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 1);
    width = canvas.width = Math.round(window.innerWidth * ratio);
    height = canvas.height = Math.round(window.innerHeight * ratio);
    unit = Math.min(width, height);
  }

  function glowSprite(color) {
    if (!glowSprites.has(color)) glowSprites.set(color, makeGlowSprite(color));
    return glowSprites.get(color);
  }

  // --- Launching ---

  function launch(fromX, toX, size) {
    if (liveStars > LAUNCH_LIMIT) return;
    shells.push({
      fromX: fromX * width,
      toX: toX * width,
      toY: height * (size > 0.7 ? rand(0.24, 0.42) : rand(0.1, 0.55)),
      size,
      age: 0,
      rise: rand(0.95, 1.45),
    });
    if (onLaunch) onLaunch();
  }

  function launchSingle() {
    const toX = rand(0.06, 0.94);
    launch(clamp(toX + rand(-0.08, 0.08), 0.02, 0.98), toX, Math.random() ** 1.6);
  }

  function launchVolley(shellsPerStation) {
    for (const station of VOLLEY_STATIONS) {
      for (let i = 0; i < shellsPerStation; i++) {
        const lean = (i - (shellsPerStation - 1) / 2) * 0.13;
        launch(station, clamp(station + lean + rand(-0.03, 0.03), 0.04, 0.96), rand(0.4, 1));
      }
    }
  }

  function runSchedule() {
    const phases = calm ? PHASES.reduced : PHASES.full;
    const phase = time < BARRAGE_SECONDS ? phases.barrage : phases.steady;
    if (time >= nextShellAt) {
      launchSingle();
      nextShellAt = time + rand(...phase.shellGap);
    }
    if (phase.volleyGap && time >= nextVolleyAt) {
      launchVolley(phase.shellsPerStation);
      nextVolleyAt = time + rand(...phase.volleyGap);
    }
  }

  // --- Bursting ---

  function addBurst(style, x, y, stars, color, extra = {}) {
    const free = MAX_STARS - liveStars;
    if (free < MIN_STARS_PER_BURST) return;
    if (stars.length > free) stars.length = free;
    liveStars += stars.length;
    bursts.push({ style, x, y, stars, color, endColor: color, age: 0, glow: 0, split: null, ...extra });
  }

  function explode({ toX: x, toY: y, size }) {
    const radius = unit * (0.15 + 0.29 * size);
    const density = 0.55 + 0.6 * size;
    const color = pick(COLORS);
    const speedFor = (style, scale = 1) => radius * style.drag * scale;
    const countFor = (style) => Math.round(style.count * density);
    const sphere = (style, scale, spread) => sphereStars(countFor(style), speedFor(style, scale), style.life, spread);

    const shellTypes = {
      peony() {
        addBurst(PEONY, x, y, sphere(PEONY), color, { glow: radius });
        addBurst(PISTIL, x, y, sphere(PISTIL, 0.42), pick(COLORS));
      },
      chrysanthemum() {
        addBurst(CHRYSANTHEMUM, x, y, sphere(CHRYSANTHEMUM), color, { glow: radius, endColor: pick([color, GOLD, SILVER]) });
      },
      willow() {
        addBurst(WILLOW, x, y, sphere(WILLOW, 0.95, 0.4), GOLD, { glow: radius, endColor: AMBER });
      },
      palm() {
        addBurst(PALM, x, y, fanStars(PALM.count, speedFor(PALM), PALM.life), GOLD, { glow: radius, endColor: pick([AMBER, GREEN]) });
      },
      ring() {
        addBurst(RING, x, y, ringStars(countFor(RING), speedFor(RING), RING.life), color, { glow: radius });
        addBurst(PISTIL, x, y, sphere(PISTIL, 0.4), pick(COLORS));
      },
      crossette() {
        addBurst(CROSSETTE, x, y, fanStars(CROSSETTE.count, speedFor(CROSSETTE), CROSSETTE.life), color, { glow: radius, split: splitCrossette });
      },
      crackle() {
        addBurst(PEONY, x, y, sphere(PEONY), color, { glow: radius, split: splitCrackle });
      },
    };
    const names = ['peony', 'peony', 'peony', 'chrysanthemum', 'chrysanthemum', 'chrysanthemum', 'willow', 'palm', 'ring', 'crossette', 'crackle', 'crackle'];
    shellTypes[pick(names)]();
    if (onBurst) onBurst(size, clamp((x / width) * 2 - 1, -1, 1));
  }

  function splitCrossette(burst) {
    const { reach, drop } = motionAt(burst, burst.age);
    const speed = unit * 0.075 * CROSSETTE_SPLIT.drag;
    const stars = burst.stars.flatMap((star) => {
      const turn = Math.atan2(star.vy, star.vx) + TAU / 8;
      return [0, 1, 2, 3].map((arm) => ({
        x: star.vx * reach,
        y: star.vy * reach + drop,
        vx: Math.cos(turn + (arm * TAU) / 4) * speed,
        vy: Math.sin(turn + (arm * TAU) / 4) * speed,
        from: 0,
        until: CROSSETTE_SPLIT.life * rand(0.8, 1),
        on: true,
      }));
    });
    addBurst(CROSSETTE_SPLIT, burst.x, burst.y, stars, burst.color);
  }

  function splitCrackle(burst) {
    const { reach, drop } = motionAt(burst, burst.age);
    const speed = unit * 0.05 * CRACKLE_SPARKS.drag;
    const stars = burst.stars.flatMap((star) =>
      Array.from({ length: 2 }, () => {
        const [dx, dy] = sphereDirection();
        const from = rand(0, CRACKLE_SPARKS.life - 0.15);
        return {
          x: star.vx * reach,
          y: star.vy * reach + drop,
          vx: dx * speed,
          vy: dy * speed,
          from,
          until: from + rand(0.05, 0.15),
          on: true,
        };
      }),
    );
    addBurst(CRACKLE_SPARKS, burst.x, burst.y, stars, WHITE_HOT, { endColor: GOLD });
  }

  // reach: multiplier on a star's start velocity. drop: gravity offset.
  function motionAt({ style }, age) {
    const reach = (1 - Math.exp(-style.drag * age)) / style.drag;
    return { reach, drop: style.fall * unit * (age - reach) };
  }

  // --- Updating ---

  function updateShells(dt) {
    for (const shell of shells) shell.age += dt;
    const ready = shells.filter((shell) => shell.age >= shell.rise);
    shells = shells.filter((shell) => shell.age < shell.rise);
    ready.forEach(explode);
  }

  function updateBursts(dt) {
    for (const burst of [...bursts]) {
      burst.age += dt;
      const splitAt = Math.min(0.75, burst.style.life);
      if (burst.split && burst.age >= splitAt) {
        const split = burst.split;
        burst.split = null;
        split(burst);
      }
      burst.stars = burst.stars.filter((star) => burst.age < star.until);
    }
    bursts = bursts.filter((burst) => burst.stars.length > 0);
    liveStars = bursts.reduce((total, burst) => total + burst.stars.length, 0);
  }

  // --- Drawing ---

  function drawGlow(burst) {
    if (!burst.glow) return;
    const { x, y, age, color, glow } = burst;
    if (age < GLOW_SECONDS) {
      ctx.globalAlpha = 0.5 * (1 - age / GLOW_SECONDS) ** 2;
      ctx.drawImage(glowSprite(color), x - glow * 1.3, y - glow * 1.3, glow * 2.6, glow * 2.6);
    }
    if (!calm && age < FLASH_SECONDS) {
      const flash = glow * 0.7;
      ctx.globalAlpha = 0.8 * (1 - age / FLASH_SECONDS);
      ctx.drawImage(glowSprite(WHITE_HOT), x - flash, y - flash, flash * 2, flash * 2);
    }
    ctx.globalAlpha = 1;
  }

  function burstColor({ age, style, color, endColor }) {
    if (age < HEAT_SECONDS) return mix(WHITE_HOT, color, (age / HEAT_SECONDS) ** 1.5);
    return mix(color, endColor, clamp((age / style.life - 0.35) / 0.3, 0, 1));
  }

  function markVisibleStars({ stars, age, style }) {
    const flicker = clamp((age / style.life - FLICKER_START) / (1 - FLICKER_START), 0, 1) * 0.65;
    for (const star of stars) {
      star.on = age >= star.from && age < star.until && Math.random() >= flicker;
    }
  }

  function strokeStars(burst, head, tail) {
    ctx.beginPath();
    for (const star of burst.stars) {
      if (!star.on) continue;
      const x = burst.x + star.x;
      const y = burst.y + star.y;
      ctx.moveTo(x + star.vx * head.reach, y + star.vy * head.reach + head.drop);
      ctx.lineTo(x + star.vx * tail.reach, y + star.vy * tail.reach + tail.drop);
    }
    ctx.stroke();
  }

  function drawBurst(burst) {
    const { style, age } = burst;
    const color = burstColor(burst);
    const fade = 1 - clamp((age / style.life - FADE_START) / (1 - FADE_START), 0, 1) ** 1.2;
    const lineWidth = style.width * Math.max(unit / 1080, 0.6);
    markVisibleStars(burst);

    ctx.lineCap = 'butt';
    let head = motionAt(burst, age);
    for (let step = 1; step <= style.steps; step++) {
      const tail = motionAt(burst, Math.max(0, age - (style.trail * step) / style.steps));
      const strength = 1 - (step - 1) / style.steps;
      ctx.strokeStyle = rgba(color, fade * 0.9 * strength ** 1.3);
      ctx.lineWidth = lineWidth * (0.45 + 0.4 * strength);
      strokeStars(burst, head, tail);
      head = tail;
    }

    const now = motionAt(burst, age);
    const justBefore = motionAt(burst, Math.max(0, age - 0.012));
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(color, fade * 0.16);
    ctx.lineWidth = lineWidth * 2.2;
    strokeStars(burst, now, justBefore);
    ctx.strokeStyle = rgba(mix(color, WHITE_HOT, 0.25), fade);
    ctx.lineWidth = lineWidth * 1.15;
    strokeStars(burst, now, justBefore);
  }

  function shellPosition(shell, age) {
    const progress = clamp(age / shell.rise, 0, 1);
    const climb = 1 - (1 - progress) ** 2;
    return [shell.fromX + (shell.toX - shell.fromX) * progress, height + (shell.toY - height) * climb];
  }

  function drawShells() {
    if (!shells.length) return;
    const scale = Math.max(unit / 1080, 0.6);
    const stepSpan = SHELL_TRAIL_SPAN / SHELL_TRAIL_STEPS;
    ctx.lineCap = 'round';
    for (let step = 0; step < SHELL_TRAIL_STEPS; step++) {
      const strength = 1 - step / SHELL_TRAIL_STEPS;
      ctx.strokeStyle = rgba(mix(AMBER, WHITE_HOT, strength ** 2), 0.8 * strength ** 1.5);
      ctx.lineWidth = scale * (0.8 + 1.8 * strength);
      ctx.beginPath();
      for (const shell of shells) {
        const [x1, y1] = shellPosition(shell, shell.age - step * stepSpan);
        const [x2, y2] = shellPosition(shell, shell.age - (step + 1) * stepSpan);
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        const spread = (step + 1) * scale;
        const sparkX = x2 + rand(-spread, spread);
        const sparkY = y2 + rand(0, spread * 2);
        ctx.moveTo(sparkX, sparkY);
        ctx.lineTo(sparkX, sparkY + scale);
      }
      ctx.stroke();
    }
  }

  function draw() {
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';
    bursts.forEach(drawGlow);
    drawShells();
    bursts.forEach(drawBurst);
  }

  function frame(now) {
    // Clamping dt means a hidden tab resumes where it left off, with no backlog.
    const dt = lastFrame === null ? 0 : clamp((now - lastFrame) / 1000, 0, MAX_DT);
    lastFrame = now;
    time += dt;
    frameId = requestAnimationFrame(frame);
    runSchedule();
    updateShells(dt);
    updateBursts(dt);
    draw();
  }

  function start() {
    if (frameId !== null) return;
    calm = reducedMotion.matches;
    time = nextShellAt = nextVolleyAt = 0;
    lastFrame = null;
    shells = [];
    bursts = [];
    liveStars = 0;
    resize();
    window.addEventListener('resize', resize);
    frameId = requestAnimationFrame(frame);
  }

  function stop() {
    if (frameId === null) return;
    cancelAnimationFrame(frameId);
    frameId = null;
    window.removeEventListener('resize', resize);
    shells = [];
    bursts = [];
    ctx.clearRect(0, 0, width, height);
  }

  return { start, stop };
}
