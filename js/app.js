import { formatPhClock, getTarget, splitDuration } from './time.js';
import {
  DEFAULTS,
  cleanFamilyName,
  loadLastFamily,
  loadPhoto,
  loadSettings,
  sanitizeSettings,
  saveLastFamily,
  savePhoto,
  saveSettings,
} from './settings.js';
import { photoToDataUrl } from './photo.js';
import { createParol } from './backgrounds/parol.js';
import { createGold } from './backgrounds/gold.js';
import { createFireworks } from './fireworks.js';
import { createSound } from './sound.js';

const FINAL_SECONDS = 10;
const UPDATE_MS = 100;
const IDLE_MS = 3000;
const PREVIEW_LEAD_MS = 12_000;
const PREVIEW_SHOW_MS = 30_000;

const SWATCHES = {
  timerColor: ['#f5c25b', '#f7ecd4', '#e2533a', '#5fb57c', '#e06a9f'],
  textColor: ['#f3e4c1', '#ffffff', '#f5c25b', '#9fd0c4', '#f2a48f'],
  backgroundColor: ['#0b1a1e', '#0a0a0a', '#2a0f14', '#10203f', '#12301f'],
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

const startForm = $('#start');
const familyInput = $('#family-input');
const settingsForm = $('#settings');
const panel = $('#panel');
const photoLayer = $('#photo');

const sound = createSound();
const parol = createParol($('#parol'));
const gold = createGold($('#gold'));
const fireworks = createFireworks($('#fireworks'), { onLaunch: sound.launch, onBurst: sound.burst });

const state = {
  family: '',
  settings: { ...DEFAULTS },
  photo: null,
  phase: 'start',
  lastSecond: null,
  preview: null,
  fireworksRunning: false,
};

// Countdown

function phaseFor(totalSeconds) {
  if (totalSeconds === 0) return 'celebrating';
  return totalSeconds <= FINAL_SECONDS ? 'final' : 'counting';
}

function setPhase(phase) {
  state.phase = phase;
  document.body.dataset.phase = phase;
  syncFireworks();
}

function syncFireworks() {
  const shouldRun = state.phase === 'celebrating' && state.settings.fireworks;
  if (shouldRun === state.fireworksRunning) return;
  state.fireworksRunning = shouldRun;
  if (shouldRun) {
    fireworks.start();
    return;
  }
  fireworks.stop();
  sound.stopAll();
}

function renderDigits(unit, value) {
  const cells = [...String(value).padStart(2, '0')].map((digit) => {
    const cell = document.createElement('span');
    cell.textContent = digit;
    return cell;
  });
  $(`[data-unit='${unit}'] .digits`).replaceChildren(...cells);
}

function renderTimer(left) {
  $('#timer').classList.toggle('has-days', left.days > 0);
  $("[data-unit='days']").hidden = left.days === 0;
  for (const unit of ['days', 'hours', 'minutes', 'seconds']) renderDigits(unit, left[unit]);
}

function renderFinalNumber(seconds) {
  const number = document.createElement('span'); // a new element restarts the animation
  number.id = 'final-number';
  number.textContent = seconds;
  $('#final-number').replaceWith(number);
}

function update() {
  if (state.phase === 'start') return;
  const now = Date.now();
  if (state.preview && now > state.preview.time + PREVIEW_SHOW_MS) stopPreview();

  const target = state.preview ?? getTarget(now);
  const left = splitDuration(target.time - now);
  if (left.totalSeconds === state.lastSecond) return;
  state.lastSecond = left.totalSeconds;

  $$('.target-year').forEach((element) => (element.textContent = target.year));
  $('#clock').textContent = `${formatPhClock(now)} in the Philippines`;
  setPhase(phaseFor(left.totalSeconds));
  if (state.phase === 'counting') renderTimer(left);
  if (state.phase === 'final') {
    renderFinalNumber(left.totalSeconds);
    sound.tick(left.totalSeconds);
  }
}

function refresh() {
  state.lastSecond = null;
  update();
}

// Preview

function startPreview() {
  const now = Date.now();
  state.preview = { year: getTarget(now).year, time: now + PREVIEW_LEAD_MS };
  $('#stop-preview').hidden = false;
  closePanel();
  refresh();
}

function stopPreview() {
  state.preview = null;
  $('#stop-preview').hidden = true;
  state.lastSecond = null;
}

// Look

function applySettings() {
  const { settings } = state;
  const root = document.documentElement.style;
  root.setProperty('--timer-color', settings.timerColor);
  root.setProperty('--text-color', settings.textColor);
  root.setProperty('--background-color', settings.backgroundColor);
  root.setProperty('--timer-scale', settings.timerScale / 100);

  document.body.dataset.background = settings.background;
  const showsParol = settings.background === 'parol' || settings.background === 'parol-gold';
  const showsGold = settings.background === 'gold' || settings.background === 'parol-gold';
  if (showsParol) parol.start();
  else parol.stop();
  if (showsGold) gold.start();
  else gold.stop();

  photoLayer.hidden = settings.background !== 'photo' || !state.photo;
  photoLayer.style.backgroundImage = state.photo ? `url(${state.photo})` : '';

  $('#toggle-fireworks').textContent = `Fireworks: ${settings.fireworks ? 'on' : 'off'}`;
  $('#toggle-sound').textContent = `Sound: ${settings.sound ? 'on' : 'off'}`;
  sound.setMuted(!settings.sound);
  syncFireworks();
  syncSoundHint();
}

function fillSettingsForm() {
  for (const name of ['timerColor', 'textColor', 'backgroundColor', 'timerScale', 'background']) {
    settingsForm.elements[name].value = state.settings[name];
  }
  syncFormDetails();
}

function syncFormDetails() {
  $('#scale-output').textContent = `${state.settings.timerScale}%`;
  $('#photo-field').hidden = state.settings.background !== 'photo';
}

function changeSettings(changes) {
  state.settings = sanitizeSettings({ ...state.settings, ...changes });
  saveSettings(state.family, state.settings);
  applySettings();
  syncFormDetails();
}

async function usePhoto(file) {
  const error = $('#photo-error');
  error.textContent = '';
  if (!file) return;
  try {
    state.photo = await photoToDataUrl(file);
  } catch (cause) {
    console.error(cause);
    error.textContent = 'That photo could not be opened. Try a JPG or PNG.';
    return;
  }
  if (!savePhoto(state.family, state.photo)) {
    error.textContent = 'The photo is showing, but it is too big to save. You will need to choose it again after a reload.';
  }
  changeSettings({ background: 'photo' });
}

function buildSwatches() {
  for (const holder of $$('.swatches')) {
    const field = holder.dataset.for;
    for (const color of SWATCHES[field]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'swatch';
      button.style.background = color;
      button.setAttribute('aria-label', `Use color ${color}`);
      button.addEventListener('click', () => {
        settingsForm.elements[field].value = color;
        changeSettings({ [field]: color });
      });
      holder.append(button);
    }
  }
}

// Panel and controls

function openPanel() {
  fillSettingsForm();
  panel.hidden = false;
  document.body.classList.add('panel-open');
  $('#open-panel').setAttribute('aria-expanded', 'true');
  $('#close-panel').focus();
}

function closePanel() {
  if (panel.hidden) return;
  panel.hidden = true;
  document.body.classList.remove('panel-open');
  $('#open-panel').setAttribute('aria-expanded', 'false');
  document.activeElement?.blur();
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen();
}

let idleTimer;
function wakeControls() {
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (panel.hidden) document.body.classList.add('idle');
  }, IDLE_MS);
}

// Browsers only allow sound after a click or key press

function syncSoundHint() {
  $('#sound-hint').hidden = !state.settings.sound || sound.isUnlocked();
}

async function unlockSound() {
  if (sound.isUnlocked()) return;
  await sound.unlock();
  syncSoundHint();
}

// Keeps the TV or laptop from going to sleep before midnight

async function keepScreenOn() {
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try {
    await navigator.wakeLock.request('screen');
  } catch (error) {
    console.warn('The screen may go to sleep', error);
  }
}

// Family

function openFamily(family) {
  state.family = family;
  state.settings = loadSettings(family);
  state.photo = loadPhoto(family);
  saveLastFamily(family);

  history.replaceState(null, '', `?${new URLSearchParams({ family })}`);
  document.title = `${family} New Year Countdown`;
  document.documentElement.style.setProperty('--name-length', family.length);
  $$('.family-name').forEach((element) => (element.textContent = family));

  state.phase = 'counting';
  applySettings();
  refresh();
  wakeControls();
  keepScreenOn();
}

function showStart() {
  closePanel();
  stopPreview();
  setPhase('start');
  history.replaceState(null, '', location.pathname);
  document.title = 'New Year Countdown';
  familyInput.value = state.family || loadLastFamily();
  familyInput.select();
}

function bindEvents() {
  startForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const family = cleanFamilyName(familyInput.value);
    if (family) openFamily(family);
  });

  settingsForm.addEventListener('submit', (event) => event.preventDefault());
  settingsForm.addEventListener('input', (event) => {
    const { name, value } = event.target;
    if (name) changeSettings({ [name]: value });
  });
  $('#photo-input').addEventListener('change', (event) => usePhoto(event.target.files[0]));

  $('#open-panel').addEventListener('click', () => (panel.hidden ? openPanel() : closePanel()));
  $('#close-panel').addEventListener('click', closePanel);
  $('#toggle-fireworks').addEventListener('click', () => changeSettings({ fireworks: !state.settings.fireworks }));
  $('#toggle-sound').addEventListener('click', () => changeSettings({ sound: !state.settings.sound }));
  $('#toggle-fullscreen').addEventListener('click', toggleFullscreen);
  $('#toggle-fullscreen').hidden = !document.fullscreenEnabled;
  $('#preview').addEventListener('click', startPreview);
  $('#stop-preview').addEventListener('click', () => {
    stopPreview();
    refresh();
  });
  $('#change-family').addEventListener('click', showStart);
  $('#reset').addEventListener('click', () => {
    changeSettings(DEFAULTS);
    fillSettingsForm();
  });

  document.addEventListener('click', unlockSound);
  document.addEventListener('keydown', (event) => {
    unlockSound();
    wakeControls();
    if (event.key === 'Escape') closePanel();
  });
  document.addEventListener('pointermove', wakeControls);
  document.addEventListener('pointerdown', wakeControls);
  document.addEventListener('visibilitychange', () => {
    if (state.phase !== 'start') keepScreenOn();
  });
}

buildSwatches();
bindEvents();

const linkedFamily = cleanFamilyName(new URLSearchParams(location.search).get('family'));
if (linkedFamily) {
  openFamily(linkedFamily);
} else {
  applySettings();
  showStart();
}
setInterval(update, UPDATE_MS);
