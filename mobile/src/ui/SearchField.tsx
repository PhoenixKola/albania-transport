import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { useLang } from "../i18n";
import { FONT, RADIUS, useTheme } from "../theme";
import { Press } from "./index";

export function SearchField({
  value,
  onChange,
  placeholder,
  autoFocus
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoFocus?: boolean;
}) {
  const { c } = useTheme();
  const { t } = useLang();
  return (
    <View style={[s.wrap, { backgroundColor: c.card, borderColor: c.border }]}>
      <Ionicons name="search" size={20} color={c.muted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.faint}
        accessibilityLabel={placeholder}
        autoFocus={autoFocus}
        autoCorrect={false}
        returnKeyType="search"
        maxFontSizeMultiplier={1.5}
        style={[s.input, { color: c.text }]}
      />
      {value ? (
        <Press onPress={() => onChange("")} accessibilityLabel={t.clear} hitSlop={12}>
          <Ionicons name="close-circle" size={20} color={c.faint} />
        </Press>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    marginTop: 12,
    minHeight: 48
  },
  input: { flex: 1, fontFamily: FONT.semi, fontSize: 17, paddingVertical: 10, outlineStyle: "none" } as any
});
