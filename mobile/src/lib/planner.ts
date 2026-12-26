import { distance, walkSeconds } from "./geo.ts";
import type { LatLon } from "./geo.ts";
import { tripsOn } from "./network.ts";
import type { ActiveTrip, Network } from "./network.ts";
import { dayOf } from "./time.ts";

export type Place = LatLon & {
  kind: "me" | "stop" | "point";
  name: string;
  /** Set for kind "stop": the ids of the stops that make up the place. */
  stopIds?: string[];
};

export type RideLeg = {
  kind: "ride";
  line: number;
  pattern: number;
  from: number;
  to: number;
  fromPos: number;
  toPos: number;
  depart: number;
  arrive: number;
};
export type WalkLeg = { kind: "walk"; from: number | null; to: number | null; metres: number; depart: number; arrive: number };
export type Leg = RideLeg | WalkLeg;
export type Itinerary = { key: string; leave: number; arrive: number; rides: number; walkMetres: number; legs: Leg[] };

type Label = { at: number; stop: number; prev: Label | null; leg: Leg | null };

const MAX_RIDES = 3;
/** Walking limits to try: the second offers trips with less walking, even if they are slower. */
const REACHES = [900, 400];
const TRANSFER_REACH = 300;
const TRANSFER_SLACK = 90;
const HORIZON = 10 * 3600;
export const WALKABLE = 1500;

const transferCache = new WeakMap<Network, Array<Array<{ stop: number; metres: number }>>>();

function transfers(net: Network) {
  let out = transferCache.get(net);
  if (!out) {
    out = net.stops.map((a) =>
      net.stops
        .filter((b) => b.index !== a.index)
        .map((b) => ({ stop: b.index, metres: distance(a, b) }))
        .filter((x) => x.metres <= TRANSFER_REACH)
    );
    transferCache.set(net, out);
  }
  return out;
}

function reachable(net: Network, place: Place, reach: number) {
  if (place.stopIds) {
    const own = place.stopIds.map((id) => net.stopById.get(id)).filter((i): i is number => i !== undefined);
    if (own.length) return own.map((stop) => ({ stop, metres: 0 }));
  }
  const all = net.stops.map((s) => ({ stop: s.index, metres: distance(place, s) })).sort((a, b) => a.metres - b.metres);
  const near = all.filter((x) => x.metres <= reach);
  return near.length >= 3 ? near : all.slice(0, 3);
}

function search(
  net: Network,
  access: Array<{ stop: number; metres: number }>,
  egress: Map<number, number>,
  t0: number,
  trips: ActiveTrip[][]
): Itinerary[] {
  const best = new Float64Array(net.stops.length).fill(Infinity);
  let labels: Array<Label | null> = new Array(net.stops.length).fill(null);
  let marked = new Set<number>();
  const found: Itinerary[] = [];
  let bestArrival = Infinity;

  for (const { stop, metres } of access) {
    const at = t0 + walkSeconds(metres);
    best[stop] = at;
    const leg: Leg | null = metres > 0 ? { kind: "walk", from: null, to: stop, metres, depart: t0, arrive: at } : null;
    labels[stop] = { at, stop, prev: null, leg };
    marked.add(stop);
  }

  for (let round = 1; round <= MAX_RIDES && marked.size; round++) {
    const next = labels.slice();
    const improved = new Set<number>();
    const slack = round > 1 ? TRANSFER_SLACK : 0;

    for (const p of net.patterns) {
      if (!p.stops.some((s) => marked.has(s))) continue;
      let ride: ActiveTrip | null = null;
      let board: Label | null = null;
      let boardPos = 0;

      for (let pos = 0; pos < p.stops.length; pos++) {
        const stop = p.stops[pos];
        if (ride && board) {
          const at = ride.start + ride.offsets[pos];
          if (at < best[stop] && at < bestArrival) {
            best[stop] = at;
            next[stop] = {
              at,
              stop,
              prev: board,
              leg: {
                kind: "ride",
                line: p.line,
                pattern: p.index,
                from: board.stop,
                to: stop,
                fromPos: boardPos,
                toPos: pos,
                depart: ride.start + ride.offsets[boardPos],
                arrive: at
              }
            };
            improved.add(stop);
          }
        }
        const here = marked.has(stop) ? labels[stop] : null;
        if (here && pos < p.stops.length - 1) {
          const ready = here.at + slack;
          const current = ride ? ride.start + ride.offsets[pos] : Infinity;
          let candidate: ActiveTrip | null = null;
          let candidateAt = current;
          for (const t of trips[p.index]) {
            const at = t.start + t.offsets[pos];
            if (at >= ready && at < candidateAt) {
              candidate = t;
              candidateAt = at;
            }
          }
          if (candidate) {
            ride = candidate;
            board = here;
            boardPos = pos;
          }
        }
      }
    }

    for (const stop of [...improved]) {
      const label = next[stop]!;
      for (const t of transfers(net)[stop]) {
        const at = label.at + walkSeconds(t.metres);
        if (at >= best[t.stop] || at >= bestArrival) continue;
        best[t.stop] = at;
        next[t.stop] = {
          at,
          stop: t.stop,
          prev: label,
          leg: { kind: "walk", from: stop, to: t.stop, metres: t.metres, depart: label.at, arrive: at }
        };
        improved.add(t.stop);
      }
    }

    let winner: Label | null = null;
    let winnerAt = bestArrival;
    for (const stop of improved) {
      const metres = egress.get(stop);
      const label = next[stop]!;
      if (metres === undefined || (metres > 0 && label.leg?.kind === "walk")) continue;
      const at = label.at + walkSeconds(metres);
      if (at < winnerAt) {
        winner = label;
        winnerAt = at;
      }
    }
    if (winner) {
      bestArrival = winnerAt;
      found.push(toItinerary(winner, egress.get(winner.stop)!));
    }

    labels = next;
    marked = improved;
  }
  return found;
}

function toItinerary(end: Label, egressMetres: number): Itinerary {
  const legs: Leg[] = [];
  for (let l: Label | null = end; l; l = l.prev) if (l.leg) legs.unshift(l.leg);
  if (egressMetres > 0) {
    legs.push({
      kind: "walk",
      from: end.stop,
      to: null,
      metres: egressMetres,
      depart: end.at,
      arrive: end.at + walkSeconds(egressMetres)
    });
  }
  const first = legs[0];
  if (first.kind === "walk" && legs[1]) {
    // Leave home so as to meet the bus, not the moment the search starts.
    const shift = legs[1].depart - first.arrive;
    legs[0] = { ...first, depart: first.depart + shift, arrive: first.arrive + shift };
  }
  const rides = legs.filter((l): l is RideLeg => l.kind === "ride");
  return {
    key: rides.map((r) => `${r.pattern}:${r.fromPos}-${r.toPos}@${r.depart}`).join("|"),
    leave: legs[0].depart,
    arrive: legs[legs.length - 1].arrive,
    rides: rides.length,
    walkMetres: legs.reduce((sum, l) => sum + (l.kind === "walk" ? l.metres : 0), 0),
    legs
  };
}

/**
 * Journeys from A to B leaving at or after `t0`, best first. RAPTOR over the timetable: each round adds
 * one more bus, and the search is repeated from just after each departure to offer later options.
 */
export function planTrips(net: Network, from: Place, to: Place, t0: number, limit = 5): Itinerary[] {
  const day = dayOf(t0);
  const trips = net.patterns.map((p) =>
    [day - 1, day, day + 1].flatMap((d) =>
      tripsOn(net, p.index, d).filter((t) => t.start <= t0 + HORIZON && t.start + t.offsets[t.offsets.length - 1] >= t0)
    )
  );

  const all = new Map<string, Itinerary>();
  for (const reach of REACHES) {
    const access = reachable(net, from, reach);
    const egress = new Map(reachable(net, to, reach).map((x) => [x.stop, x.metres]));
    if (access.every((a) => a.metres === 0 && egress.get(a.stop) === 0)) return [];
    let t = t0;
    for (let i = 0; i < limit + 3; i++) {
      const found = search(net, access, egress, t, trips);
      if (!found.length) break;
      for (const it of found) all.set(it.key, it);
      t = Math.min(...found.map((it) => it.leave)) + 1;
    }
  }

  const list = [...all.values()];
  return list
    .filter(
      (a) =>
        !list.some(
          (b) =>
            b !== a &&
            b.leave >= a.leave &&
            b.arrive <= a.arrive &&
            b.rides <= a.rides &&
            b.walkMetres <= a.walkMetres + 150 &&
            (b.leave > a.leave || b.arrive < a.arrive || b.rides < a.rides || b.key < a.key)
        )
    )
    .sort((a, b) => a.arrive - b.arrive || a.rides - b.rides)
    .slice(0, limit);
}

export const walkOnly = (from: Place, to: Place) => {
  const metres = distance(from, to);
  return { metres, seconds: walkSeconds(metres) };
};
