import { Ionicons } from "@expo/vector-icons";
import { SofiaSans_500Medium } from "@expo-google-fonts/sofia-sans/500Medium";
import { SofiaSans_600SemiBold } from "@expo-google-fonts/sofia-sans/600SemiBold";
import { SofiaSans_700Bold } from "@expo-google-fonts/sofia-sans/700Bold";
import { SofiaSans_800ExtraBold } from "@expo-google-fonts/sofia-sans/800ExtraBold";
import { SofiaSansCondensed_800ExtraBold } from "@expo-google-fonts/sofia-sans-condensed/800ExtraBold";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { DarkTheme, DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import React from "react";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { LangProvider, useLang } from "./src/i18n";
import type { RootParams, TabParams } from "./src/navigation";
import LineScreen from "./src/screens/LineScreen";
import LinesScreen from "./src/screens/LinesScreen";
import MapScreen from "./src/screens/MapScreen";
import NowScreen from "./src/screens/NowScreen";
import PickPlaceScreen from "./src/screens/PickPlaceScreen";
import PlanScreen from "./src/screens/PlanScreen";
import SettingsScreen from "./src/screens/SettingsScreen";
import StopScreen from "./src/screens/StopScreen";
import TripScreen from "./src/screens/TripScreen";
import { LocationProvider } from "./src/state/location";
import { NetworkProvider } from "./src/state/network";
import { UserProvider } from "./src/state/user";
import { FONT, ThemeProvider, useTheme } from "./src/theme";
import type { IconName } from "./src/ui";

SplashScreen.preventAutoHideAsync().catch(() => {});

const Stack = createNativeStackNavigator<RootParams>();
const Tab = createBottomTabNavigator<TabParams>();

const ICONS: Record<keyof TabParams, [IconName, IconName]> = {
  Now: ["time-outline", "time"],
  Plan: ["trail-sign-outline", "trail-sign"],
  Map: ["map-outline", "map"],
  Lines: ["bus-outline", "bus"]
};

function Tabs() {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const { t } = useLang();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: c.brandText,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: {
          backgroundColor: c.card,
          borderTopColor: c.border,
          height: 62 + insets.bottom,
          paddingTop: 5,
          paddingBottom: insets.bottom + 5
        },
        tabBarLabelStyle: { fontFamily: FONT.bold, fontSize: 12.5, lineHeight: 19 },
        tabBarAllowFontScaling: false,
        tabBarIcon: ({ focused, color }) => <Ionicons name={ICONS[route.name][focused ? 1 : 0]} size={24} color={color} />
      })}
    >
      <Tab.Screen name="Now" component={NowScreen} options={{ title: t.tabNow }} />
      <Tab.Screen name="Plan" component={PlanScreen} options={{ title: t.tabPlan }} />
      <Tab.Screen name="Map" component={MapScreen} options={{ title: t.tabMap }} />
      <Tab.Screen name="Lines" component={LinesScreen} options={{ title: t.tabLines }} />
    </Tab.Navigator>
  );
}

function Main() {
  const { c, dark } = useTheme();
  const theme = React.useMemo(() => {
    const base = dark ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: c.bg, card: c.card, primary: c.brandText, text: c.text, border: c.border } };
  }, [c, dark]);
  return (
    <NavigationContainer theme={theme} documentTitle={{ formatter: () => "Tirana Transport" }}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen name="Line" component={LineScreen} />
        <Stack.Screen name="Stop" component={StopScreen} />
        <Stack.Screen name="Trip" component={TripScreen} />
        <Stack.Screen name="PickPlace" component={PickPlaceScreen} options={{ animation: "fade_from_bottom" }} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    SofiaSans_500Medium,
    SofiaSans_600SemiBold,
    SofiaSans_700Bold,
    SofiaSans_800ExtraBold,
    SofiaSansCondensed_800ExtraBold
  });
  const [ready, setReady] = React.useState(false);
  const onReady = React.useCallback(() => setReady(true), []);
  const show = ready && (fontsLoaded || !!fontError);

  React.useEffect(() => {
    if (show) SplashScreen.hideAsync().catch(() => {});
  }, [show]);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <LangProvider>
          <NetworkProvider onReady={onReady}>
            <LocationProvider>
              <UserProvider>{show ? <Main /> : null}</UserProvider>
            </LocationProvider>
          </NetworkProvider>
        </LangProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
