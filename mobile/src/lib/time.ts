/**
 * Every timetable time is "local seconds": seconds since 1970-01-01 00:00 on a clock in Tirana.
 * That keeps the app right on phones set to another timezone and makes day arithmetic trivial.
 */
export const DAY = 86400;

function lastSundayUtc(year: number, month: number) {
  const d = new Date(Date.UTC(year, month + 1, 0, 1));
  return d.getTime() - d.getUTCDay() * DAY * 1000;
}

export function tiranaOffset(ms: number) {
  const year = new Date(ms).getUTCFullYear();
  return ms >= lastSundayUtc(year, 2) && ms < lastSundayUtc(year, 9) ? 7200 : 3600;
}

export function tiranaNow(ms = Date.now()) {
  return Math.floor(ms / 1000) + tiranaOffset(ms);
}

export const dayOf = (t: number) => Math.floor(t / DAY);

/** Monday is 0. */
export const weekday = (day: number) => (day + 3) % 7;

export function dateKey(day: number) {
  return new Date(day * DAY * 1000).toISOString().slice(0, 10).replace(/-/g, "");
}

export function dayFromKey(key: string) {
  return Date.UTC(Number(key.slice(0, 4)), Number(key.slice(4, 6)) - 1, Number(key.slice(6, 8))) / 1000 / DAY;
}

export function clock(t: number) {
  const m = Math.floor((((t % DAY) + DAY) % DAY) / 60);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Whole minutes left, rounded down so the app never promises more time than there is. */
export const clockSpan = (from: number, to: number) => (Math.floor(to / 60) - Math.floor(from / 60)) * 60;
export const minutesUntil = (t: number, now: number) => Math.max(0, Math.floor((t - now) / 60));
