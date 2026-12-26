import React from "react";
import type { Place } from "../lib/planner";
import { usePersisted } from "../storage/persisted";

type Favorites = { routes: string[]; stops: string[] };

const isFavorites = (x: any): x is Favorites => Array.isArray(x?.routes) && Array.isArray(x?.stops);
const isPlaces = (x: unknown): x is Place[] =>
  Array.isArray(x) && x.every((p) => typeof p?.name === "string" && typeof p?.lat === "number");

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [id, ...list]);
export const samePlace = (a: Place | null, b: Place | null) =>
  !!a && !!b && a.kind === b.kind && a.name === b.name && Math.abs(a.lat - b.lat) + Math.abs(a.lon - b.lon) < 1e-4;

type UserValue = {
  favorites: Favorites;
  toggleLine: (id: string) => void;
  toggleStop: (id: string) => void;
  recents: Place[];
  from: Place | null;
  to: Place | null;
  setFrom: (p: Place | null) => void;
  setTo: (p: Place | null) => void;
  swap: () => void;
  /** Local seconds, or null for "now". */
  leaveAt: number | null;
  setLeaveAt: (t: number | null) => void;
};

const UserContext = React.createContext<UserValue | null>(null);

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites] = usePersisted<Favorites>("favorites:v1", { routes: [], stops: [] }, isFavorites);
  const [recents, setRecents] = usePersisted<Place[]>("recents:v1", [], isPlaces);
  const [trip, setTrip] = React.useState<{ from: Place | null; to: Place | null }>({ from: null, to: null });
  const [leaveAt, setLeaveAt] = React.useState<number | null>(null);

  const remember = React.useCallback(
    (p: Place | null) => {
      if (p?.kind === "stop") setRecents((prev) => [p, ...prev.filter((x) => !samePlace(x, p))].slice(0, 6));
    },
    [setRecents]
  );

  const value = React.useMemo<UserValue>(
    () => ({
      favorites,
      toggleLine: (id) => setFavorites((f) => ({ ...f, routes: toggle(f.routes, id) })),
      toggleStop: (id) => setFavorites((f) => ({ ...f, stops: toggle(f.stops, id) })),
      recents,
      from: trip.from,
      to: trip.to,
      setFrom: (p) => {
        remember(p);
        setTrip((prev) => ({ ...prev, from: p }));
      },
      setTo: (p) => {
        remember(p);
        setTrip((prev) => ({ ...prev, to: p }));
      },
      swap: () => setTrip((prev) => ({ from: prev.to, to: prev.from })),
      leaveAt,
      setLeaveAt
    }),
    [favorites, recents, trip, leaveAt, remember, setFavorites]
  );
  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}

export function useUser() {
  const value = React.useContext(UserContext);
  if (!value) throw new Error("useUser needs a UserProvider");
  return value;
}
