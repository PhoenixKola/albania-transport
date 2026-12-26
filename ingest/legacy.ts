import type { RawServices, RawStopTime, RawTrip } from "./compact.js";

/** 1.x apps parse these files whole on every screen, so they only get the coming months. */
export const LEGACY_DAYS = 180;
export const LEGACY_RENEW_DAYS = 60;

export function dateAfter(from: Date, days: number) {
  return new Date(from.getTime() + days * 86400000).toISOString().slice(0, 10).replace(/-/g, "");
}

const WEEK = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export function legacyFeed(trips: RawTrip[], stopTimesByTrip: Record<string, RawStopTime[]>, services: RawServices, from: Date) {
  const active = new Set<string>();
  for (let day = -1; day <= LEGACY_DAYS; day++) {
    const date = dateAfter(from, day);
    const weekday = WEEK[new Date(from.getTime() + day * 86400000).getUTCDay()];
    const changes = services.calendarDates.filter((d) => d.date === date);
    const removed = new Set(changes.filter((d) => d.exceptionType === 2).map((d) => d.serviceId));
    for (const d of changes) if (d.exceptionType === 1) active.add(d.serviceId);
    for (const c of services.calendar) {
      if (c[weekday] && c.startDate <= date && c.endDate >= date && !removed.has(c.serviceId)) active.add(c.serviceId);
    }
  }

  const kept = trips.filter((t) => active.has(t.serviceId));
  // 1.x shows departures and only falls back to arrivals, so a pair is not worth its bytes.
  const time = (s: RawStopTime) => (s.departure ? { departure: s.departure } : { arrival: s.arrival });
  const byTrip: Record<string, Array<{ stopId: string; departure?: string; arrival?: string | null }>> = {};
  const byStop: Record<string, Array<{ tripId: string; departure?: string; arrival?: string | null }>> = {};
  const routeTrips: Record<string, string[]> = {};
  for (const t of kept) {
    (routeTrips[t.routeId] ||= []).push(t.id);
    if (!stopTimesByTrip[t.id]) continue;
    byTrip[t.id] = stopTimesByTrip[t.id].map((s) => ({ stopId: s.stopId, ...time(s) }));
    for (const s of stopTimesByTrip[t.id]) (byStop[s.stopId] ||= []).push({ tripId: t.id, ...time(s) });
  }
  return {
    trips: kept,
    stopTimesByTrip: byTrip,
    stopTimesByStop: byStop,
    routeTrips,
    services: {
      calendar: services.calendar.filter((c) => active.has(c.serviceId)),
      calendarDates: services.calendarDates.filter((d) => active.has(d.serviceId))
    }
  };
}
