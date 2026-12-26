import AsyncStorage from "@react-native-async-storage/async-storage";
import React from "react";

/** State saved on the device as JSON. Values that fail `valid` are ignored. */
export function usePersisted<T>(key: string, initial: T, valid: (x: unknown) => x is T) {
  const [value, setValue] = React.useState(initial);
  const touched = React.useRef(false);

  React.useEffect(() => {
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (raw === null || touched.current) return;
        let parsed: unknown = raw;
        try {
          parsed = JSON.parse(raw);
        } catch {
          // Version 1 stored the language as a bare string.
        }
        if (valid(parsed)) setValue(parsed);
      })
      .catch(() => {});
  }, [key]);

  const set = React.useCallback(
    (next: T | ((prev: T) => T)) => {
      touched.current = true;
      setValue((prev) => {
        const v = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        AsyncStorage.setItem(key, JSON.stringify(v)).catch(() => {});
        return v;
      });
    },
    [key]
  );

  return [value, set] as const;
}
