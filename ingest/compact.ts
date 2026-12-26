export type RawRoute = { id: string; shortName: string; longName: string; type: number | null; color: string };
export type RawStop = { id: string; name: string; lat: number; lon: number };
export type RawTrip = {
  id: string;
  routeId: string;
  serviceId: string;
  headsign: string;
  directionId: number | null;
  shapeId: string;
};
export type RawStopTime = { stopId: string; arrival: string | null; departure: string | null; seq: number };
export type RawServices = {
  calendar: Array<Record<string, any>>;
  calendarDates: Array<{ serviceId: string; date: string; exceptionType: number | null }>;
};

export type CompactFeed = {
  v: 2;
  hash: string;
  updatedAt: string;
  /** Trips whose published running time was an obvious typo. */
  repaired: number;
  validFrom: string;
  validTo: string;
  routes: Array<{ id: string; short: string; long: string; color: string }>;
  stops: Array<[id: string, name: string, lat: number, lon: number]>;
  shapes: Record<string, string>;
  /** days is a bitmask with Monday as bit 0. */
  services: Array<{ days: number; start: string; end: string; add: string[]; remove: string[] }>;
  patterns: Array<{
    route: number;
    dir: number;
    headsign: string;
    shape: string;
    stops: number[];
    /** Seconds between consecutive stops, one list per distinct running-time profile. */
    profiles: number[][];
    /** Flat triples: service index, start in seconds after midnight, profile index. */
    trips: number[];
  }>;
};

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

export function toSeconds(time: string) {
  const [h, m, s] = time.split(":").map(Number);
  return h * 3600 + m * 60 + (s || 0);
}

/** Google encoded polyline, precision 5. */
export function encodePolyline(points: Array<[number, number]>) {
  let out = "";
  let prevLat = 0;
  let prevLon = 0;
  const push = (delta: number) => {
    let v = delta < 0 ? ~(delta << 1) : delta << 1;
    while (v >= 0x20) {
      out += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
      v >>= 5;
    }
    out += String.fromCharCode(v + 63);
  };
  for (const [lat, lon] of points) {
    const a = Math.round(lat * 1e5);
    const b = Math.round(lon * 1e5);
    push(a - prevLat);
    push(b - prevLon);
    prevLat = a;
    prevLon = b;
  }
  return out;
}

/**
 * The city's feed has a few trips with a mistyped end time, such as a 26-stop ride of 0 or 213 minutes.
 * A trip that takes over 1.8 times, or under 0.55 times, what the trips around it take that day gets the
 * profile of its nearest normal neighbour. Its start time is kept.
 */
export function repairRunningTimes(rows: number[][], profiles: number[][]) {
  const total = profiles.map((p) => p.reduce((a, b) => a + b, 0));
  const byService = new Map<number, number[][]>();
  for (const r of rows) {
    const list = byService.get(r[0]) ?? [];
    list.push(r);
    byService.set(r[0], list);
  }
  let count = 0;
  for (const list of byService.values()) {
    list.sort((a, b) => a[1] - b[1]);
    const original = list.map((r) => r[2]);
    list.forEach((row, i) => {
      const around = original
        .map((profile, k) => ({ profile, gap: Math.abs(k - i) }))
        .filter((x) => x.gap > 0 && x.gap <= 4)
        .sort((a, b) => a.gap - b.gap);
      if (around.length < 4) return;
      const sorted = around.map((x) => total[x.profile]).sort((a, b) => a - b);
      const typical = sorted[sorted.length >> 1];
      const ok = (t: number) => t <= typical * 1.8 && t >= typical * 0.55;
      if (ok(total[row[2]])) return;
      const donor = around.find((x) => ok(total[x.profile]));
      if (!donor) return;
      row[2] = donor.profile;
      count++;
    });
  }
  return count;
}

export function buildCompactFeed(input: {
  hash: string;
  updatedAt: string;
  routes: RawRoute[];
  stops: RawStop[];
  trips: RawTrip[];
  stopTimesByTrip: Record<string, RawStopTime[]>;
  services: RawServices;
  shapes: Record<string, Array<[number, number]>>;
}): CompactFeed {
  const routeIndex = new Map(input.routes.map((r, i) => [r.id, i]));
  const stopIndex = new Map(input.stops.map((s, i) => [s.id, i]));

  const serviceIds = new Set<string>();
  for (const c of input.services.calendar) serviceIds.add(c.serviceId);
  for (const d of input.services.calendarDates) serviceIds.add(d.serviceId);
  const serviceIndex = new Map([...serviceIds].map((id, i) => [id, i]));

  const services = [...serviceIds].map((id) => {
    const cal = input.services.calendar.find((c) => c.serviceId === id);
    const dates = input.services.calendarDates.filter((d) => d.serviceId === id);
    return {
      days: cal ? DAYS.reduce((mask, day, i) => (cal[day] ? mask | (1 << i) : mask), 0) : 0,
      start: cal?.startDate ?? "",
      end: cal?.endDate ?? "",
      add: dates.filter((d) => d.exceptionType === 1).map((d) => d.date),
      remove: dates.filter((d) => d.exceptionType === 2).map((d) => d.date)
    };
  });

  type Building = CompactFeed["patterns"][number] & { profileIndex: Map<string, number>; rows: number[][] };
  const patterns = new Map<string, Building>();
  const usedShapes = new Set<string>();

  for (const trip of input.trips) {
    const times = input.stopTimesByTrip[trip.id];
    const route = routeIndex.get(trip.routeId);
    const service = serviceIndex.get(trip.serviceId);
    if (!times || times.length < 2 || route === undefined || service === undefined) continue;

    const stops = times.map((t) => stopIndex.get(t.stopId));
    const clock = times.map((t) => t.departure ?? t.arrival);
    if (stops.some((s) => s === undefined) || clock.some((c) => !c)) continue;

    const key = [route, trip.directionId, trip.headsign, trip.shapeId, stops.join(",")].join("|");
    let p = patterns.get(key);
    if (!p) {
      p = {
        route,
        dir: trip.directionId ?? 0,
        headsign: trip.headsign,
        shape: trip.shapeId,
        stops: stops as number[],
        profiles: [],
        trips: [],
        profileIndex: new Map(),
        rows: []
      };
      patterns.set(key, p);
      if (trip.shapeId) usedShapes.add(trip.shapeId);
    }

    const seconds = clock.map((c) => toSeconds(c!));
    const profile = seconds.slice(1).map((s, i) => s - seconds[i]);
    const profileKey = profile.join(",");
    let profileId = p.profileIndex.get(profileKey);
    if (profileId === undefined) {
      profileId = p.profiles.length;
      p.profileIndex.set(profileKey, profileId);
      p.profiles.push(profile);
    }
    p.rows.push([service, seconds[0], profileId]);
  }

  let repaired = 0;
  for (const p of patterns.values()) repaired += repairRunningTimes(p.rows, p.profiles);

  const ranges = services.filter((s) => s.start);
  return {
    v: 2,
    hash: input.hash,
    updatedAt: input.updatedAt,
    repaired,
    validFrom: ranges.reduce((min, s) => (s.start < min ? s.start : min), "99999999"),
    validTo: ranges.reduce((max, s) => (s.end > max ? s.end : max), "00000000"),
    routes: input.routes.map((r) => ({ id: r.id, short: r.shortName, long: r.longName, color: r.color })),
    stops: input.stops.map((s) => [s.id, s.name, Number(s.lat.toFixed(6)), Number(s.lon.toFixed(6))]),
    shapes: Object.fromEntries(
      [...usedShapes].filter((id) => input.shapes[id]).map((id) => [id, encodePolyline(input.shapes[id])])
    ),
    services,
    patterns: [...patterns.values()].map(({ profileIndex: _i, rows, ...p }) => ({
      ...p,
      trips: rows.sort((a, b) => a[1] - b[1]).flat()
    }))
  };
}
