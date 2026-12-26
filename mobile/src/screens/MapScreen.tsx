import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLang } from "../i18n";
import { boundsOf } from "../lib/geo";
import { busesOn, compareLines, networkBounds, patternPath } from "../lib/network";
import { TransitMap } from "../map/TransitMap";
import type { Focus } from "../map/types";
import { useNav } from "../navigation";
import { useLocation } from "../state/location";
import { useNetwork } from "../state/network";
import { useNow } from "../state/useNow";
import { useUser } from "../state/user";
import { GUTTER, RADIUS, useTheme } from "../theme";
import { StopBoard } from "../ui/Board";
import { FocusBar, IconButton, LineBadge, Press, Txt, styles as ui } from "../ui";

const CENTRE = { lat: 41.3279, lon: 19.8187 };

export default function MapScreen() {
  const { net, sync } = useNetwork();
  const { t } = useLang();
  const { c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNav();
  const { me, request } = useLocation();
  const { from, setFrom, setTo } = useUser();
  const [line, setLine] = React.useState<number | null>(null);
  const [stop, setStop] = React.useState<number | null>(null);
  const [focus, setFocus] = React.useState<Focus>(() => ({ key: "city", center: me ?? CENTRE, zoom: 13 }));
  const now = useNow(4);
  const slowNow = Math.floor(now / 20) * 20;

  const sorted = React.useMemo(() => [...net.lines].sort(compareLines), [net]);
  const mapLines = React.useMemo(
    () =>
      net.patterns
        .map((p) => ({
          id: String(p.index),
          color: net.lines[p.line].color,
          points: patternPath(net, p.index).path.points,
          faded: line !== null && p.line !== line
        }))
        .sort((a, b) => Number(b.faded) - Number(a.faded)),
    [net, line]
  );
  const mapStops = React.useMemo(
    () =>
      net.stops
        .filter((x) => line === null || x.lines.includes(line))
        .map((x) => ({
          index: x.index,
          lat: x.lat,
          lon: x.lon,
          color: line === null ? (dark ? "#A8B1BF" : "#3A4352") : net.lines[line].color,
          big: line !== null
        })),
    [net, line, dark]
  );
  const buses = React.useMemo(() => {
    const patterns = line === null ? net.patterns.map((p) => p.index) : net.lines[line].patterns;
    return patterns.flatMap((p) =>
      busesOn(net, p, now).map((b) => ({ key: b.key, color: net.lines[net.patterns[p].line].color, ...b.at }))
    );
  }, [net, line, now]);

  const pick = (next: number | null) => {
    setLine(next);
    setStop(null);
    const bounds =
      next === null ? networkBounds(net) : boundsOf(net.lines[next].patterns.flatMap((p) => patternPath(net, p).path.points));
    setFocus({ key: `line${next}:${Date.now()}`, bounds });
  };

  const locate = async () => {
    const here = me ?? (await request());
    if (here) setFocus({ key: `me:${Date.now()}`, center: here, zoom: 15.5 });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <FocusBar style={dark ? "light" : "dark"} />
      <TransitMap
        lines={mapLines}
        stops={mapStops}
        buses={buses}
        selected={stop}
        me={me}
        focus={focus}
        inset={{ top: insets.top + 56, bottom: 0 }}
        stopZoom={12.6}
        crowded={line === null}
        onStop={(i) => {
          setStop(i);
          setFocus({ key: `stop${i}`, center: net.stops[i], zoom: 15 });
        }}
        onPress={() => setStop(null)}
        onLongPress={(at) => {
          setTo({ kind: "point", name: "", ...at });
          if (!from && me) setFrom({ kind: "me", name: "", ...me });
          nav.navigate("Tabs", { screen: "Plan" });
        }}
      />

      <View style={[s.top, { top: insets.top + 8 }]} pointerEvents="box-none">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          <Press
            haptic
            onPress={() => pick(null)}
            accessibilityState={{ selected: line === null }}
            style={[s.all, ui.shadow, { backgroundColor: line === null ? c.text : c.card }]}
          >
            <Txt v="smallStrong" numberOfLines={1} color={line === null ? "bg" : "text"}>
              {t.allLines}
            </Txt>
          </Press>
          {sorted.map((l) => (
            <Press
              key={l.id}
              haptic
              onPress={() => pick(line === l.index ? null : l.index)}
              accessibilityLabel={`${l.short} ${l.long}`}
              accessibilityState={{ selected: line === l.index }}
              style={[
                s.chip,
                ui.shadow,
                { backgroundColor: c.card, borderColor: line === l.index ? c.text : c.card, opacity: line === null || line === l.index ? 1 : 0.75 }
              ]}
            >
              <LineBadge line={l} size="md" />
            </Press>
          ))}
        </ScrollView>
        {sync === "offline" ? (
          <View style={[s.note, { backgroundColor: c.amberSoft }]}>
            <Txt v="small" color="amberText">
              {t.mapOffline}
            </Txt>
          </View>
        ) : null}
      </View>

      <View style={s.bottom} pointerEvents="box-none">
        <View style={s.tools} pointerEvents="box-none">
          <IconButton icon="scan-outline" label={t.showAll} onPress={() => pick(line)} background={c.card} />
          <IconButton icon="locate" label={t.recentre} onPress={locate} background={c.card} />
        </View>
        {stop !== null ? (
          <StopBoard stop={stop} now={slowNow} max={3} />
        ) : line !== null ? (
          <Press
            onPress={() => nav.navigate("Line", { lineId: net.lines[line].id })}
            style={[s.hint, ui.shadow, { backgroundColor: c.card, flexDirection: "row", alignItems: "center", gap: 10 }]}
          >
            <LineBadge line={net.lines[line]} />
            <Txt v="strong" style={{ flex: 1 }}>
              {buses.length ? t.busesNow(buses.length) : t.noBusesNow}
            </Txt>
            <Txt v="smallStrong" color="brandText">
              {t.timetable}
            </Txt>
          </Press>
        ) : (
          <View style={[s.hint, ui.shadow, { backgroundColor: c.card }]} pointerEvents="none">
            <Txt v="small" color="muted">
              {t.mapHint}
            </Txt>
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  top: { position: "absolute", left: 0, right: 0, gap: 8 },
  chips: { paddingHorizontal: GUTTER, gap: 8, paddingBottom: 6, alignItems: "center" },
  all: { height: 42, paddingHorizontal: 14, borderRadius: RADIUS.md, justifyContent: "center" },
  chip: { padding: 4, borderRadius: RADIUS.md, borderWidth: 2 },
  note: { marginHorizontal: GUTTER, padding: 10, borderRadius: RADIUS.md },
  bottom: { position: "absolute", left: GUTTER, right: GUTTER, bottom: 30, gap: 10 },
  tools: { alignSelf: "flex-end", gap: 10 },
  hint: { borderRadius: RADIUS.md, padding: 12 }
});
