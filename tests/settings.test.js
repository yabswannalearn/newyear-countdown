import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, cleanFamilyName, sanitizeSettings } from '../js/settings.js';

test('missing settings become the defaults', () => {
  assert.deepEqual(sanitizeSettings(null), DEFAULTS);
  assert.deepEqual(sanitizeSettings({}), DEFAULTS);
});

test('invalid values fall back one by one', () => {
  const result = sanitizeSettings({ timerColor: 'red;}', background: 'nope', timerScale: 'abc', textColor: '#ffffff' });
  assert.deepEqual(result, { ...DEFAULTS, textColor: '#ffffff' });
});

test('timer size is kept within its range', () => {
  assert.equal(sanitizeSettings({ timerScale: '999' }).timerScale, 130);
  assert.equal(sanitizeSettings({ timerScale: 1 }).timerScale, 50);
});

test('text size and fonts are validated', () => {
  assert.equal(sanitizeSettings({ textScale: 500 }).textScale, 120);
  assert.equal(sanitizeSettings({ textFont: 'sign' }).textFont, 'sign');
  assert.equal(sanitizeSettings({ numberFont: 'comic' }).numberFont, DEFAULTS.numberFont);
});

test('switching fireworks and sound off is remembered', () => {
  const result = sanitizeSettings({ fireworks: false, sound: false });
  assert.equal(result.fireworks, false);
  assert.equal(result.sound, false);
});

test('family names are trimmed, and empty input stays empty', () => {
  assert.equal(cleanFamilyName('  Dela   Cruz Family '), 'Dela Cruz Family');
  assert.equal(cleanFamilyName(null), '');
  assert.equal(cleanFamilyName('   '), '');
});

test('midnight message can be customized, cleared, and is limited in length', () => {
  assert.equal(sanitizeSettings({ bigText: 'Hello 2027' }).bigText, 'Hello 2027');
  assert.equal(sanitizeSettings({ topLine: '' }).topLine, '');
  assert.equal(sanitizeSettings({ bigText: 'x'.repeat(99) }).bigText.length, 40);
  assert.equal(sanitizeSettings({ topLine: 5 }).topLine, DEFAULTS.topLine);
});
