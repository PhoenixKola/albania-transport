import "maplibre-gl/dist/maplibre-gl.css";
import maplibregl from "maplibre-gl";
import React from "react";
import { useTheme } from "../theme";
import { baseStyle, busesData, layerSpecs, linesData, pinData, stopsData } from "./layers";
import type { TransitMapProps } from "./types";

/** Browser twin of the native map, used for development and store screenshots. */
export function TransitMap(props: TransitMapProps) {
  const { dark } = useTheme();
  const host = React.useRef<HTMLDivElement>(null);
  const map = React.useRef<maplibregl.Map | null>(null);
  const latest = React.useRef(props);
  latest.current = props;

  const data = (): Record<string, any> => ({
    lines: linesData(latest.current.lines),
    stops: stopsData(latest.current.stops, latest.current.selected),
    buses: busesData(latest.current.buses),
    pin: pinData(latest.current.pin)
  });

  const move = (duration: number) => {
    const { focus, inset } = latest.current;
    const padding = { top: (inset?.top ?? 0) + 36, bottom: (inset?.bottom ?? 0) + 36, left: 36, right: 36 };
    if (focus.bounds) map.current?.fitBounds(focus.bounds, { padding, duration });
    else if (focus.center) {
      map.current?.easeTo({ center: [focus.center.lon, focus.center.lat], zoom: focus.zoom ?? 15, padding, duration });
    }
  };

  React.useEffect(() => {
    const m = new maplibregl.Map({
      container: host.current!,
      style: baseStyle(dark) as maplibregl.StyleSpecification,
      center: [19.8187, 41.3279],
      zoom: 12,
      interactive: latest.current.interactive !== false,
      attributionControl: { compact: true }
    });
    map.current = m;
    move(0);
    m.on("load", () => {
      host.current?.querySelector(".maplibregl-compact-show")?.classList.remove("maplibregl-compact-show");
      const d = data();
      for (const id of Object.keys(d)) m.addSource(id, { type: "geojson", data: d[id] });
      for (const { source, spec } of layerSpecs(dark, latest.current.stopZoom ?? 0, latest.current.crowded)) m.addLayer({ ...spec, source });
    });
    m.on("click", (e) => {
      const box: [maplibregl.PointLike, maplibregl.PointLike] = [
        [e.point.x - 14, e.point.y - 14],
        [e.point.x + 14, e.point.y + 14]
      ];
      const hit = m.queryRenderedFeatures(box, { layers: ["stops-small", "stops-big"] })[0];
      if (hit && latest.current.onStop) latest.current.onStop(Number(hit.properties.index));
      else latest.current.onPress?.();
    });
    m.on("contextmenu", (e) => latest.current.onLongPress?.({ lat: e.lngLat.lat, lon: e.lngLat.lng }));
    return () => m.remove();
  }, [dark]);

  React.useEffect(() => {
    const d = data();
    for (const id of Object.keys(d)) (map.current?.getSource(id) as maplibregl.GeoJSONSource | undefined)?.setData(d[id]);
  }, [props.lines, props.stops, props.buses, props.selected, props.pin]);

  React.useEffect(() => move(500), [props.focus.key]);

  return <div ref={host} style={{ position: "absolute", inset: 0 }} />;
}
