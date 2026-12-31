const PH_OFFSET_MS = 8 * 60 * 60 * 1000; // Philippines is UTC+8 all year, no daylight saving
const HALF_YEAR_MS = 182 * 24 * 60 * 60 * 1000;

const phClock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Manila',
  hour: 'numeric',
  minute: '2-digit',
});

function newYearInstant(year) {
  return Date.UTC(year, 0, 1) - PH_OFFSET_MS;
}

/** The New Year being counted down to. All day on January 1 it stays on the year that just began. */
export function getTarget(now) {
  const ph = new Date(now + PH_OFFSET_MS);
  const isNewYearsDay = ph.getUTCMonth() === 0 && ph.getUTCDate() === 1;
  const year = ph.getUTCFullYear() + (isNewYearsDay ? 0 : 1);
  return { year, time: newYearInstant(year) };
}

/** The year of the closest New Year, so photos taken on January 2 still say the year that just began. */
export function getNearestYear(now) {
  return new Date(now + PH_OFFSET_MS + HALF_YEAR_MS).getUTCFullYear();
}

/** Rounds up, so the display reaches zero exactly at the target and not a second early. */
export function splitDuration(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  return {
    totalSeconds,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor(totalSeconds / 3600) % 24,
    minutes: Math.floor(totalSeconds / 60) % 60,
    seconds: totalSeconds % 60,
  };
}

export function formatPhClock(now) {
  return phClock.format(now);
}
