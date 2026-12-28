import React from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { AdBanner } from "../ads";
import { lineTitle, useLang } from "../i18n";
import type { Line } from "../lib/network";
import { daySummary } from "../lib/network";
import { searchLines } from "../lib/search";
import { clock, dayOf } from "../lib/time";
import { useNav } from "../navigation";
import { useNetwork } from "../state/network";
import { useNow } from "../state/useNow";
import { useUser } from "../state/user";
import { GUTTER, useTheme } from "../theme";
import { Card, Empty, Header, LineBadge, Press, Txt } from "../ui";
import { SearchField } from "../ui/SearchField";
import { Ionicons } from "@expo/vector-icons";

export default function LinesScreen() {
  const { net } = useNetwork();
  const { t } = useLang();
  const { c } = useTheme();
  const nav = useNav();
  const now = useNow(60);
  const { favorites } = useUser();
  const [query, setQuery] = React.useState("");
  const lines = React.useMemo(() => {
    const found = searchLines(net, query);
    const saved = new Set(favorites.routes);
    return query ? found : [...found.filter((l) => saved.has(l.id)), ...found.filter((l) => !saved.has(l.id))];
  }, [net, query, favorites.routes]);

  const status = (line: Line) => {
    const sums = line.patterns.map((p) => daySummary(net, p, dayOf(now), now)).filter((x) => x !== null);
    if (!sums.length) return t.notRunning;
    const first = Math.min(...sums.map((x) => x.first));
    const last = Math.max(...sums.map((x) => x.last));
    const gap = Math.min(...sums.map((x) => x.headway ?? Infinity));
    const span = `${clock(first)} – ${clock(last)}`;
    return Number.isFinite(gap) ? `${t.every(Math.round(gap / 60))} · ${span}` : span;
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={t.lines}>
        <SearchField value={query} onChange={setQuery} placeholder={t.searchLines} />
      </Header>
      <FlatList
        data={lines}
        keyExtractor={(l) => l.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 24, gap: 8 }}
        ListEmptyComponent={<Empty icon="bus-outline" title={t.noLines} />}
        renderItem={({ item }) => (
          <Press onPress={() => nav.navigate("Line", { lineId: item.id })}>
            <Card style={s.row}>
              <LineBadge line={item} size="lg" />
              <View style={{ flex: 1 }}>
                <Txt v="strong" numberOfLines={2}>
                  {lineTitle(item.long, t)}
                </Txt>
                <Txt v="small" color="muted">
                  {status(item)}
                </Txt>
              </View>
              {favorites.routes.includes(item.id) ? <Ionicons name="star" size={18} color={c.amber} /> : null}
            </Card>
          </Press>
        )}
      />
      <AdBanner />
    </View>
  );
}

const s = StyleSheet.create({ row: { flexDirection: "row", alignItems: "center", gap: 14, padding: 12 } });
