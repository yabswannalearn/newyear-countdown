import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getTarget, getNearestYear, splitDuration, formatPhClock } from '../js/time.js';

const at = (iso) => new Date(iso).getTime();
const midnight = at('2027-01-01T00:00:00+08:00');

test('counts down to 2027 on New Year\'s Eve in the Philippines', () => {
  assert.deepEqual(getTarget(at('2026-12-31T21:47:00+08:00')), { year: 2027, time: midnight });
});

test('one millisecond before midnight still targets the same instant', () => {
  assert.deepEqual(getTarget(midnight - 1), { year: 2027, time: midnight });
});

test('stays on 2027 from midnight until the end of January 1', () => {
  assert.equal(getTarget(midnight).time, midnight);
  assert.equal(getTarget(at('2027-01-01T23:59:59+08:00')).year, 2027);
});

test('moves on to the next year on January 2', () => {
  assert.equal(getTarget(at('2027-01-02T00:00:00+08:00')).year, 2028);
});

test('photo mode shows 2027 both before and in the days after New Year', () => {
  assert.equal(getNearestYear(at('2026-12-31T22:30:00+08:00')), 2027);
  assert.equal(getNearestYear(at('2027-01-05T12:00:00+08:00')), 2027);
});

test('splits a duration into units', () => {
  const ms = ((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000;
  assert.deepEqual(splitDuration(ms), { totalSeconds: ms / 1000, days: 2, hours: 3, minutes: 4, seconds: 5 });
});

test('shows 1 until the last millisecond, then 0', () => {
  assert.equal(splitDuration(1).totalSeconds, 1);
  assert.equal(splitDuration(0).totalSeconds, 0);
});

test('never goes negative after midnight', () => {
  assert.equal(splitDuration(-5000).totalSeconds, 0);
});

test('clock shows Philippine time', () => {
  assert.match(formatPhClock(at('2026-12-31T13:47:00Z')), /^9:47\sPM$/);
});
