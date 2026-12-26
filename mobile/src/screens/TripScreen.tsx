import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { directionLabel, duration, useLang } from "../i18n";
import { boundsOf } from "../lib/geo";
import type { LatLon } from "../lib/geo";
import { pathSlice } from "../lib/network";
import { clockSpan, clock } from "../lib/time";
import { TransitMap } from "../map/TransitMap";
import type { MapLine, MapStop } from "../map/types";
import type { RootParams } from "../navigation";
import { useLocation } from "../state/location";
import { useNetwork } from "../state/network";
import { useUser } from "../state/user";
import { GUTTER, useTheme } from "../theme";
import { Card, Header, LineBadge, Press, Txt } from "../ui";

export default function TripScreen({ route, navigation }: NativeStackScreenProps<RootParams, "Trip">) {
  const { itinerary: trip, toName } = route.params;
  const { net } = useNetwork();
  const { t } = useLang();
  const { c, dark } = useTheme();
  const { me } = useLocation();
  const { from, to } = useUser();
  const ends = React.useRef({ from, to }).current;

  const { lines, stops, bounds } = React.useMemo(() => {
    const lines: MapLine[] = [];
    const stops: MapStop[] = [];
    trip.legs.forEach((leg, i) => {
      if (leg.kind === "ride") {
        const color = net.lines[leg.line].color;
        lines.push({ id: `r${i}`, color, points: pathSlice(net, leg.pattern, leg.fromPos, leg.toPos) });
        for (const at of [leg.from, leg.to]) stops.push({ index: at, lat: net.stops[at].lat, lon: net.stops[at].lon, color, big: true });
      } else {
        const a: LatLon | null = leg.from === null ? ends.from : net.stops[leg.from];
        const b: LatLon | null = leg.to === null ? ends.to : net.stops[leg.to];
        if (a && b) lines.push({ id: `w${i}`, color: dark ? "#C9D1DD" : "#3A4352", points: [a, b], dashed: true });
      }
    });
    return { lines, stops, bounds: boundsOf(lines.flatMap((l) => l.points)) };
  }, [trip, net, dark]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={`${clock(trip.leave)} – ${clock(trip.arrive)}`} onBack={navigation.goBack} right={<Txt v="heading">{duration(clockSpan(trip.leave, trip.arrive), t)}</Txt>} />
      <ScrollView contentContainerStyle={{ paddingBottom: 36 }}>
        <View style={{ height: 270, overflow: "hidden" }}>
          <TransitMap lines={lines} stops={stops} pin={ends.to} me={me} focus={{ key: trip.key, bounds }} />
        </View>
        <Card style={s.card}>
          {trip.legs.map((leg, i) => {
            if (leg.kind === "walk") {
              const minutes = Math.max(1, Math.round((leg.arrive - leg.depart) / 60));
              const target = leg.to === null ? toName : net.stops[leg.to].name;
              return (
                <View key={i} style={s.walk}>
                  <Txt v="smallStrong" color="muted" style={s.time}>
                    {i === 0 ? clock(leg.depart) : ""}
                  </Txt>
                  <View style={s.rail}>
                    <Ionicons name="walk" size={20} color={c.muted} />
                  </View>
                  <Txt color="muted" style={{ flex: 1 }}>
                    {t.changeWalk(minutes, target)}
                  </Txt>
                </View>
              );
            }
            const line = net.lines[leg.line];
            const n = leg.toPos - leg.fromPos;
            return (
              <View key={i}>
                <Node time={clock(leg.depart)} color={line.color} position="start">
                  <Txt v="small" color="muted">
                    {t.board}
                  </Txt>
                  <Press onPress={() => navigation.push("Stop", { stopId: net.stops[leg.from].id })}>
                    <Txt v="strong">{net.stops[leg.from].name}</Txt>
                  </Press>
                </Node>
                <Node color={line.color} position="middle">
                  <Press
                    onPress={() => navigation.push("Line", { lineId: line.id, pattern: leg.pattern })}
                    style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 }}
                  >
                    <LineBadge line={line} />
                    <View style={{ flex: 1 }}>
                      <Txt v="strong" numberOfLines={1}>
                        {t.towards(directionLabel(net, net.patterns[leg.pattern], t))}
                      </Txt>
                      <Txt v="small" color="muted">
                        {t.rideStops(n)} · {duration(clockSpan(leg.depart, leg.arrive), t)}
                      </Txt>
                    </View>
                  </Press>
                </Node>
                <Node time={clock(leg.arrive)} color={line.color} position="end">
                  <Txt v="small" color="muted">
                    {t.alight}
                  </Txt>
                  <Press onPress={() => navigation.push("Stop", { stopId: net.stops[leg.to].id })}>
                    <Txt v="strong">{net.stops[leg.to].name}</Txt>
                  </Press>
                </Node>
              </View>
            );
          })}
          <View style={[s.walk, { minHeight: 56 }]}>
            <Txt v="smallStrong" style={s.time}>
              {clock(trip.arrive)}
            </Txt>
            <View style={s.rail}>
              <Ionicons name="flag" size={20} color={c.brandText} />
            </View>
            <Txt v="strong" style={{ flex: 1 }}>
              {t.arrive} · {toName}
            </Txt>
          </View>
        </Card>
        <Txt v="small" color="faint" style={{ marginTop: 14, marginHorizontal: GUTTER, textAlign: "center" }}>
          {t.scheduled}
        </Txt>
      </ScrollView>
    </View>
  );
}

function Node({
  time,
  color,
  position,
  children
}: {
  time?: string;
  color: string;
  position: "start" | "middle" | "end";
  children: React.ReactNode;
}) {
  const { c } = useTheme();
  return (
    <View style={s.node}>
      <Txt v="smallStrong" style={[s.time, { paddingTop: 9 }]}>
        {time ?? ""}
      </Txt>
      <View style={[s.rail, { alignSelf: "stretch" }]}>
        <View
          style={{
            position: "absolute",
            width: 8,
            backgroundColor: color,
            top: position === "start" ? 20 : 0,
            bottom: position === "end" ? undefined : 0,
            height: position === "end" ? 20 : undefined
          }}
        />
        {position !== "middle" ? <View style={[s.stop, { borderColor: color, backgroundColor: c.card }]} /> : null}
      </View>
      <View style={{ flex: 1, paddingVertical: 6 }}>{children}</View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { marginHorizontal: GUTTER, marginTop: 14, paddingVertical: 8, paddingHorizontal: 12 },
  node: { flexDirection: "row", gap: 8 },
  walk: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 },
  time: { width: 46 },
  rail: { width: 28, alignItems: "center" },
  stop: { width: 20, height: 20, borderRadius: 10, borderWidth: 5, marginTop: 10 }
});
