import React from "react";
import { useColorScheme } from "react-native";
import { usePersisted } from "./storage/persisted";

export type ThemeMode = "system" | "light" | "dark";

const LIGHT = {
  bg: "#F1F3F6",
  card: "#FFFFFF",
  sunken: "#E8EBF0",
  border: "#DDE2E9",
  text: "#12161F",
  muted: "#525C6D",
  faint: "#687284",
  brand: "#C4202E",
  brandText: "#B81C29",
  brandSoft: "#FBE8EA",
  amber: "#FFB71B",
  amberSoft: "#FFF1D2",
  amberText: "#7A4F00"
};

export type Palette = typeof LIGHT;

const DARK: Palette = {
  bg: "#0D1015",
  card: "#171B23",
  sunken: "#222833",
  border: "#2A313D",
  text: "#F2F4F7",
  muted: "#A8B1BF",
  faint: "#8C96A6",
  brand: "#B01D2A",
  brandText: "#FF7C82",
  brandSoft: "#3A181D",
  amber: "#FFB71B",
  amberSoft: "#3A2C0C",
  amberText: "#FFCE66"
};

export const FONT = {
  regular: "SofiaSans_500Medium",
  semi: "SofiaSans_600SemiBold",
  bold: "SofiaSans_700Bold",
  heavy: "SofiaSans_800ExtraBold",
  badge: "SofiaSansCondensed_800ExtraBold"
};

export const GUTTER = 16;
export const RADIUS = { sm: 8, md: 12, lg: 18, pill: 999 };

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const INK = "#12161F";

/** The feed asks for white text on some pale line colours; pick whichever is readable. */
export const onColor = (hex: string) => (1.05 / (luminance(hex) + 0.05) >= 3 ? "#FFFFFF" : INK);

type ThemeValue = { c: Palette; dark: boolean; mode: ThemeMode; setMode: (m: ThemeMode) => void };

const ThemeContext = React.createContext<ThemeValue | null>(null);
const isMode = (x: unknown): x is ThemeMode => x === "system" || x === "light" || x === "dark";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setMode] = usePersisted<ThemeMode>("prefs:theme:v1", "system", isMode);
  const dark = mode === "system" ? system === "dark" : mode === "dark";
  const value = React.useMemo(() => ({ c: dark ? DARK : LIGHT, dark, mode, setMode }), [dark, mode, setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = React.useContext(ThemeContext);
  if (!value) throw new Error("useTheme needs a ThemeProvider");
  return value;
}
