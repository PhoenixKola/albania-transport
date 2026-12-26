import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { dateAfter, LEGACY_DAYS, legacyFeed } from "./legacy.js";
import { repairRunningTimes, toSeconds, type CompactFeed } from "./compact.js";

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const read = (name: string) => JSON.parse(fs.readFileSync(path.join(DATA, name), "utf8"));

test("the compact feed holds every stop time in the 1.x files, apart from repaired typos", () => {
  const feed: CompactFeed = read("feed.json");
  const trips: any[] = read("trips.json");
  const times: Record<string, any[]> = read("stop_times_by_trip.json");

  const tally = (keys: Iterable<string>) => {
    const m = new Map<string, number>();
    for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
    return m;
  };

  const full = tally(
    trips.map((t) => t.routeId + "|" + times[t.id].map((s) => s.stopId + "@" + toSeconds(s.departure)).join())
  );
  const compact: string[] = [];
  for (const p of feed.patterns) {
    for (let i = 0; i < p.trips.length; i += 3) {
      let clock = p.trips[i + 1];
      const profile = p.profiles[p.trips[i + 2]];
      const cells = p.stops.map((s, n) => {
        if (n > 0) clock += profile[n - 1];
        return feed.stops[s][0] + "@" + clock;
      });
      compact.push(feed.routes[p.route].id + "|" + cells.join());
    }
  }
  assert.equal(compact.length, read("latest.json").counts.trips);
  const packed = tally(compact);
  let different = 0;
  for (const [key, n] of full) different += Math.max(0, n - (packed.get(key) ?? 0));
  assert.ok(different <= feed.repaired, `${different} trips differ but only ${feed.repaired} were repaired`);
  assert.ok(feed.repaired < compact.length * 0.02, `${feed.repaired} repairs is too many to be typos`);
});

test("only outliers are repaired, and start times never move", () => {
  const profiles = [[600, 600], [660, 660], [0, 60], [6000, 6000]];
  const rows = [[0, 100, 0], [0, 200, 1], [0, 300, 2], [0, 400, 0], [0, 500, 3], [0, 600, 1], [0, 700, 0]];
  assert.equal(repairRunningTimes(rows, profiles), 2);
  assert.deepEqual(rows.map((r) => r[1]), [100, 200, 300, 400, 500, 600, 700]);
  assert.ok(rows.every((r) => r[2] < 2));
});

test("the compact feed matches the manifest", () => {
  const feed: CompactFeed = read("feed.json");
  const latest = read("latest.json");
  assert.equal(feed.hash, latest.hash);
  assert.ok(!Object.values(latest.files).includes("feed.json"), "1.x apps download everything listed in files");
  assert.ok(feed.routes.every((r) => /^#[0-9A-F]{6}$/.test(r.color)));
});

test("1.x files keep every service that runs in their window and drop the rest", () => {
  const from = new Date("2026-12-26T12:00:00Z");
  const trip = (id: string) => ({ id, routeId: "r", serviceId: id, headsign: "", directionId: 0, shapeId: "" });
  const all = { monday: true, tuesday: true, wednesday: true, thursday: true, friday: true, saturday: true, sunday: true };
  const none = Object.fromEntries(Object.keys(all).map((k) => [k, false]));
  const stop = [{ stopId: "s", arrival: "08:00:00", departure: "08:00:00", seq: 1 }];
  const out = legacyFeed(
    ["now", "soon", "later", "added"].map(trip),
    { now: stop, soon: stop, later: stop, added: stop },
    {
      calendar: [
        { serviceId: "now", ...all, startDate: "20260901", endDate: "20261231" },
        { serviceId: "soon", ...all, startDate: "20270101", endDate: "20270630" },
        { serviceId: "later", ...all, startDate: dateAfter(from, LEGACY_DAYS + 1), endDate: "20271231" },
        { serviceId: "added", ...none, startDate: "20270101", endDate: "20270102" }
      ],
      calendarDates: [{ serviceId: "added", date: "20270101", exceptionType: 1 }]
    },
    from
  );
  assert.deepEqual(out.trips.map((t) => t.id), ["now", "soon", "added"]);
  assert.deepEqual(out.stopTimesByStop.s.map((x) => x.tripId), ["now", "soon", "added"]);
  assert.equal(out.services.calendar.length, 3);
});
