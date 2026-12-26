import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { directionLabel, duration, lineTitle, useLang } from "../i18n";
import { boundsOf } from "../lib/geo";
import { busesOn, daySummary, patternPath, tripsOn } from "../lib/network";
import { clock, dayOf, minutesUntil } from "../lib/time";
import { TransitMap } from "../map/TransitMap";
import type { RootParams } from "../navigation";
import { useNetwork } from "../state/network";
import { useNow } from "../state/useNow";
import { useUser } from "../state/user";
import { GUTTER, onColor, useTheme } from "../theme";
import { Card, Header, IconButton, LineBadge, Press, SectionTitle, Segments, Txt } from "../ui";
import { Timetable } from "../ui/Timetable";

export default function LineScreen({ route, navigation }: NativeStackScreenProps<RootParams, "Line">) {
  const { net } = useNetwork();
  const { t } = useLang();
  const { c, dark } = useTheme();
  const now = useNow(5);
  const { favorites, toggleLine } = useUser();
  const line = net.lines[net.lineById.get(route.params.lineId) ?? 0];
  const [picked, setPicked] = React.useState(route.params.pattern);
  const patternId = picked !== undefined && line.patterns.includes(picked) ? picked : line.patterns[0];
  const pattern = net.patterns[patternId];
  const today = dayOf(now);
  const saved = favorites.routes.includes(line.id);

  const { path } = patternPath(net, patternId);
  const mapLines = React.useMemo(() => [{ id: "line", color: line.color, points: path.points }], [path, line.color]);
  const mapStops = React.useMemo(
    () => pattern.stops.map((i) => ({ index: i, lat: net.stops[i].lat, lon: net.stops[i].lon, color: line.color, big: true })),
    [net, pattern, line.color]
  );
  const focus = React.useMemo(() => ({ key: `p${patternId}`, bounds: boundsOf(path.points) }), [patternId, path]);
  const buses = busesOn(net, patternId, now);
  const mapBuses = React.useMemo(
    () => buses.map((b) => ({ key: b.key, color: line.color, ...b.at })),
    [now, patternId, line.color]
  );

  const summary = daySummary(net, patternId, today, now);
  const nextAt = React.useMemo(() => {
    const trips = [today - 1, today].flatMap((d) => tripsOn(net, patternId, d));
    return pattern.stops.map((_, pos) => {
      let best = Infinity;
      for (const trip of trips) {
        const at = trip.start + trip.offsets[pos];
        if (at >= now && at < best) best = at;
      }
      return best;
    });
  }, [net, patternId, now, today]);

  const facts = summary
    ? [
        { label: t.frequency, value: summary.headway ? `${Math.round(summary.headway / 60)} ${t.min}` : "–" },
        { label: t.firstBus, value: clock(summary.first) },
        { label: t.lastBus, value: clock(summary.last) },
        { label: t.rideTime, value: duration(summary.duration, t) }
      ]
    : [];
  const ink = onColor(line.color);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header
        tint={line.color}
        title={`${line.short}  ${lineTitle(line.long, t)}`}
        onBack={navigation.goBack}
        right={
          <IconButton
            icon={saved ? "star" : "star-outline"}
            label={saved ? t.unsave : t.save}
            selected={saved}
            onPress={() => toggleLine(line.id)}
            color={ink}
            background={ink === "#FFFFFF" ? "rgba(0,0,0,0.18)" : "rgba(255,255,255,0.45)"}
          />
        }
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 36 }}>
        <View style={s.map}>
          <TransitMap
            lines={mapLines}
            stops={mapStops}
            buses={mapBuses}
            focus={focus}
            onStop={(i) => navigation.push("Stop", { stopId: net.stops[i].id })}
          />
        </View>
        <View style={{ paddingHorizontal: GUTTER }}>
          {line.patterns.length > 1 ? (
            <View style={{ marginTop: 14 }}>
              <Segments
                value={patternId}
                onChange={setPicked}
                options={line.patterns.map((p) => ({ value: p, label: t.towards(directionLabel(net, net.patterns[p], t)) }))}
              />
            </View>
          ) : null}

          {summary ? (
            <Card style={s.facts}>
              {facts.map((f) => (
                <View key={f.label} style={{ flex: 1, minWidth: 72 }}>
                  <Txt v="small" color="muted">
                    {f.label}
                  </Txt>
                  <Txt v="heading">{f.value}</Txt>
                </View>
              ))}
            </Card>
          ) : (
            <Txt color="muted" style={{ marginTop: 14 }}>
              {t.notRunning}
            </Txt>
          )}

          <SectionTitle
            right={
              <Txt v="small" color="muted">
                {buses.length ? t.busesNow(buses.length) : t.noBusesNow}
              </Txt>
            }
          >
            {t.stops}
          </SectionTitle>
          <Card style={{ paddingVertical: 6 }}>
            {pattern.stops.map((index, pos) => {
              const stop = net.stops[index];
              const last = pos === pattern.stops.length - 1;
              const end = pos === 0 || last;
              const here = buses.filter((b) => b.pos === pos);
              const next = nextAt[pos];
              const wait = Number.isFinite(next) ? minutesUntil(next, now) : null;
              return (
                <Press
                  key={pos}
                  onPress={() => navigation.push("Stop", { stopId: stop.id })}
                  style={[s.stop, { zIndex: pattern.stops.length - pos }]}
                  accessibilityLabel={`${stop.name}${wait === null ? "" : `, ${clock(next)}`}`}
                >
                  <View style={s.rail}>
                    <View
                      style={[
                        s.track,
                        { backgroundColor: line.color, top: pos === 0 ? 24 : 0, bottom: last ? undefined : 0, height: last ? 24 : undefined }
                      ]}
                    />
                    <View
                      style={[
                        end ? s.terminal : s.dot,
                        { backgroundColor: c.card, borderColor: end ? (dark ? "#FFFFFF" : c.text) : line.color }
                      ]}
                    />
                    {here.map((b) => (
                      <View
                        key={b.key}
                        style={[s.bus, { top: 12 + b.fraction * 46, backgroundColor: line.color, borderColor: c.card }]}
                      >
                        <View style={[s.busWindow, { backgroundColor: ink }]} />
                      </View>
                    ))}
                  </View>
                  <Txt v={end ? "strong" : "body"} numberOfLines={1} style={{ flex: 1 }}>
                    {stop.name}
                  </Txt>
                  {wait === null ? null : (
                    <Txt v="smallStrong" color={wait <= 5 ? "brandText" : "muted"}>
                      {wait === 0 ? t.now : wait < 60 ? `${wait} ${t.min}` : clock(next)}
                    </Txt>
                  )}
                </Press>
              );
            })}
          </Card>

          <SectionTitle right={<LineBadge line={line} size="sm" />}>{t.timetable}</SectionTitle>
          <Timetable stop={pattern.stops[0]} patterns={[patternId]} now={now} />
          <Txt v="small" color="faint" style={{ marginTop: 14, textAlign: "center" }}>
            {t.scheduled}
          </Txt>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  map: { height: 250, overflow: "hidden" },
  facts: { flexDirection: "row", flexWrap: "wrap", padding: 14, marginTop: 14, gap: 8 },
  stop: { flexDirection: "row", alignItems: "center", height: 48, paddingRight: 14, gap: 10 },
  rail: { width: 44, alignSelf: "stretch", alignItems: "center", justifyContent: "center", zIndex: 2 },
  track: { position: "absolute", width: 7, left: 18.5 },
  dot: { width: 15, height: 15, borderRadius: 8, borderWidth: 3.5 },
  terminal: { width: 21, height: 21, borderRadius: 11, borderWidth: 5 },
  bus: {
    position: "absolute",
    left: 10,
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2.5,
    alignItems: "center",
    zIndex: 5
  },
  busWindow: { width: 11, height: 5, borderRadius: 1.5, marginTop: 4 }
});
