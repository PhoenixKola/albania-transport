import { useNavigation } from "@react-navigation/native";
import type { NavigatorScreenParams } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { Itinerary } from "./lib/planner";

export type TabParams = { Now: undefined; Plan: undefined; Map: undefined; Lines: undefined };

export type RootParams = {
  Tabs: NavigatorScreenParams<TabParams> | undefined;
  Line: { lineId: string; pattern?: number };
  Stop: { stopId: string };
  Trip: { itinerary: Itinerary; toName: string };
  PickPlace: { field: "from" | "to" };
  Settings: undefined;
};

export const useNav = () => useNavigation<NativeStackNavigationProp<RootParams>>();
