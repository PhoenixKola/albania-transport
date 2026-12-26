import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, View } from "react-native";
import { directionLabel, useLang } from "../i18n";
import { boardRows } from "../lib/network";
import type { BoardRow, Network } from "../lib/network";
import { clock, dayOf, minutesUntil } from "../lib/time";
import { useNav } from "../navigation";
import { useNetwork } from "../state/network";
import { useTheme } from "../theme";
import { Card, Divider, LineBadge, Press, Txt } from "./index";

export function Countdown({ at, now }: { at: number; now: number }) {
  const { t } = useLang();
  const m = minutesUntil(at, now);
  if (m >= 60) {
    return (
      <View style={{ alignItems: "flex-end" }}>
        <Txt v="heading">{clock(at)}</Txt>
        {dayOf(at) > dayOf(now) ? (
          <Txt v="small" color="muted">
            {t.tomorrow}
          </Txt>
        ) : null}
      </View>
    );
  }
  if (m === 0) {
    return (
      <Txt v="heading" color="brandText">
        {t.now}
      </Txt>
    );
  }
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}>
      <Txt v="title" color={m <= 5 ? "brandText" : "text"}>
        {m}
      </Txt>
      <Txt v="small" color="muted">
        {t.min}
      </Txt>
    </View>
  );
}

export function DepartureRow({ net, row, now, onPress }: { net: Network; row: BoardRow; now: number; onPress: () => void }) {
  const { t } = useLang();
  const line = net.lines[row.line];
  const label = directionLabel(net, net.patterns[row.pattern], t);
  const [first, ...later] = row.times;
  return (
    <Press onPress={onPress} style={s.row} accessibilityLabel={`${line.short} ${label}, ${clock(first)}`}>
      <LineBadge line={line} />
      <View style={{ flex: 1 }}>
        <Txt v="strong" numberOfLines={1}>
          {label}
        </Txt>
        {later.length ? (
          <Txt v="small" color="muted">
            {later.map(clock).join("   ")}
          </Txt>
        ) : null}
      </View>
      <Countdown at={first} now={now} />
    </Press>
  );
}

/** Departures for one physical stop. */
export function StopBoard({
  stop,
  now,
  walkMinutes,
  max = 4
}: {
  stop: number;
  now: number;
  walkMinutes?: number;
  max?: number;
}) {
  const { net } = useNetwork();
  const { t } = useLang();
  const { c } = useTheme();
  const nav = useNav();
  const info = net.stops[stop];
  const rows = React.useMemo(() => boardRows(net, [stop], now, 3), [net, stop, now]);
  const open = () => nav.navigate("Stop", { stopId: info.id });

  return (
    <Card>
      <Press onPress={open} style={s.head}>
        <View style={{ flex: 1 }}>
          <Txt v="heading" numberOfLines={1}>
            {info.name}
          </Txt>
          <Txt v="small" color="muted" numberOfLines={1}>
            {[walkMinutes ? t.walk(walkMinutes) : "", info.towards ? t.towards(info.towards) : ""]
              .filter(Boolean)
              .join(" · ")}
          </Txt>
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.faint} />
      </Press>
      {rows.slice(0, max).map((row) => (
        <React.Fragment key={row.key}>
          <Divider inset={14} />
          <DepartureRow net={net} row={row} now={now} onPress={open} />
        </React.Fragment>
      ))}
      {rows.length === 0 ? (
        <Txt color="muted" style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
          {t.noDeparturesHere}
        </Txt>
      ) : null}
    </Card>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 12, gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 60 }
});
