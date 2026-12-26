import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Linking, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Line as SvgLine } from "react-native-svg";
import { lineTitle, useLang } from "../i18n";
import { distance, walkSeconds } from "../lib/geo";
import { nearestGroups } from "../lib/network";
import { dateKey, dayOf } from "../lib/time";
import { useNav } from "../navigation";
import { useLocation } from "../state/location";
import { useNetwork } from "../state/network";
import { useNow } from "../state/useNow";
import { useUser } from "../state/user";
import { GUTTER, RADIUS, useTheme } from "../theme";
import { StopBoard } from "../ui/Board";
import { Button, Card, FocusBar, IconButton, LineBadge, Press, SectionTitle, Txt } from "../ui";

const CENTRE = { lat: 41.3279, lon: 19.8187 };

export default function NowScreen() {
  const { net } = useNetwork();
  const { t } = useLang();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNav();
  const now = useNow();
  const { status, me, request } = useLocation();
  const { favorites } = useUser();

  const savedStops = favorites.stops.map((id) => net.stopById.get(id)).filter((i): i is number => i !== undefined);
  const savedLines = favorites.routes.map((id) => net.lineById.get(id)).filter((i): i is number => i !== undefined);

  const nearby = React.useMemo(() => {
    const here = me ?? CENTRE;
    const boards: Array<{ stop: number; minutes: number }> = [];
    for (const { group } of nearestGroups(net, me ?? CENTRE, 4)) {
      for (const stop of group.stops) {
        boards.push({ stop, minutes: Math.max(1, Math.round(walkSeconds(distance(here, net.stops[stop])) / 60)) });
      }
    }
    return boards.sort((a, b) => a.minutes - b.minutes).slice(0, 6);
  }, [net, me]);

  const expired = dateKey(dayOf(now)) > net.feed.validTo;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <FocusBar style="light" />
      <View style={{ backgroundColor: c.brand, paddingTop: insets.top + 10 }}>
        <View style={s.top}>
          <Txt v="title" color="#FFFFFF" accessibilityRole="header" style={{ flex: 1 }}>
            Tirana Transport
          </Txt>
          <IconButton
            icon="options-outline"
            label={t.settings}
            onPress={() => nav.navigate("Settings")}
            color="#FFFFFF"
            background="rgba(0,0,0,0.18)"
          />
        </View>
        <View style={s.searchWrap}>
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
            <SvgLine x1="0" y1="42" x2="100%" y2="42" stroke={c.amber} strokeWidth={9} />
          </Svg>
          <Press
            onPress={() => nav.navigate("PickPlace", { field: "to" })}
            style={[s.search, { backgroundColor: c.card }]}
            accessibilityRole="search"
          >
            <Svg width={24} height={24}>
              <Circle cx={12} cy={12} r={8} fill={c.card} stroke={c.brandText} strokeWidth={5} />
            </Svg>
            <Txt v="heading" color="muted" style={{ flex: 1 }}>
              {t.whereTo}
            </Txt>
            <Ionicons name="search" size={21} color={c.muted} />
          </Press>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 28 }}>
        {expired ? (
          <View style={[s.notice, { backgroundColor: c.amberSoft }]}>
            <Txt v="strong" color="amberText">
              {t.expired}
            </Txt>
          </View>
        ) : null}

        {savedStops.length || savedLines.length ? (
          <>
            <SectionTitle>{t.saved}</SectionTitle>
            {savedLines.length ? (
              <View style={s.chips}>
                {savedLines.map((i) => (
                  <Press
                    key={i}
                    onPress={() => nav.navigate("Line", { lineId: net.lines[i].id })}
                    accessibilityLabel={`${net.lines[i].short} ${lineTitle(net.lines[i].long, t)}`}
                    hitSlop={6}
                  >
                    <LineBadge line={net.lines[i]} size="lg" />
                  </Press>
                ))}
              </View>
            ) : null}
            <View style={{ gap: 12 }}>
              {savedStops.map((i) => (
                <StopBoard key={i} stop={i} now={now} />
              ))}
            </View>
          </>
        ) : null}

        <SectionTitle>{me ? t.nearby : t.centre}</SectionTitle>
        {me ? null : (
          <Card style={s.locate}>
            {status === "far" ? (
              <Txt color="muted">{t.locationFar}</Txt>
            ) : status === "denied" ? (
              <>
                <Txt color="muted">{t.locationDenied}</Txt>
                <Button kind="quiet" label={t.openSettings} onPress={() => Linking.openSettings()} />
              </>
            ) : (
              <>
                <View>
                  <Txt v="strong">{status === "failed" ? t.locationFailed : t.locationTitle}</Txt>
                  <Txt v="small" color="muted">
                    {t.locationBody}
                  </Txt>
                </View>
                <Button
                  icon="navigate"
                  label={status === "failed" ? t.tryAgain : t.locationAllow}
                  disabled={status === "finding"}
                  onPress={request}
                />
              </>
            )}
          </Card>
        )}
        <View style={{ gap: 12 }}>
          {nearby.map((b) => (
            <StopBoard key={b.stop} stop={b.stop} now={now} walkMinutes={me ? b.minutes : undefined} />
          ))}
        </View>
        <Txt v="small" color="faint" style={{ marginTop: 18, textAlign: "center" }}>
          {t.scheduled}
        </Txt>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", paddingHorizontal: GUTTER, gap: 12 },
  searchWrap: { paddingTop: 14, paddingBottom: 18, paddingHorizontal: GUTTER, marginTop: 2 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: RADIUS.md + 2,
    paddingHorizontal: 14,
    minHeight: 56
  },
  notice: { marginTop: 16, padding: 14, borderRadius: RADIUS.md },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 },
  locate: { padding: 14, gap: 12, marginBottom: 12 }
});
