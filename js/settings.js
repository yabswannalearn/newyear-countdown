export const BACKGROUNDS = ['parol', 'bay', 'fiesta', 'capiz', 'deco', 'jeepney', 'plain', 'photo'];
export const FONTS = ['classic', 'deco', 'script', 'sign', 'rounded', 'condensed'];
const TIMER_SCALE = { min: 50, max: 130 };
const TEXT_SCALE = { min: 60, max: 120 };

export const DEFAULTS = Object.freeze({
  timerColor: '#f5c25b',
  textColor: '#f3e4c1',
  backgroundColor: '#0b1a1e',
  timerScale: 100,
  textScale: 100,
  numberFont: 'condensed',
  textFont: 'classic',
  background: 'parol',
  goldLeaf: true,
  topLine: 'Happy New Year',
  bigText: '', // empty shows the year
  fireworks: true,
  sound: true,
});

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const LAST_FAMILY_KEY = 'nye:last-family';
const TEXT_MAX = 40;

const color = (value, fallback) => (HEX_COLOR.test(value) ? value : fallback);
const flag = (value, fallback) => (typeof value === 'boolean' ? value : fallback);

const text = (value, fallback) => (typeof value === 'string' ? value.slice(0, TEXT_MAX) : fallback);

const choice = (value, options, fallback) => (options.includes(value) ? value : fallback);

function scale(value, { min, max }, fallback) {
  const number = Number(value);
  if (!value || !Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

export function sanitizeSettings(raw) {
  const input = raw || {};
  return {
    timerColor: color(input.timerColor, DEFAULTS.timerColor),
    textColor: color(input.textColor, DEFAULTS.textColor),
    backgroundColor: color(input.backgroundColor, DEFAULTS.backgroundColor),
    timerScale: scale(input.timerScale, TIMER_SCALE, DEFAULTS.timerScale),
    textScale: scale(input.textScale, TEXT_SCALE, DEFAULTS.textScale),
    numberFont: choice(input.numberFont, FONTS, DEFAULTS.numberFont),
    textFont: choice(input.textFont, FONTS, DEFAULTS.textFont),
    background: choice(input.background, BACKGROUNDS, DEFAULTS.background),
    goldLeaf: flag(input.goldLeaf, DEFAULTS.goldLeaf),
    topLine: text(input.topLine, DEFAULTS.topLine),
    bigText: text(input.bigText, DEFAULTS.bigText),
    fireworks: flag(input.fireworks, DEFAULTS.fireworks),
    sound: flag(input.sound, DEFAULTS.sound),
  };
}

export function cleanFamilyName(value) {
  return (value || '').replace(/\s+/g, ' ').trim().slice(0, TEXT_MAX);
}

const settingsKey = (family) => `nye:settings:${family.toLowerCase()}`;
const photoKey = (family) => `nye:photo:${family.toLowerCase()}`;

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    console.warn('Saved settings are unavailable', error);
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (error) {
    console.warn('Could not save', key, error);
    return false;
  }
}

export function loadSettings(family) {
  try {
    return sanitizeSettings(JSON.parse(read(settingsKey(family))));
  } catch (error) {
    console.warn('Saved settings were unreadable, using defaults', error);
    return { ...DEFAULTS };
  }
}

export const saveSettings = (family, settings) => write(settingsKey(family), JSON.stringify(settings));
export const loadPhoto = (family) => read(photoKey(family));
export const savePhoto = (family, dataUrl) => write(photoKey(family), dataUrl);
export const loadLastFamily = () => cleanFamilyName(read(LAST_FAMILY_KEY));
export const saveLastFamily = (family) => write(LAST_FAMILY_KEY, family);
