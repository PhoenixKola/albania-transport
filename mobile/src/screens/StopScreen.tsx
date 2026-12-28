import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React from "react";
import { Linking, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AdBanner } from "../ads";
import { directionLabel, useLang } from "../i18n";
import { boardRows, patternPath } from "../lib/network";
import type { Place } from "../lib/planner";
import { TransitMap } from "../map/TransitMap";
import type { RootParams } from "../navigation";
import { useNetwork } from "../state/network";
import { useNow } from "../state/useNow";
import { useUser } from "../state/user";
import { GUTTER, RADIUS, useTheme } from "../theme";
import { DepartureRow } from "../ui/Board";
import { Button, Card, Divider, Header, IconButton, LineBadge, Press, SectionTitle, Txt } from "../ui";
import { Timetable } from "../ui/Timetable";

export default function StopScreen({ route, navigation }: NativeStackScreenProps<RootParams, "Stop">) {
  const { net } = useNetwork();
  const { t } = useLang();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const { favorites, toggleStop, setFrom, setTo } = useUser();
  const stop = net.stops[net.stopById.get(route.params.stopId) ?? 0];
  const group = net.groups[stop.group];
  const others = group.stops.filter((i) => i !== stop.index);
  const saved = favorites.stops.includes(stop.id);

  const rows = React.useMemo(() => boardRows(net, [stop.index], now, 4), [net, stop, now]);
  const patterns = React.useMemo(
    () =>
      [...new Set(net.visits[stop.index].filter((v) => v.pos < net.patterns[v.pattern].stops.length - 1).map((v) => v.pattern))],
    [net, stop]
  );
  const [picked, setPicked] = React.useState<number | null>(null);
  const shown = picked ?? patterns[0];

  const mapLines = React.useMemo(
    () => patterns.map((p) => ({ id: String(p), color: net.lines[net.patterns[p].line].color, points: patternPath(net, p).path.points })),
    [net, patterns]
  );
  const mapStops = React.useMemo(
    () => group.stops.map((i) => ({ index: i, lat: net.stops[i].lat, lon: net.stops[i].lon, color: c.muted, big: true })),
    [net, group, c.muted]
  );

  const plan = (set: (p: Place) => void) => {
    set({ kind: "stop", name: group.name, lat: group.lat, lon: group.lon, stopIds: group.stops.map((i) => net.stops[i].id) });
    navigation.navigate("Tabs", { screen: "Plan" });
  };
  const walk = () => {
    const at = `${stop.lat},${stop.lon}`;
    const native = Platform.OS === "ios" ? `http://maps.apple.com/?daddr=${at}&dirflg=w` : `geo:${at}?q=${at}(${encodeURIComponent(stop.name)})`;
    Linking.openURL(native).catch(() =>
      Linking.openURL(`https://www.openstreetmap.org/?mlat=${stop.lat}&mlon=${stop.lon}#map=18/${stop.lat}/${stop.lon}`)
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header
        title={stop.name}
        onBack={navigation.goBack}
        right={
          <IconButton
            icon={saved ? "star" : "star-outline"}
            label={saved ? t.unsave : t.save}
            selected={saved}
            onPress={() => toggleStop(stop.id)}
            color={saved ? c.amber : undefined}
          />
        }
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 36 }}>
        <View style={s.map}>
          <TransitMap
            lines={mapLines}
            stops={mapStops}
            selected={stop.index}
            focus={{ key: stop.id, center: stop, zoom: 15.5 }}
            onStop={(i) => i !== stop.index && navigation.setParams({ stopId: net.stops[i].id })}
          />
        </View>
        <View style={{ paddingHorizontal: GUTTER }}>
          <View style={s.actions}>
            <Button label={t.goHere} icon="flag" onPress={() => plan(setTo)} style={{ flex: 1 }} />
            <Button label={t.fromHere} icon="log-out-outline" kind="quiet" onPress={() => plan(setFrom)} style={{ flex: 1 }} />
            <IconButton icon="walk" label={t.walkThere} onPress={walk} />
          </View>

          <SectionTitle
            right={
              stop.towards ? (
                <Txt v="small" color="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {t.towards(stop.towards)}
                </Txt>
              ) : undefined
            }
          >
            {t.nextBuses}
          </SectionTitle>
          <Card>
            {rows.map((row, i) => (
              <React.Fragment key={row.key}>
                {i ? <Divider inset={14} /> : null}
                <DepartureRow
                  net={net}
                  row={row}
                  now={now}
                  onPress={() => navigation.push("Line", { lineId: net.lines[row.line].id, pattern: row.pattern })}
                />
              </React.Fragment>
            ))}
            {rows.length === 0 ? (
              <Txt color="muted" style={{ padding: 14 }}>
                {patterns.length ? t.noDepartures : t.noDeparturesHere}
              </Txt>
            ) : null}
          </Card>

          {others.length ? (
            <>
              <SectionTitle>{t.sameName}</SectionTitle>
              <Card>
                {others.map((i, n) => (
                  <React.Fragment key={i}>
                    {n ? <Divider inset={14} /> : null}
                    <Press onPress={() => navigation.setParams({ stopId: net.stops[i].id })} style={s.other}>
                      <View style={{ flex: 1 }}>
                        <Txt v="strong">{net.stops[i].name}</Txt>
                        {net.stops[i].towards ? (
                          <Txt v="small" color="muted">
                            {t.towards(net.stops[i].towards)}
                          </Txt>
                        ) : null}
                      </View>
                      <View style={s.badges}>
                        {net.stops[i].lines.slice(0, 4).map((l) => (
                          <LineBadge key={l} line={net.lines[l]} size="sm" />
                        ))}
                      </View>
                    </Press>
                  </React.Fragment>
                ))}
              </Card>
            </>
          ) : null}

          {patterns.length ? (
            <>
              <SectionTitle>{t.timetable}</SectionTitle>
              {patterns.length > 1 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 10 }}>
                  {patterns.map((p) => {
                    const active = p === shown;
                    return (
                      <Press
                        key={p}
                        haptic
                        onPress={() => setPicked(p)}
                        accessibilityState={{ selected: active }}
                        style={[s.pick, { backgroundColor: active ? c.card : c.sunken, borderColor: active ? c.text : "transparent" }]}
                      >
                        <LineBadge line={net.lines[net.patterns[p].line]} size="sm" />
                        <Txt v="smallStrong" color={active ? "text" : "muted"}>
                          {directionLabel(net, net.patterns[p], t)}
                        </Txt>
                      </Press>
                    );
                  })}
                </ScrollView>
              ) : null}
              <Timetable stop={stop.index} patterns={[patterns.includes(shown) ? shown : patterns[0]]} now={now} />
            </>
          ) : null}
          <Txt v="small" color="faint" style={{ marginTop: 14, textAlign: "center" }}>
            {t.scheduled}
          </Txt>
        </View>
      </ScrollView>
      <AdBanner bottomInset={insets.bottom} />
    </View>
  );
}

const s = StyleSheet.create({
  map: { height: 190, overflow: "hidden" },
  actions: { flexDirection: "row", gap: 10, marginTop: 14, alignItems: "center" },
  other: { flexDirection: "row", alignItems: "center", padding: 14, gap: 10 },
  badges: { flexDirection: "row", gap: 4 },
  pick: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 42,
    paddingHorizontal: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1.5
  }
});
