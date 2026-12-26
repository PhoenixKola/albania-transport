import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import { StatusBar } from "expo-status-bar";
import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import type { PressableProps, StyleProp, TextProps, TextStyle, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLang } from "../i18n";
import type { Line } from "../lib/network";
import { FONT, GUTTER, RADIUS, onColor, useTheme } from "../theme";
import type { Palette } from "../theme";

export type IconName = React.ComponentProps<typeof Ionicons>["name"];

const VARIANTS = {
  hero: { fontFamily: FONT.heavy, fontSize: 30, lineHeight: 36 },
  title: { fontFamily: FONT.heavy, fontSize: 24, lineHeight: 30 },
  heading: { fontFamily: FONT.bold, fontSize: 19, lineHeight: 25 },
  strong: { fontFamily: FONT.bold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: FONT.regular, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20 },
  smallStrong: { fontFamily: FONT.bold, fontSize: 14, lineHeight: 20 }
} satisfies Record<string, TextStyle>;

export function Txt({
  v = "body",
  color = "text",
  style,
  ...rest
}: TextProps & { v?: keyof typeof VARIANTS; color?: keyof Palette | (string & {}) }) {
  const { c } = useTheme();
  const resolved = color in c ? c[color as keyof Palette] : color;
  return (
    <Text
      maxFontSizeMultiplier={1.5}
      {...rest}
      style={[VARIANTS[v], { color: resolved, fontVariant: ["tabular-nums"] }, style]}
    />
  );
}

export function Press({
  style,
  haptic,
  onPress,
  ...rest
}: Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle>; haptic?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      onPress={(e) => {
        if (haptic && Platform.OS !== "web") Haptics.selectionAsync().catch(() => {});
        onPress?.(e);
      }}
      style={({ pressed }) => [style, pressed && { opacity: 0.65 }, rest.disabled && { opacity: 0.4 }]}
    />
  );
}

export function LineBadge({ line, size = "md" }: { line: Line; size?: "sm" | "md" | "lg" }) {
  const s = { sm: [34, 22, 15], md: [46, 30, 20], lg: [62, 42, 29] }[size];
  return (
    <View style={[styles.badge, { minWidth: s[0], height: s[1], backgroundColor: line.color }]}>
      <Text
        allowFontScaling={false}
        style={{ fontFamily: FONT.badge, fontSize: s[2], lineHeight: s[2] * 1.15, color: onColor(line.color) }}
      >
        {line.short}
      </Text>
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c, dark } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.card, borderColor: dark ? c.border : "transparent" },
        !dark && styles.shadow,
        style
      ]}
    >
      {children}
    </View>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const { c } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginLeft: inset }} />;
}

export function IconButton({
  icon,
  label,
  onPress,
  color,
  background,
  selected
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  background?: string;
  selected?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Press
      haptic
      onPress={onPress}
      hitSlop={4}
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      style={[styles.iconButton, { backgroundColor: background ?? c.sunken }]}
    >
      <Ionicons name={icon} size={22} color={color ?? c.text} />
    </Press>
  );
}

export function Button({
  label,
  icon,
  onPress,
  kind = "primary",
  style,
  disabled
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  kind?: "primary" | "quiet";
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  const fg = kind === "primary" ? "#FFFFFF" : c.text;
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, { backgroundColor: kind === "primary" ? c.brand : c.sunken }, style]}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Txt v="strong" color={fg} style={{ flexShrink: 1, textAlign: "center" }}>
        {label}
      </Txt>
    </Press>
  );
}

export function Segments<T extends string | number>({
  value,
  options,
  onChange
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
}) {
  const { c, dark } = useTheme();
  return (
    <View style={[styles.segments, { backgroundColor: c.sunken }]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Press
            key={o.value}
            haptic
            onPress={() => onChange(o.value)}
            accessibilityState={{ selected: active }}
            style={[styles.segment, active && { backgroundColor: dark ? "#3A4352" : c.card }, active && !dark && styles.shadow]}
          >
            <Txt v="smallStrong" color={active ? "text" : "muted"} numberOfLines={2} style={{ textAlign: "center" }}>
              {o.label}
            </Txt>
          </Press>
        );
      })}
    </View>
  );
}

export function Empty({
  icon,
  title,
  body,
  action
}: {
  icon: IconName;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  const { c } = useTheme();
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={34} color={c.faint} />
      <Txt v="heading" style={{ textAlign: "center" }}>
        {title}
      </Txt>
      {body ? (
        <Txt color="muted" style={{ textAlign: "center", maxWidth: 320 }}>
          {body}
        </Txt>
      ) : null}
      {action ? <Button label={action.label} onPress={action.onPress} style={{ marginTop: 8 }} /> : null}
    </View>
  );
}

export function FocusBar({ style }: { style: "light" | "dark" }) {
  return useIsFocused() ? <StatusBar style={style} /> : null;
}

/** Header for pushed screens. Pass `tint` to paint it in a line's colour. */
export function Header({
  title,
  onBack,
  right,
  tint,
  children
}: {
  title?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  tint?: string;
  children?: React.ReactNode;
}) {
  const { c, dark } = useTheme();
  const { t } = useLang();
  const insets = useSafeAreaInsets();
  const bg = tint ?? c.bg;
  const fg = tint ? onColor(tint) : c.text;
  const lightText = fg === "#FFFFFF";
  return (
    <View style={{ backgroundColor: bg, paddingTop: insets.top + 6, paddingHorizontal: GUTTER, paddingBottom: 12 }}>
      <FocusBar style={tint ? (lightText ? "light" : "dark") : dark ? "light" : "dark"} />
      <View style={styles.headerRow}>
        {onBack ? (
          <IconButton
            icon="arrow-back"
            label={t.back}
            onPress={onBack}
            color={fg}
            background={tint ? (lightText ? "rgba(0,0,0,0.18)" : "rgba(255,255,255,0.45)") : undefined}
          />
        ) : null}
        <Txt v="title" color={fg} numberOfLines={2} accessibilityRole="header" style={{ flex: 1 }}>
          {title}
        </Txt>
        {right}
      </View>
      {children}
    </View>
  );
}

export function SectionTitle({ children, right }: { children: string; right?: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Txt v="heading" accessibilityRole="header" style={{ flex: 1 }}>
        {children}
      </Txt>
      {right}
    </View>
  );
}

export const styles = StyleSheet.create({
  badge: { borderRadius: RADIUS.sm - 1, paddingHorizontal: 6, alignItems: "center", justifyContent: "center" },
  card: { borderRadius: RADIUS.lg, borderWidth: StyleSheet.hairlineWidth },
  shadow: {
    shadowColor: "#1B2740",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2
  },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  button: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    paddingHorizontal: 18,
    paddingVertical: 10,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  segments: { flexDirection: "row", borderRadius: RADIUS.md, padding: 3, gap: 2 },
  segment: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADIUS.md - 3,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    paddingVertical: 4
  },
  empty: { alignItems: "center", gap: 10, paddingHorizontal: 28, paddingVertical: 44 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  section: { flexDirection: "row", alignItems: "center", marginTop: 24, marginBottom: 10, gap: 8 }
});
