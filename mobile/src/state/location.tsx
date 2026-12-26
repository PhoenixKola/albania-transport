import * as Location from "expo-location";
import React from "react";
import type { LatLon } from "../lib/geo";
import { distance } from "../lib/geo";

const CENTRE: LatLon = { lat: 41.3279, lon: 19.8187 };
const CITY_RADIUS = 20000;
const FIRST_FIX_TIMEOUT = 15000;

export type LocationStatus = "off" | "finding" | "ready" | "far" | "denied" | "failed";
type LocationValue = { status: LocationStatus; me: LatLon | null; request: () => Promise<LatLon | null> };

const LocationContext = React.createContext<LocationValue | null>(null);

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = React.useState<LocationStatus>("off");
  const [me, setMe] = React.useState<LatLon | null>(null);
  const watch = React.useRef<Location.LocationSubscription | null>(null);

  const accept = React.useCallback((pos: Location.LocationObject) => {
    const here = { lat: pos.coords.latitude, lon: pos.coords.longitude };
    const inCity = distance(here, CENTRE) < CITY_RADIUS;
    setMe(inCity ? here : null);
    setStatus(inCity ? "ready" : "far");
    return inCity ? here : null;
  }, []);

  const start = React.useCallback(async (asked: boolean) => {
    setStatus((s) => (s === "ready" ? s : "finding"));
    try {
      const last = await Location.getLastKnownPositionAsync({ maxAge: 120000 });
      const known = last ? accept(last) : null;
      const mayShowUserSettingsDialog = asked && !(await Location.hasServicesEnabledAsync());
      const first = new Promise<LatLon | null>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("no fix")), FIRST_FIX_TIMEOUT);
        Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, distanceInterval: 30, timeInterval: 10000, mayShowUserSettingsDialog },
          (pos) => {
            clearTimeout(timer);
            resolve(accept(pos));
          }
        ).then(
          (sub) => {
            watch.current?.remove();
            watch.current = sub;
          },
          (error) => {
            clearTimeout(timer);
            reject(error);
          }
        );
      });
      if (last) {
        first.catch(() => {});
        return known;
      }
      return await first;
    } catch {
      setStatus((s) => (s === "finding" ? "failed" : s));
      return null;
    }
  }, [accept]);

  const request = React.useCallback(async () => {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) {
      setStatus("denied");
      return null;
    }
    return start(true);
  }, [start]);

  React.useEffect(() => {
    Location.getForegroundPermissionsAsync()
      .then((p) => (p.granted ? start(false) : null))
      .catch(() => {});
    return () => {
      watch.current?.remove();
      watch.current = null;
    };
  }, [start]);

  const value = React.useMemo(() => ({ status, me, request }), [status, me, request]);
  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useLocation() {
  const value = React.useContext(LocationContext);
  if (!value) throw new Error("useLocation needs a LocationProvider");
  return value;
}
