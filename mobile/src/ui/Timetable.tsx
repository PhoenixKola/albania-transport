import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { dayLabel, useLang } from "../i18n";
import { departuresAt } from "../lib/network";
import { DAY, dateKey, dayOf } from "../lib/time";
import { useNetwork } from "../state/network";
import { RADIUS, useTheme } from "../theme";
import { Card, Press, Txt } from "./index";

/** A whole day of departures, one row per hour, the way it is printed at a bus stop. */
export function Timetable({ stop, patterns, now }: { stop: number; patterns: number[]; now: number }) {
  const { net } = useNetwork();
  const { t } = useLang();
  const { c } = useTheme();
  const today = dayOf(now);
  const [day, setDay] = React.useState(today);
  const shown = Math.max(day, today);
  const days = Array.from({ length: 7 }, (_, i) => today + i).filter((d) => dateKey(d) <= net.feed.validTo);
  const wanted = patterns.join(",");

  const hours = React.useMemo(() => {
    const out = new Map<number, number[]>();
    const list = departuresAt(net, stop, shown * DAY, (shown + 1) * DAY + 3 * 3600);
    for (const d of list) {
      if (d.day !== shown || !patterns.includes(d.pattern)) continue;
      const hour = Math.floor(d.at / 3600);
      const minute = Math.floor((d.at % 3600) / 60);
      const row = out.get(hour) ?? [];
      if (row[row.length - 1] !== minute) row.push(minute);
      out.set(hour, row);
    }
    return [...out];
  }, [net, stop, wanted, shown]);

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingBottom: 10 }}>
        {days.map((d) => {
          const active = d === shown;
          return (
            <Press
              key={d}
              haptic
              onPress={() => setDay(d)}
              accessibilityState={{ selected: active }}
              style={[s.day, { backgroundColor: active ? c.text : c.sunken }]}
            >
              <Txt v="smallStrong" color={active ? "bg" : "muted"}>
                {dayLabel(d, now, t)}
              </Txt>
            </Press>
          );
        })}
      </ScrollView>
      <Card style={{ paddingVertical: 4 }}>
        {hours.length === 0 ? (
          <Txt color="muted" style={{ padding: 14 }}>
            {t.notRunning}
          </Txt>
        ) : null}
        {hours.map(([hour, minutes]) => {
          const current = hour === Math.floor(now / 3600);
          return (
            <View key={hour} style={[s.hour, current && { backgroundColor: c.brandSoft }]}>
              <Txt v="strong" color={current ? "brandText" : "text"} style={{ width: 34 }}>
                {String(hour % 24).padStart(2, "0")}
              </Txt>
              <View style={s.minutes}>
                {minutes.map((m) => (
                  <Txt key={m} color={hour * 3600 + m * 60 + 59 < now ? "faint" : "text"} style={{ width: 28 }}>
                    {String(m).padStart(2, "0")}
                  </Txt>
                ))}
              </View>
            </View>
          );
        })}
      </Card>
    </>
  );
}

const s = StyleSheet.create({
  day: { minHeight: 40, minWidth: 52, paddingHorizontal: 14, borderRadius: RADIUS.pill, alignItems: "center", justifyContent: "center" },
  hour: { flexDirection: "row", paddingHorizontal: 14, paddingVertical: 7, gap: 10 },
  minutes: { flex: 1, flexDirection: "row", flexWrap: "wrap", columnGap: 4 }
});
