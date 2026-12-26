import type { StyleSpecification } from "@maplibre/maplibre-gl-style-spec";
import type { FeatureCollection } from "geojson";
import darkStyle from "./styles/dark.json";
import lightStyle from "./styles/light.json";
import type { TransitMapProps } from "./types";

const point = (lon: number, lat: number, properties: Record<string, unknown>) => ({
  type: "Feature" as const,
  properties,
  geometry: { type: "Point" as const, coordinates: [lon, lat] }
});

export function linesData(lines: TransitMapProps["lines"]): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: lines
      .filter((l) => l.points.length > 1)
      .map((l) => ({
        type: "Feature",
        properties: { color: l.color, opacity: l.faded ? 0.16 : 1, dashed: !!l.dashed },
        geometry: { type: "LineString", coordinates: l.points.map((p) => [p.lon, p.lat]) }
      }))
  };
}

export const stopsData = (stops: TransitMapProps["stops"], selected?: number | null): FeatureCollection => ({
  type: "FeatureCollection",
  features: stops.map((s) =>
    point(s.lon, s.lat, { index: s.index, color: s.color, big: !!s.big, selected: s.index === selected })
  )
});

export const busesData = (buses: TransitMapProps["buses"] = []): FeatureCollection => ({
  type: "FeatureCollection",
  features: buses.map((b) => point(b.lon, b.lat, { color: b.color }))
});

export const pinData = (pin: TransitMapProps["pin"]): FeatureCollection => ({
  type: "FeatureCollection",
  features: pin ? [point(pin.lon, pin.lat, {})] : []
});

/** Drawn in this order, bottom to top. Shared by the native and web maps. */
export function layerSpecs(dark: boolean, stopZoom: number, crowded = false): Array<{ source: string; spec: any }> {
  const paper = dark ? "#0D1015" : "#FFFFFF";
  const width = ["interpolate", ["linear"], ["zoom"], 11, 2.2, 14, 4.5, 17, 9];
  const isStop = (extra: any) => ["all", ["!=", ["get", "selected"], true], extra];
  const stopPaint = {
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 2.6, 14, 5, 17, 9],
    "circle-color": paper,
    "circle-stroke-color": ["get", "color"],
    "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 11, 1.5, 14, 2.6, 17, 4]
  };
  return [
    {
      source: "lines",
      spec: {
        id: "lines-case",
        type: "line",
        filter: ["==", ["get", "dashed"], false],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": paper,
          "line-opacity": ["*", 0.9, ["get", "opacity"]],
          "line-width": ["interpolate", ["linear"], ["zoom"], 11, 3.6, 14, 7.5, 17, 13]
        }
      }
    },
    {
      source: "lines",
      spec: {
        id: "lines-main",
        type: "line",
        filter: ["==", ["get", "dashed"], false],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": ["get", "color"], "line-opacity": ["get", "opacity"], "line-width": width }
      }
    },
    {
      source: "lines",
      spec: {
        id: "lines-walk",
        type: "line",
        filter: ["==", ["get", "dashed"], true],
        layout: { "line-cap": "round" },
        paint: { "line-color": ["get", "color"], "line-width": 4, "line-dasharray": [0.1, 1.8] }
      }
    },
    {
      source: "stops",
      spec: { id: "stops-small", type: "circle", minzoom: stopZoom, filter: isStop(["!=", ["get", "big"], true]), paint: stopPaint }
    },
    { source: "stops", spec: { id: "stops-big", type: "circle", filter: isStop(["==", ["get", "big"], true]), paint: stopPaint } },
    {
      source: "buses",
      spec: {
        id: "buses-dot",
        type: "circle",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, crowded ? 2.5 : 5, 14, crowded ? 7 : 9, 17, 14],
          "circle-color": ["get", "color"],
          "circle-stroke-color": dark ? "#FFFFFF" : "#12161F",
          "circle-stroke-width": crowded ? ["interpolate", ["linear"], ["zoom"], 11, 1, 14, 2.2] : 2.5
        }
      }
    },
    {
      source: "stops",
      spec: {
        id: "stops-selected",
        type: "circle",
        filter: ["==", ["get", "selected"], true],
        paint: { "circle-radius": 11, "circle-color": "#C4202E", "circle-stroke-color": "#FFFFFF", "circle-stroke-width": 4 }
      }
    },
    {
      source: "pin",
      spec: {
        id: "pin-dot",
        type: "circle",
        paint: { "circle-radius": 10, "circle-color": "#12161F", "circle-stroke-color": "#FFB71B", "circle-stroke-width": 5 }
      }
    }
  ];
}

/** Keeps lines and stops usable when the background map cannot be downloaded. */
/** OpenFreeMap styles ship with the app, so lines and stops still draw when the tiles can't be reached. */
export const baseStyle = (dark: boolean) => (dark ? darkStyle : lightStyle) as unknown as StyleSpecification;
