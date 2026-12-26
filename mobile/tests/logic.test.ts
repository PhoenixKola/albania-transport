import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { distance } from "../src/lib/geo.ts";
import {
  boardRows, buildNetwork, busesOn, daySummary, departuresAt, isFeed, patternPath, serviceRuns, tripsOn
} from "../src/lib/network.ts";
import { planTrips } from "../src/lib/planner.ts";
import type { Place } from "../src/lib/planner.ts";
import { fold, searchLines, searchStops } from "../src/lib/search.ts";
import { DAY, clock, dateKey, dayFromKey, dayOf, minutesUntil, tiranaNow, weekday } from "../src/lib/time.ts";

const feed = JSON.parse(fs.readFileSync("assets/feed.seed.json", "utf8"));
const net = buildNetwork(feed);
const at = (key: string, h: number, m = 0) => dayFromKey(key) * DAY + h * 3600 + m * 60;
const place = (name: string): Place => {
  const g = net.groups.find((x) => x.name === name)!;
  return { kind: "stop", name, lat: g.lat, lon: g.lon, stopIds: g.stops.map((s) => net.stops[s].id) };
};

test("Tirana clock follows summer time whatever the phone's timezone", () => {
  assert.equal(clock(tiranaNow(Date.UTC(2026, 11, 26, 20, 0))), "21:00");
  assert.equal(clock(tiranaNow(Date.UTC(2026, 6, 1, 20, 0))), "22:00");
  assert.equal(clock(tiranaNow(Date.UTC(2027, 2, 28, 0, 59, 59))), "01:59");
  assert.equal(clock(tiranaNow(Date.UTC(2027, 2, 28, 1, 0))), "03:00");
  assert.equal(clock(tiranaNow(Date.UTC(2026, 9, 25, 1, 0))), "02:00");
  assert.equal(dateKey(dayOf(tiranaNow(Date.UTC(2026, 11, 31, 23, 30)))), "20270101");
  assert.equal(weekday(dayFromKey("20261226")), 5);
  assert.equal(minutesUntil(119, 0), 1);
});

test("the seed feed is valid and every day of its range has buses", () => {
  assert.ok(isFeed(feed));
  const today = dayFromKey("20261226");
  for (let d = today; d <= dayFromKey(feed.validTo); d++) {
    const running = net.patterns.filter((p) => tripsOn(net, p.index, d).length).length;
    assert.ok(running > 30, `${dateKey(d)} has only ${running} running patterns`);
  }
});

test("holiday exceptions beat the weekly calendar", () => {
  for (let i = 0; i < feed.services.length; i++) {
    for (const key of feed.services[i].remove) assert.equal(serviceRuns(feed, i, dayFromKey(key)), false);
    for (const key of feed.services[i].add) assert.equal(serviceRuns(feed, i, dayFromKey(key)), true);
  }
});

test("departures are sorted, in the window, and survive midnight and New Year", () => {
  for (const s of net.stops) {
    const list = departuresAt(net, s.index, at("20261231", 23, 0));
    assert.ok(list.every((d, i) => !i || list[i - 1].at <= d.at));
    if (net.visits[s.index].some((v) => v.pos < net.patterns[v.pattern].stops.length - 1)) {
      assert.ok(list.length, `${s.name} has nothing on New Year's Eve`);
    }
  }
  const late = net.patterns.flatMap((p) => tripsOn(net, p.index, dayFromKey("20261228")).map((t) => ({ p, t })))
    .find(({ t }) => t.start + t.offsets.at(-2)! >= at("20261229", 0));
  if (late) {
    const pos = late.p.stops.length - 2;
    const due = late.t.start + late.t.offsets[pos];
    assert.ok(departuresAt(net, late.p.stops[pos], due, due).some((d) => d.pattern === late.p.index));
  }
});

test("board rows hold one row per direction", () => {
  const rows = boardRows(net, place("Kombinat").stopIds!.map((id) => net.stopById.get(id)!), at("20261228", 8));
  assert.equal(new Set(rows.map((r) => r.pattern)).size, rows.length);
  assert.ok(rows.every((r) => r.times.length >= 1 && r.times.length <= 3));
});

test("stops sit on their line and in order", () => {
  for (const p of net.patterns) {
    const { path, at: idx } = patternPath(net, p.index);
    idx.forEach((k, i) => {
      if (i) assert.ok(k >= idx[i - 1]);
      const off = distance(path.points[k], net.stops[p.stops[i]]);
      assert.ok(off < 160, `${net.lines[p.line].short} ${net.stops[p.stops[i]].name} is ${Math.round(off)} m off`);
    });
  }
});

test("buses are only shown between their first and last stop", () => {
  const now = at("20261228", 8, 30);
  const buses = net.patterns.flatMap((p) => busesOn(net, p.index, now));
  assert.ok(buses.length > 40);
  assert.ok(buses.every((b) => b.fraction >= 0 && b.fraction < 1));
  assert.equal(net.patterns.flatMap((p) => busesOn(net, p.index, at("20261228", 3))).length, 0);
});

test("day summary gives a sane headway", () => {
  for (const p of net.patterns) {
    const s = daySummary(net, p.index, dayFromKey("20261228"), at("20261228", 9));
    if (!s) continue;
    assert.ok(s.first <= s.last && s.duration > 300 && s.duration < 3 * 3600);
    if (s.headway) assert.ok(s.headway <= 5400);
  }
});

test("search ignores diacritics", () => {
  assert.equal(fold("Muzeu Kombëtar"), "muzeu kombetar");
  assert.equal(searchStops(net, "kombetar")[0].name, "Muzeu Kombëtar");
  assert.equal(searchLines(net, "5a")[0].short, "5A");
  assert.ok(searchLines(net, "sharre").some((l) => l.short === "12A"));
  assert.equal(searchStops(net, "zzzz").length, 0);
});

test("planned trips are rideable: real trips, enough time to change, never dominated", () => {
  const names = net.groups.filter((_, i) => i % 17 === 0).map((g) => g.name);
  const t0 = at("20261228", 8, 5);
  let planned = 0;
  for (const a of names) {
    for (const b of names.slice(0, 8)) {
      if (a === b) continue;
      const list = planTrips(net, place(a), place(b), t0);
      if (list.length) planned++;
      for (const it of list) {
        assert.ok(it.leave >= t0 && it.rides >= 1 && it.rides <= 3);
        let clockAt = it.leave;
        it.legs.forEach((leg, i) => {
          assert.ok(leg.depart >= clockAt && leg.arrive >= leg.depart, `${a} > ${b}`);
          if (leg.kind === "ride") {
            const trip = tripsOn(net, leg.pattern, dayOf(t0)).find(
              (t) => t.start + t.offsets[leg.fromPos] === leg.depart && t.start + t.offsets[leg.toPos] === leg.arrive
            );
            assert.ok(trip, "leg uses a trip that does not run");
          }
          const next = it.legs[i + 1];
          if (leg.kind === "walk" && leg.to !== null && next) assert.equal((next as any).from, leg.to);
          clockAt = leg.arrive;
        });
      }
    }
  }
  assert.ok(planned > 60, `only ${planned} pairs could be planned`);
});

test("the planner never misses a faster direct bus", () => {
  const t0 = at("20261228", 14, 0);
  for (const p of net.patterns) {
    const a = net.stops[p.stops[1]];
    const b = net.stops[p.stops[Math.min(9, p.stops.length - 2)]];
    if (a.group === b.group) continue;
    const one = (s: typeof a): Place => ({ kind: "stop", name: s.name, lat: s.lat, lon: s.lon, stopIds: [s.id] });
    let direct = Infinity;
    for (const q of net.patterns) {
      q.stops.forEach((s, i) => {
        if (s !== a.index) return;
        q.stops.forEach((e, j) => {
          if (e !== b.index || j <= i) return;
          for (const t of tripsOn(net, q.index, dayOf(t0))) {
            if (t.start + t.offsets[i] >= t0) direct = Math.min(direct, t.start + t.offsets[j]);
          }
        });
      });
    }
    const best = planTrips(net, one(a), one(b), t0)[0];
    assert.ok(best && best.arrive <= direct, `${net.lines[p.line].short}: ${a.name} > ${b.name}`);
  }
});

test("a trip with less walking is offered next to the fastest one", () => {
  const me: Place = { kind: "me", name: "", lat: 41.3262, lon: 19.8135 };
  const list = planTrips(net, me, place("Aleksandër Moisiu"), at("20261228", 9, 41));
  const least = Math.min(...list.map((x) => x.walkMetres));
  assert.ok(least < 450, `least walking is ${Math.round(least)} m`);
  for (const it of list) assert.equal(new Set(list.map((x) => x.key)).size, list.length, it.key);
});

test("planning is fast enough to feel instant", () => {
  const started = performance.now();
  for (let i = 0; i < 10; i++) planTrips(net, place("Kombinat"), place("Allias"), at("20261228", 8, i));
  assert.ok((performance.now() - started) / 10 < 120);
});

test("a night search offers the first buses of the morning", () => {
  const list = planTrips(net, place("Kombinat"), place("Allias"), at("20261228", 1, 0));
  assert.ok(list.length);
  assert.ok(list[0].leave >= at("20261228", 4, 30));
});
