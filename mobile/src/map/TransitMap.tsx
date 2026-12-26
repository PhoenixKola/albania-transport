import { Camera, GeoJSONSource, Layer, Map, UserLocation } from "@maplibre/maplibre-react-native";
import type { CameraRef } from "@maplibre/maplibre-react-native";
import React from "react";
import { StyleSheet } from "react-native";
import { useTheme } from "../theme";
import { baseStyle, busesData, layerSpecs, linesData, pinData, stopsData } from "./layers";
import type { TransitMapProps } from "./types";

const EDGE = 36;

export function TransitMap({
  lines, stops, buses, selected, pin, me, focus, inset, stopZoom = 0, crowded, interactive = true, onStop, onPress, onLongPress
}: TransitMapProps) {
  const { dark } = useTheme();
  const camera = React.useRef<CameraRef>(null);
  const padding = { top: (inset?.top ?? 0) + EDGE, bottom: (inset?.bottom ?? 0) + EDGE, left: EDGE, right: EDGE };
  const first = React.useRef(focus.key);

  React.useEffect(() => {
    if (first.current === focus.key) return;
    first.current = focus.key;
    if (focus.bounds) camera.current?.fitBounds(focus.bounds, { padding, duration: 600 });
    else if (focus.center) {
      camera.current?.easeTo({ center: [focus.center.lon, focus.center.lat], zoom: focus.zoom ?? 15, padding, duration: 600 });
    }
  }, [focus.key]);

  const data: Record<string, GeoJSON.FeatureCollection> = {
    lines: React.useMemo(() => linesData(lines), [lines]),
    stops: React.useMemo(() => stopsData(stops, selected), [stops, selected]),
    buses: React.useMemo(() => busesData(buses), [buses]),
    pin: React.useMemo(() => pinData(pin), [pin])
  };
  const specs = React.useMemo(() => layerSpecs(dark, stopZoom, crowded), [dark, stopZoom, crowded]);

  return (
    <Map
      key={dark ? "dark" : "light"}
      style={StyleSheet.absoluteFill}
      mapStyle={baseStyle(dark)}
      androidView="texture"
      logo={false}
      compass={false}
      attribution
      attributionPosition={{ bottom: (inset?.bottom ?? 0) + 6, left: 6 }}
      dragPan={interactive}
      touchZoom={interactive}
      doubleTapZoom={interactive}
      touchRotate={false}
      touchPitch={false}
      onPress={onPress && (() => onPress())}
      onLongPress={onLongPress && ((e) => onLongPress({ lon: e.nativeEvent.lngLat[0], lat: e.nativeEvent.lngLat[1] }))}
    >
      <Camera
        ref={camera}
        minZoom={9}
        maxZoom={18}
        initialViewState={
          focus.bounds
            ? { bounds: focus.bounds, padding }
            : { center: [focus.center!.lon, focus.center!.lat], zoom: focus.zoom ?? 15, padding }
        }
      />
      {(["lines", "stops-low", "buses", "stops-top", "pin"] as const).map((slot) => {
        const source = slot.startsWith("stops") ? "stops" : slot;
        const own = specs.filter(
          (x) => x.source === source && (source !== "stops" || (x.spec.id === "stops-selected") === (slot === "stops-top"))
        );
        return (
          <GeoJSONSource
            key={slot}
            id={slot}
            data={data[source]}
            hitbox={{ top: 16, right: 16, bottom: 16, left: 16 }}
            onPress={
              slot === "stops-low" && onStop
                ? (e) => {
                    const hit = e.nativeEvent.features[0]?.properties?.index;
                    if (typeof hit !== "number") return;
                    e.stopPropagation();
                    onStop(hit);
                  }
                : undefined
            }
          >
            {own.map(({ spec }) => (
              <Layer key={spec.id} {...spec} />
            ))}
          </GeoJSONSource>
        );
      })}
      {me ? <UserLocation /> : null}
    </Map>
  );
}
