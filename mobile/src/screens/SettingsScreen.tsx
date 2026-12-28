import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import Constants from "expo-constants";
import React from "react";
import { Linking, ScrollView, StyleSheet, View } from "react-native";
import { adChoicesRequired, openAdChoices } from "../ads";
import { LINKS } from "../config";
import { dateLabel, useLang } from "../i18n";
import type { RootParams } from "../navigation";
import { useNetwork } from "../state/network";
import { GUTTER, useTheme } from "../theme";
import { Button, Card, Divider, Header, Press, SectionTitle, Segments, Txt } from "../ui";

export default function SettingsScreen({ navigation }: NativeStackScreenProps<RootParams, "Settings">) {
  const { t, lang, setLang } = useLang();
  const { c, mode, setMode } = useTheme();
  const { net, sync, refresh } = useNetwork();
  const status = { idle: "", syncing: "", current: t.upToDate, updated: t.updated, offline: t.offline }[sync];

  const [adChoices, setAdChoices] = React.useState(false);
  React.useEffect(() => {
    adChoicesRequired().then(setAdChoices);
  }, []);

  const links = [
    { label: t.sourcePortal, url: LINKS.portal },
    { label: t.sourceMunicipality, url: LINKS.municipality },
    { label: t.sourceGtfs, url: LINKS.gtfs },
    { label: t.sources, url: LINKS.sources },
    { label: t.privacy, url: LINKS.privacy }
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={t.settings} onBack={navigation.goBack} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 40 }}>
        <SectionTitle>{t.language}</SectionTitle>
        <Segments
          value={lang}
          onChange={setLang}
          options={[
            { value: "sq", label: "Shqip" },
            { value: "en", label: "English" }
          ]}
        />
        <SectionTitle>{t.appearance}</SectionTitle>
        <Segments
          value={mode}
          onChange={setMode}
          options={[
            { value: "system", label: t.system },
            { value: "light", label: t.light },
            { value: "dark", label: t.dark }
          ]}
        />
        <SectionTitle>{t.data}</SectionTitle>
        <Card style={{ padding: 14, gap: 12 }}>
          <View>
            <Txt v="strong">{t.dataValid(dateLabel(net.feed.validTo))}</Txt>
            <Txt v="small" color="muted">
              {t.dataUpdated(dateLabel(net.feed.updatedAt.slice(0, 10).replace(/-/g, "")))}
            </Txt>
          </View>
          <Button kind="quiet" icon="refresh" label={t.checkNow} disabled={sync === "syncing"} onPress={refresh} />
          {status ? (
            <Txt v="small" color="muted" accessibilityLiveRegion="polite">
              {status}
            </Txt>
          ) : null}
        </Card>

        <SectionTitle>{t.about}</SectionTitle>
        <Card>
          {links.map((l, i) => (
            <React.Fragment key={l.url}>
              {i ? <Divider inset={14} /> : null}
              <Press accessibilityRole="link" onPress={() => Linking.openURL(l.url).catch(() => {})} style={s.link}>
                <Txt v="strong" style={{ flex: 1 }}>
                  {l.label}
                </Txt>
                <Ionicons name="open-outline" size={18} color={c.faint} />
              </Press>
            </React.Fragment>
          ))}
          {adChoices ? (
            <>
              <Divider inset={14} />
              <Press onPress={openAdChoices} style={s.link}>
                <Txt v="strong" style={{ flex: 1 }}>
                  {t.adChoices}
                </Txt>
                <Ionicons name="chevron-forward" size={18} color={c.faint} />
              </Press>
            </>
          ) : null}
        </Card>
        <View style={{ gap: 12, marginTop: 18 }}>
          <Txt v="small" color="muted">
            {t.disclaimer}
          </Txt>
          <Txt v="small" color="muted">
            {t.attribution}
          </Txt>
          <Txt v="small" color="faint">
            {t.version} {Constants.expoConfig?.version}
          </Txt>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  link: { flexDirection: "row", alignItems: "center", minHeight: 52, paddingHorizontal: 14, paddingVertical: 8, gap: 10 }
});
