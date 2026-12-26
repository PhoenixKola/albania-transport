import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { duration, useLang } from "../i18n";
import { WALKABLE, planTrips, walkOnly } from "../lib/planner";
import type { Itinerary, Place } from "../lib/planner";
import { clockSpan, clock, dayOf, minutesUntil } from "../lib/time";
import { useNav } from "../navigation";
import { useNetwork } from "../state/network";
import { useNow } from "../state/useNow";
import { samePlace, useUser } from "../state/user";
import { GUTTER, RADIUS, useTheme } from "../theme";
import { Card, Empty, Header, IconButton, LineBadge, Press, Segments, Txt } from "../ui";

const STEP = 15 * 60;

export default function PlanScreen() {
  const { net } = useNetwork();
  const { t } = useLang();
  const { c } = useTheme();
  const nav = useNav();
  const now = useNow(15);
  const { from, to, swap, leaveAt, setLeaveAt } = useUser();

  const minute = Math.floor((leaveAt ?? now) / 60) * 60;
  const same = samePlace(from, to);
  const trips = React.useMemo(
    () => (from && to && !same ? planTrips(net, from, to, minute) : []),
    [net, from, to, same, minute]
  );
  const walk = from && to && !same ? walkOnly(from, to) : null;

  const label = (p: Place | null) => (p ? (p.kind === "me" ? t.myLocation : p.kind === "point" ? t.pointOnMap : p.name) : "");
  const shift = (by: number) => {
    const next = Math.round(((leaveAt ?? now) + by) / STEP) * STEP;
    setLeaveAt(next <= now ? null : next);
  };

  const field = (which: "from" | "to", place: Place | null) => (
    <Press
      onPress={() => nav.navigate("PickPlace", { field: which })}
      style={s.field}
      accessibilityLabel={`${which === "from" ? t.from : t.to}: ${label(place) || (which === "from" ? t.pickStart : t.pickEnd)}`}
    >
      <Txt v="small" color="muted" style={{ width: 36 }}>
        {which === "from" ? t.from : t.to}
      </Txt>
      <Txt v="strong" color={place ? "text" : "faint"} numberOfLines={1} style={{ flex: 1 }}>
        {label(place) || (which === "from" ? t.pickStart : t.pickEnd)}
      </Txt>
    </Press>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={t.tabPlan}>
        <Card style={s.form}>
          <View style={s.rail}>
            <View style={[s.ring, { borderColor: c.text }]} />
            <View style={{ width: 4, flex: 1, backgroundColor: c.amber }} />
            <View style={[s.ring, { borderColor: c.brandText }]} />
          </View>
          <View style={{ flex: 1 }}>
            {field("from", from)}
            <View style={{ height: 1, backgroundColor: c.border }} />
            {field("to", to)}
          </View>
          <IconButton icon="swap-vertical" label={t.swap} onPress={swap} />
        </Card>
        <View style={s.when}>
          <View style={{ flex: 1 }}>
            <Segments
              value={leaveAt === null ? "now" : "at"}
              onChange={(v) => (v === "now" ? setLeaveAt(null) : leaveAt === null && shift(STEP * 2))}
              options={[
                { value: "now", label: t.leaveNow },
                {
                  value: "at",
                  label:
                    leaveAt === null
                      ? t.leaveAt
                      : `${clock(leaveAt)}${dayOf(leaveAt) > dayOf(now) ? ` ${t.tomorrow}` : ""}`
                }
              ]}
            />
          </View>
          {leaveAt !== null ? (
            <>
              <IconButton icon="remove" label={t.earlier} onPress={() => shift(-STEP)} />
              <IconButton icon="add" label={t.later} onPress={() => shift(STEP)} />
            </>
          ) : null}
        </View>
      </Header>

      <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 28, gap: 10 }}>
        {!from || !to ? (
          <Empty icon="trail-sign-outline" title={t.planEmpty} body={t.planEmptyBody} />
        ) : same ? (
          <Empty icon="location-outline" title={t.samePlace} />
        ) : (
          <>
            {trips.map((it) => (
              <TripCard
                key={it.key}
                trip={it}
                now={now}
                onPress={() => nav.navigate("Trip", { itinerary: it, toName: label(to) })}
              />
            ))}
            {trips.length === 0 ? <Empty icon="moon-outline" title={t.noTrips} body={t.noTripsBody} /> : null}
            {walk && walk.metres < WALKABLE ? (
              <View style={s.walk}>
                <Ionicons name="walk" size={20} color={c.muted} />
                <Txt v="strong" color="muted">
                  {t.walkAll(Math.max(1, Math.round(walk.seconds / 60)))}
                </Txt>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function TripCard({ trip, now, onPress }: { trip: Itinerary; now: number; onPress: () => void }) {
  const { net } = useNetwork();
  const { t } = useLang();
  const { c } = useTheme();
  const wait = minutesUntil(trip.leave, now);
  const total = clockSpan(trip.leave, trip.arrive);
  const leave =
    dayOf(trip.leave) > dayOf(now)
      ? `${t.leaveAtTime(clock(trip.leave))} ${t.tomorrow}`
      : wait === 0
        ? t.leaveNowShort
        : wait < 60
          ? t.leaveIn(`${wait} ${t.min}`)
          : t.leaveAtTime(clock(trip.leave));
  return (
    <Press onPress={onPress}>
      <Card style={{ padding: 14, gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
          <Txt v="heading" style={{ flex: 1 }}>
            {clock(trip.leave)} – {clock(trip.arrive)}
          </Txt>
          <Txt v="heading">{duration(total, t)}</Txt>
        </View>
        <View style={s.bar} accessible={false}>
          {trip.legs.map((leg, i) =>
            leg.kind === "walk" ? (
              <View key={i} style={[s.barWalk, { flexGrow: Math.max(1, leg.arrive - leg.depart), backgroundColor: c.sunken }]}>
                <Ionicons name="walk" size={14} color={c.muted} />
              </View>
            ) : (
              <View key={i} style={[s.barRide, { flexGrow: leg.arrive - leg.depart, backgroundColor: net.lines[leg.line].color }]}>
                <LineBadge line={net.lines[leg.line]} size="sm" />
              </View>
            )
          )}
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Txt v="smallStrong" color={wait <= 5 ? "brandText" : "text"} style={{ flex: 1 }}>
            {leave}
          </Txt>
          <Txt v="small" color="muted">
            {[t.changes(trip.rides - 1), trip.walkMetres > 80 ? t.walk(Math.max(1, Math.round((trip.walkMetres * 1.3) / 72))) : ""]
              .filter(Boolean)
              .join(" · ")}
          </Txt>
        </View>
      </Card>
    </Press>
  );
}

const s = StyleSheet.create({
  form: { flexDirection: "row", alignItems: "center", marginTop: 12, paddingHorizontal: 12, gap: 8 },
  rail: { width: 18, alignSelf: "stretch", alignItems: "center", paddingVertical: 18 },
  ring: { width: 16, height: 16, borderRadius: 8, borderWidth: 4 },
  field: { flexDirection: "row", alignItems: "center", minHeight: 52 },
  when: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 },
  walk: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", paddingVertical: 14 },
  bar: { flexDirection: "row", gap: 3, height: 30 },
  barWalk: { minWidth: 24, flexBasis: 0, borderRadius: RADIUS.sm, alignItems: "center", justifyContent: "center" },
  barRide: { minWidth: 44, flexBasis: 0, borderRadius: RADIUS.sm, alignItems: "center", justifyContent: "center" }
});
