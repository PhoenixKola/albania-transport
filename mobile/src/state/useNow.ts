import { useIsFocused } from "@react-navigation/native";
import React from "react";
import { AppState } from "react-native";
import { tiranaNow } from "../lib/time";

/** Tirana time in local seconds, refreshed every `step` seconds while this screen is on show. */
export function useNow(step = 10) {
  const focused = useIsFocused();
  const [now, setNow] = React.useState(() => tiranaNow());
  React.useEffect(() => {
    if (!focused) return;
    const tick = () => setNow(tiranaNow());
    tick();
    let timer: ReturnType<typeof setInterval> | null = setInterval(tick, step * 1000);
    const sub = AppState.addEventListener("change", (state) => {
      if (timer) clearInterval(timer);
      timer = null;
      if (state === "active") {
        tick();
        timer = setInterval(tick, step * 1000);
      }
    });
    return () => {
      if (timer) clearInterval(timer);
      sub.remove();
    };
  }, [step, focused]);
  return now;
}
