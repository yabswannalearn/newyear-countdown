export const BACKGROUNDS = ['parol-gold', 'parol', 'gold', 'plain', 'photo'];
export const SCALE_MIN = 50;
export const SCALE_MAX = 130;

export const DEFAULTS = Object.freeze({
  timerColor: '#f5c25b',
  textColor: '#f3e4c1',
  backgroundColor: '#0b1a1e',
  timerScale: 100,
  background: 'parol-gold',
  fireworks: true,
  sound: true,
});

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const LAST_FAMILY_KEY = 'nye:last-family';

const color = (value, fallback) => (HEX_COLOR.test(value) ? value : fallback);
const flag = (value, fallback) => (typeof value === 'boolean' ? value : fallback);

function scale(value) {
  const number = Number(value);
  if (!value || !Number.isFinite(number)) return DEFAULTS.timerScale;
  return Math.min(SCALE_MAX, Math.max(SCALE_MIN, number));
}

export function sanitizeSettings(raw) {
  const input = raw ?? {};
  return {
    timerColor: color(input.timerColor, DEFAULTS.timerColor),
    textColor: color(input.textColor, DEFAULTS.textColor),
    backgroundColor: color(input.backgroundColor, DEFAULTS.backgroundColor),
    timerScale: scale(input.timerScale),
    background: BACKGROUNDS.includes(input.background) ? input.background : DEFAULTS.background,
    fireworks: flag(input.fireworks, DEFAULTS.fireworks),
    sound: flag(input.sound, DEFAULTS.sound),
  };
}

export function cleanFamilyName(value) {
  return (value ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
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
