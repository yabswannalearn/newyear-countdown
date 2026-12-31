// All sounds are synthesised: voice -> mix bus -> compressor -> master (mute) -> speakers.

const MASTER_LEVEL = 0.8;
const MIX_LEVEL = 0.7;
const MUTE_RAMP_SECONDS = 0.05;
const STOP_FADE_SECONDS = 0.08;
const RESUME_TIMEOUT_MS = 1000;
const NOISE_SECONDS = 2;
const SILENCE = 0.0001; // exponential ramps cannot reach 0

const MAX_VOICES = { burst: 12, launch: 5, tick: 4 };

const TICK_HZ = 784;
const TICK_LEVEL = 0.4;
const FINAL_TICKS = 3;

const MAX_BURST_DELAY = 0.12;
const CRACKLE_CHANCE = 0.25;
const CRACKLE_SECONDS = 1;

export function createSound() {
  const voices = new Set();
  let engine = null;
  let muted = false;

  function isUnlocked() {
    return engine !== null && engine.context.state === 'running';
  }

  async function unlock() {
    try {
      if (!engine) engine = createEngine(muted);
      if (!engine) return false;
      // Without a user gesture resume() can stay pending forever.
      await Promise.race([engine.context.resume(), wait(RESUME_TIMEOUT_MS)]);
    } catch (error) {
      console.warn('Sound could not be unlocked', error);
    }
    return isUnlocked();
  }

  function setMuted(value) {
    muted = Boolean(value);
    if (!engine) return;
    rampGain(engine.context, engine.master.gain, muted ? 0 : MASTER_LEVEL, MUTE_RAMP_SECONDS);
  }

  function play(kind, pan, addLayers) {
    if (muted || !isUnlocked() || countVoices(kind) >= MAX_VOICES[kind]) return;
    const voice = createVoice(engine, kind, pan, () => voices.delete(voice));
    voices.add(voice);
    addLayers(voice, engine.context.currentTime);
  }

  function countVoices(kind) {
    return [...voices].filter((voice) => voice.kind === kind).length;
  }

  function stopAll() {
    voices.forEach(fadeOutVoice);
    voices.clear();
  }

  return {
    unlock,
    isUnlocked,
    setMuted,
    tick: (secondsLeft) => play('tick', 0, (voice, now) => addTick(voice, now, secondsLeft)),
    launch: () => play('launch', random(-0.5, 0.5), addLaunch),
    burst: (size, pan) => play('burst', clamp(pan, -1, 1, 0), (voice, now) => {
      addBurst(voice, now, clamp(size, 0, 1, 0.5));
    }),
    stopAll,
  };
}

// --- Sounds ---

function addTick(voice, now, secondsLeft) {
  const urgency = clamp(FINAL_TICKS + 1 - secondsLeft, 0, FINAL_TICKS, 0);
  const hz = TICK_HZ * 2 ** (urgency / 6);
  const level = TICK_LEVEL * (1 + urgency * 0.15);

  addTone(voice, { start: now, duration: 0.55, level, fromHz: hz });
  addTone(voice, { start: now, duration: 0.18, level: level * 0.4, fromHz: hz * 2.76 });
  addNoise(voice, { start: now, duration: 0.03, level: level * 0.6, filter: 'bandpass', fromHz: 2200 });
}

function addLaunch(voice, now) {
  const duration = random(0.6, 1.2);
  const fromHz = random(450, 750);
  const toHz = fromHz * random(2.2, 3.2);
  const shape = { start: now, duration, attack: duration * 0.6, fromHz, toHz };

  addTone(voice, { ...shape, level: 0.035 });
  addNoise(voice, { ...shape, level: 0.16, filter: 'bandpass', q: 3 });
}

function addBurst(voice, now, size) {
  const start = now + random(0, MAX_BURST_DELAY);
  const loudness = 0.45 + 0.55 * size;
  const pitch = random(0.9, 1.1) * (1.35 - 0.6 * size);

  addNoise(voice, {
    start, duration: 0.07, level: 0.7 * loudness, filter: 'highpass', fromHz: 1500 * pitch,
  });
  addNoise(voice, {
    start, duration: 0.45 + 0.45 * size, level: 1.1 * loudness, filter: 'lowpass', fromHz: 1100 * pitch, toHz: 130 * pitch,
  });
  addTone(voice, {
    start, duration: 0.3 + 0.3 * size, level: 0.9 * loudness, fromHz: 170 * pitch, toHz: 45 * pitch,
  });
  addNoise(voice, {
    start, duration: 0.9 + 1.3 * size, attack: 0.08, level: 0.5 * loudness, filter: 'lowpass', fromHz: 320 * pitch, toHz: 110 * pitch,
  });
  if (Math.random() < CRACKLE_CHANCE) addCrackle(voice, start + 0.25, 0.3 * loudness);
}

function addCrackle(voice, start, level) {
  const { source, gain } = createNoiseChain(voice, { filter: 'highpass', fromHz: 3500, start });
  const end = start + CRACKLE_SECONDS;

  gain.gain.setValueAtTime(0, start);
  for (let time = start + 0.01; time < end - 0.02; time += random(0.02, 0.06)) {
    const fade = 1 - (time - start) / CRACKLE_SECONDS;
    gain.gain.setValueAtTime(level * fade * random(0.4, 1) + SILENCE, time);
    gain.gain.exponentialRampToValueAtTime(SILENCE, time + 0.015);
  }
  startSource(voice, source, start, end);
}

// --- Layers ---

function addTone(voice, { start, duration, attack = 0.003, level, fromHz, toHz = fromHz }) {
  const { context } = voice.engine;
  const source = context.createOscillator();
  const gain = context.createGain();

  sweep(source.frequency, fromHz, toHz, start, duration);
  shapeGain(gain.gain, start, attack, level, duration);
  connectChain(voice, [source, gain]);
  startSource(voice, source, start, start + duration);
}

function addNoise(voice, { start, duration, attack = 0.002, level, ...filterOptions }) {
  const { source, gain } = createNoiseChain(voice, { ...filterOptions, start, duration });
  shapeGain(gain.gain, start, attack, level, duration);
  startSource(voice, source, start, start + duration);
}

function createNoiseChain(voice, { filter: type, fromHz, toHz = fromHz, q = 0.7, start, duration = 1 }) {
  const { context, noise } = voice.engine;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();

  source.buffer = noise;
  source.loop = true;
  filter.type = type;
  filter.Q.value = q;
  sweep(filter.frequency, fromHz, toHz, start, duration);
  connectChain(voice, [source, filter, gain]);
  return { source, gain };
}

function sweep(param, from, to, start, duration) {
  param.setValueAtTime(from, start);
  if (to !== from) param.exponentialRampToValueAtTime(to, start + duration);
}

function shapeGain(param, start, attack, level, duration) {
  param.setValueAtTime(SILENCE, start);
  param.exponentialRampToValueAtTime(level, start + attack);
  param.exponentialRampToValueAtTime(SILENCE, start + duration);
}

// --- Voices: one playing sound, made of several layers ---

function createVoice(engine, kind, pan, onEnd) {
  const { context } = engine;
  const output = context.createGain();
  const voice = { engine, kind, output, nodes: [output], sources: [], playing: 0, onEnd };

  if (context.createStereoPanner) {
    const panner = context.createStereoPanner();
    panner.pan.value = pan;
    output.connect(panner).connect(engine.input);
    voice.nodes.push(panner);
  } else {
    output.connect(engine.input);
  }
  return voice;
}

function connectChain(voice, nodes) {
  [...nodes, voice.output].reduce((from, to) => from.connect(to));
  voice.nodes.push(...nodes);
}

function startSource(voice, source, start, end) {
  voice.sources.push(source);
  voice.playing += 1;
  source.onended = () => {
    voice.playing -= 1;
    if (voice.playing === 0) releaseVoice(voice);
  };
  if (source.buffer) source.start(start, random(0, NOISE_SECONDS));
  else source.start(start);
  source.stop(end);
}

function fadeOutVoice(voice) {
  const { context } = voice.engine;
  rampGain(context, voice.output.gain, 0, STOP_FADE_SECONDS);
  voice.sources.forEach((source) => source.stop(context.currentTime + STOP_FADE_SECONDS));
}

function releaseVoice(voice) {
  voice.nodes.forEach((node) => node.disconnect());
  voice.onEnd();
}

// --- Setup and helpers ---

function createEngine(muted) {
  const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioContextClass) return null;

  const context = new AudioContextClass();
  const input = context.createGain();
  const compressor = context.createDynamicsCompressor();
  const master = context.createGain();

  input.gain.value = MIX_LEVEL;
  compressor.threshold.value = -18;
  compressor.knee.value = 12;
  compressor.ratio.value = 12;
  compressor.attack.value = 0.002;
  compressor.release.value = 0.2;
  master.gain.value = muted ? 0 : MASTER_LEVEL;

  input.connect(compressor).connect(master).connect(context.destination);
  return { context, input, master, noise: createNoiseBuffer(context) };
}

function createNoiseBuffer(context) {
  const buffer = context.createBuffer(1, context.sampleRate * NOISE_SECONDS, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i += 1) samples[i] = random(-1, 1);
  return buffer;
}

function rampGain(context, param, target, seconds) {
  const now = context.currentTime;
  const current = param.value;
  param.cancelScheduledValues(now);
  param.setValueAtTime(current, now);
  param.linearRampToValueAtTime(target, now + seconds);
}

function random(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
