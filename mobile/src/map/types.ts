import type { Bounds, LatLon } from "../lib/geo";

export type MapLine = { id: string; color: string; points: LatLon[]; faded?: boolean; dashed?: boolean };
export type MapStop = LatLon & { index: number; color: string; big?: boolean };
export type MapBus = LatLon & { key: string; color: string };
export type Focus = { key: string; bounds?: Bounds; center?: LatLon; zoom?: number };

export type TransitMapProps = {
  lines: MapLine[];
  stops: MapStop[];
  buses?: MapBus[];
  selected?: number | null;
  pin?: LatLon | null;
  me?: LatLon | null;
  focus: Focus;
  /** Space covered by UI drawn over the map. */
  inset?: { top: number; bottom: number };
  /** Many buses at once: draw them smaller while the whole city is in view. */
  crowded?: boolean;
  /** Hide the small stops until the map is zoomed in this far. */
  stopZoom?: number;
  interactive?: boolean;
  onStop?: (index: number) => void;
  onPress?: () => void;
  onLongPress?: (at: LatLon) => void;
};
