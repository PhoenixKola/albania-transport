import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React from "react";
import { SectionList, StyleSheet, View } from "react-native";
import { useLang } from "../i18n";
import { nearestGroups } from "../lib/network";
import type { StopGroup } from "../lib/network";
import type { Place } from "../lib/planner";
import { searchStops } from "../lib/search";
import type { RootParams } from "../navigation";
import { useLocation } from "../state/location";
import { useNetwork } from "../state/network";
import { useUser } from "../state/user";
import { GUTTER, useTheme } from "../theme";
import type { IconName } from "../ui";
import { Divider, Empty, Header, LineBadge, Press, Txt } from "../ui";
import { SearchField } from "../ui/SearchField";

type Row = { key: string; icon: IconName; place: Place; lines: number[] };

export default function PickPlaceScreen({ route, navigation }: NativeStackScreenProps<RootParams, "PickPlace">) {
  const { field } = route.params;
  const { net } = useNetwork();
  const { t } = useLang();
  const { c } = useTheme();
  const { me, status, request } = useLocation();
  const { recents, from, to, setFrom, setTo } = useUser();
  const [query, setQuery] = React.useState("");

  const row = (g: StopGroup, icon: IconName, prefix: string): Row => ({
    key: `${prefix}${g.index}`,
    icon,
    lines: g.lines,
    place: { kind: "stop", name: g.name, lat: g.lat, lon: g.lon, stopIds: g.stops.map((i) => net.stops[i].id) }
  });

  const sections = React.useMemo(() => {
    if (query.trim()) return [{ title: "", data: searchStops(net, query).map((g) => row(g, "bus", "q")) }];
    const popular = [...net.groups].sort((a, b) => b.lines.length - a.lines.length).slice(0, 12);
    return [
      { title: t.recent, data: recents.map((p, i): Row => ({ key: `r${i}`, icon: "time-outline", place: p, lines: [] })) },
      { title: t.nearby, data: me ? nearestGroups(net, me, 4).map((x) => row(x.group, "navigate-outline", "n")) : [] },
      { title: t.popular, data: popular.map((g) => row(g, "bus-outline", "p")) }
    ].filter((x) => x.data.length);
  }, [net, query, recents, me, t]);

  const choose = (place: Place) => {
    if (field === "from") setFrom(place);
    else {
      setTo(place);
      if (!from && me) setFrom({ kind: "me", name: "", ...me });
    }
    navigation.popTo("Tabs", { screen: "Plan" });
  };

  const other = field === "from" ? to : from;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={field === "from" ? t.pickStart : t.pickEnd} onBack={navigation.goBack}>
        <SearchField value={query} onChange={setQuery} placeholder={t.searchPlaces} autoFocus />
      </Header>
      <SectionList
        sections={sections}
        keyExtractor={(x) => x.key}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 24 }}
        ItemSeparatorComponent={() => <Divider inset={56} />}
        ListHeaderComponent={
          query || other?.kind === "me" ? null : (
            <Press
              style={s.row}
              disabled={status === "finding"}
              onPress={async () => {
                const here = me ?? (await request());
                if (here) choose({ kind: "me", name: "", ...here });
              }}
            >
              <Ionicons name="navigate" size={22} color={c.brandText} style={s.icon} />
              <View style={{ flex: 1 }}>
                <Txt v="strong" color="brandText">
                  {t.myLocation}
                </Txt>
                {status === "denied" || status === "far" || status === "failed" ? (
                  <Txt v="small" color="muted">
                    {status === "denied" ? t.locationDenied : status === "far" ? t.locationFar : t.locationFailed}
                  </Txt>
                ) : null}
              </View>
            </Press>
          )
        }
        ListEmptyComponent={<Empty icon="search-outline" title={t.noPlaces} body={t.noPlacesHint} />}
        renderSectionHeader={({ section }) =>
          section.title ? (
            <Txt v="smallStrong" color="muted" style={s.section}>
              {section.title}
            </Txt>
          ) : null
        }
        renderItem={({ item }) => (
          <Press style={s.row} onPress={() => choose(item.place)}>
            <Ionicons name={item.icon} size={22} color={c.muted} style={s.icon} />
            <Txt v="strong" numberOfLines={1} style={{ flex: 1 }}>
              {item.place.name}
            </Txt>
            <View style={s.badges}>
              {item.lines.slice(0, 4).map((l) => (
                <LineBadge key={l} line={net.lines[l]} size="sm" />
              ))}
            </View>
          </Press>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: GUTTER, paddingVertical: 8 },
  icon: { width: 28, textAlign: "center" },
  section: { paddingHorizontal: GUTTER, paddingTop: 18, paddingBottom: 4 },
  badges: { flexDirection: "row", gap: 4 }
});
