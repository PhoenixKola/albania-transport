import { boundsOf, buildPath, decodePolyline, distance, pointBetween, snapStops } from "./geo.ts";
import type { LatLon, Path } from "./geo.ts";
import { DAY, dateKey, dayOf, weekday } from "./time.ts";

export type FeedFile = {
  v: number;
  hash: string;
  updatedAt: string;
  validFrom: string;
  validTo: string;
  routes: Array<{ id: string; short: string; long: string; color: string }>;
  stops: Array<[id: string, name: string, lat: number, lon: number]>;
  shapes: Record<string, string>;
  services: Array<{ days: number; start: string; end: string; add: string[]; remove: string[] }>;
  patterns: Array<{
    route: number;
    dir: number;
    headsign: string;
    shape: string;
    stops: number[];
    profiles: number[][];
    trips: number[];
  }>;
};

export type Line = { index: number; id: string; short: string; long: string; color: string; patterns: number[] };

export type Stop = LatLon & {
  index: number;
  id: string;
  name: string;
  group: number;
  lines: number[];
  /** Name of the next stop, to tell the two sides of a street apart. */
  towards: string;
};

export type Trip = { service: number; start: number; offsets: number[] };

export type Pattern = {
  index: number;
  line: number;
  dir: number;
  headsign: string;
  loop: boolean;
  shape: string;
  stops: number[];
  trips: Trip[];
};

/** Stops with the same name next to each other: both sides of the street. */
export type StopGroup = LatLon & { index: number; name: string; stops: number[]; lines: number[] };

export type Departure = { at: number; line: number; pattern: number; pos: number; trip: number; day: number };

export type Bus = { key: string; pos: number; fraction: number; at: LatLon };

export type ActiveTrip = { start: number; offsets: number[]; trip: number; day: number };

export type Network = {
  feed: FeedFile;
  lines: Line[];
  stops: Stop[];
  groups: StopGroup[];
  patterns: Pattern[];
  visits: Array<Array<{ pattern: number; pos: number }>>;
  stopById: Map<string, number>;
  lineById: Map<string, number>;
  activeCache: Map<string, ActiveTrip[]>;
  pathCache: Map<number, { path: Path; at: number[] }>;
};

/** "9 Katëshet B" and "9 Katëshet A" are one place to a passenger. */
export const placeName = (name: string) => name.replace(/ [AB]$/, "").trim();

export function isFeed(x: any): x is FeedFile {
  return x?.v === 2 && !!x.hash && !!x.routes?.length && !!x.stops?.length && !!x.patterns?.length && !!x.services;
}

export function buildNetwork(feed: FeedFile): Network {
  const patterns: Pattern[] = feed.patterns.map((p, index) => {
    const offsets = p.profiles.map((profile) => {
      const out = [0];
      for (const d of profile) out.push(out[out.length - 1] + d);
      return out;
    });
    const trips: Trip[] = [];
    for (let i = 0; i < p.trips.length; i += 3) {
      trips.push({ service: p.trips[i], start: p.trips[i + 1], offsets: offsets[p.trips[i + 2]] });
    }
    return {
      index,
      line: p.route,
      dir: p.dir,
      headsign: p.headsign,
      loop: p.stops[0] === p.stops[p.stops.length - 1],
      shape: p.shape,
      stops: p.stops,
      trips
    };
  });

  const visits: Network["visits"] = feed.stops.map(() => []);
  for (const p of patterns) p.stops.forEach((s, pos) => visits[s].push({ pattern: p.index, pos }));

  const lines: Line[] = feed.routes.map((r, index) => ({
    index,
    ...r,
    patterns: patterns
      .filter((p) => p.line === index)
      .sort((a, b) => a.dir - b.dir)
      .map((p) => p.index)
  }));

  const stops: Stop[] = feed.stops.map(([id, name, lat, lon], index) => {
    const served = [...new Set(visits[index].map((v) => patterns[v.pattern].line))].sort((a, b) =>
      compareLines(lines[a], lines[b])
    );
    const next = new Map<string, number>();
    for (const v of visits[index]) {
      const p = patterns[v.pattern];
      const following = p.stops[v.pos + 1];
      if (following === undefined) continue;
      const label = placeName(feed.stops[following][1]);
      next.set(label, (next.get(label) ?? 0) + p.trips.length);
    }
    const towards = [...next].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
    return { index, id, name, lat, lon, group: -1, lines: served, towards };
  });

  const groups: StopGroup[] = [];
  const byName = new Map<string, StopGroup[]>();
  for (const s of stops) {
    const name = placeName(s.name);
    const same = byName.get(name) ?? [];
    let g = same.find((x) => distance(x, s) < 450);
    if (!g) {
      g = { index: groups.length, name, lat: s.lat, lon: s.lon, stops: [], lines: [] };
      groups.push(g);
      same.push(g);
      byName.set(name, same);
    }
    g.stops.push(s.index);
    s.group = g.index;
  }
  for (const g of groups) {
    g.lat = g.stops.reduce((sum, i) => sum + stops[i].lat, 0) / g.stops.length;
    g.lon = g.stops.reduce((sum, i) => sum + stops[i].lon, 0) / g.stops.length;
    g.lines = [...new Set(g.stops.flatMap((i) => stops[i].lines))].sort((a, b) => compareLines(lines[a], lines[b]));
  }

  return {
    feed,
    lines,
    stops,
    groups,
    patterns,
    visits,
    stopById: new Map(stops.map((s) => [s.id, s.index])),
    lineById: new Map(lines.map((l) => [l.id, l.index])),
    activeCache: new Map(),
    pathCache: new Map()
  };
}

export function compareLines(a: Line, b: Line) {
  return parseInt(a.short, 10) - parseInt(b.short, 10) || a.short.localeCompare(b.short);
}

export function serviceRuns(feed: FeedFile, service: number, day: number) {
  const s = feed.services[service];
  const key = dateKey(day);
  if (s.remove.includes(key)) return false;
  if (s.add.includes(key)) return true;
  return key >= s.start && key <= s.end && (s.days & (1 << weekday(day))) !== 0;
}

/** Trips of a pattern that belong to one service day, in start order, with absolute start times. */
export function tripsOn(net: Network, pattern: number, day: number): ActiveTrip[] {
  const key = `${pattern}:${day}`;
  let list = net.activeCache.get(key);
  if (!list) {
    if (net.activeCache.size > 600) net.activeCache.clear();
    const runs = net.feed.services.map((_, i) => serviceRuns(net.feed, i, day));
    list = [];
    net.patterns[pattern].trips.forEach((t, trip) => {
      if (runs[t.service]) list!.push({ start: day * DAY + t.start, offsets: t.offsets, trip, day });
    });
    net.activeCache.set(key, list);
  }
  return list;
}

/**
 * Departures from a stop at or after `from`. Yesterday is included because its last buses
 * run past midnight on yesterday's timetable.
 */
export function departuresAt(net: Network, stop: number, from: number, until = from + DAY): Departure[] {
  const out: Departure[] = [];
  for (const { pattern, pos } of net.visits[stop]) {
    const p = net.patterns[pattern];
    if (pos === p.stops.length - 1) continue;
    for (let day = dayOf(from) - 1; day <= dayOf(until); day++) {
      for (const t of tripsOn(net, pattern, day)) {
        const at = t.start + t.offsets[pos];
        if (at >= from && at <= until) out.push({ at, line: p.line, pattern, pos, trip: t.trip, day });
      }
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

export type BoardRow = { key: string; line: number; pattern: number; pos: number; times: number[] };

/** One row per line and direction, soonest first, with the next few times. */
export function boardRows(net: Network, stops: number[], now: number, perRow = 3, horizon = DAY): BoardRow[] {
  const rows = new Map<string, BoardRow>();
  for (const stop of stops) {
    for (const d of departuresAt(net, stop, now, now + horizon)) {
      const key = `${d.pattern}`;
      const row = rows.get(key);
      if (!row) rows.set(key, { key, line: d.line, pattern: d.pattern, pos: d.pos, times: [d.at] });
      else if (row.times.length < perRow) row.times.push(d.at);
    }
  }
  return [...rows.values()].sort((a, b) => a.times[0] - b.times[0]);
}

export type DaySummary = { first: number; last: number; count: number; headway: number | null; duration: number };

/** First and last departure from the start of the line, and the typical gap around `now`. */
export function daySummary(net: Network, pattern: number, day: number, now: number): DaySummary | null {
  const trips = tripsOn(net, pattern, day);
  if (!trips.length) return null;
  const starts = trips.map((t) => t.start);
  const anchor = Math.min(Math.max(now, starts[0]), starts[starts.length - 1]);
  const near = starts.filter((s) => Math.abs(s - anchor) <= 5400);
  const gaps = near.slice(1).map((s, i) => s - near[i]).filter((g) => g > 0).sort((a, b) => a - b);
  const mid = trips[Math.floor(trips.length / 2)].offsets;
  return {
    first: starts[0],
    last: starts[starts.length - 1],
    count: starts.length,
    headway: gaps.length ? Math.max(60, gaps[Math.floor(gaps.length / 2)]) : null,
    duration: mid[mid.length - 1]
  };
}

export function patternPath(net: Network, pattern: number) {
  let hit = net.pathCache.get(pattern);
  if (!hit) {
    const p = net.patterns[pattern];
    const stops = p.stops.map((s) => net.stops[s]);
    const shape = net.feed.shapes[p.shape];
    const path = buildPath(shape ? decodePolyline(shape) : stops);
    hit = { path, at: snapStops(path, stops) };
    net.pathCache.set(pattern, hit);
  }
  return hit;
}

export function pathSlice(net: Network, pattern: number, from: number, to: number): LatLon[] {
  const { path, at } = patternPath(net, pattern);
  return path.points.slice(at[from], at[to] + 1);
}

/** Where buses should be right now according to the timetable. This is not GPS. */
export function busesOn(net: Network, pattern: number, now: number): Bus[] {
  const out: Bus[] = [];
  for (const day of [dayOf(now) - 1, dayOf(now)]) {
    for (const t of tripsOn(net, pattern, day)) {
      const elapsed = now - t.start;
      if (elapsed < 0 || elapsed >= t.offsets[t.offsets.length - 1]) continue;
      let pos = 0;
      while (t.offsets[pos + 1] <= elapsed) pos++;
      const span = t.offsets[pos + 1] - t.offsets[pos];
      const fraction = span > 0 ? (elapsed - t.offsets[pos]) / span : 0;
      const { path, at } = patternPath(net, pattern);
      out.push({ key: `${pattern}:${day}:${t.trip}`, pos, fraction, at: pointBetween(path, at[pos], at[pos + 1], fraction) });
    }
  }
  return out;
}

export function nearestGroups(net: Network, me: LatLon, limit: number) {
  return net.groups
    .map((g) => ({ group: g, metres: Math.min(...g.stops.map((s) => distance(me, net.stops[s]))) }))
    .sort((a, b) => a.metres - b.metres)
    .slice(0, limit);
}

export const networkBounds = (net: Network) => boundsOf(net.stops);
