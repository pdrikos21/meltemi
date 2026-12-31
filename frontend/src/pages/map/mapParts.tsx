import "maplibre-gl/dist/maplibre-gl.css";
import { LngLatBounds, Map as MapLibre, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { type ReactNode, type Ref, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Airport } from "../../api";
import worldUrl from "../../assets/map/world.json?url";
import { t } from "../../language";
import type { Side } from "./labels";

setWorkerUrl(workerUrl);

export const WORLD = new LngLatBounds([-125, -45], [155, 66]);
/** Half of the width of a dot */
const DOT = 8;

function createMap(container: HTMLElement): MapLibre {
  const map = new MapLibre({
    container,
    bounds: WORLD,
    maxZoom: 8.5,
    dragRotate: false,
    pitchWithRotate: false,
    // The list beside the map does the same for the keyboard
    keyboard: false,
    // On a phone one finger scrolls the page and two fingers move the map
    cooperativeGestures: window.matchMedia("(pointer: coarse)").matches,
    locale: {
      "CooperativeGesturesHandler.MobileHelpText": t("Use two fingers to move the map"),
      "NavigationControl.ZoomIn": t("Zoom in"),
      "NavigationControl.ZoomOut": t("Zoom out"),
    },
    attributionControl: { compact: false, customAttribution: "Map data: Natural Earth" },
    style: {
      version: 8,
      sources: {
        world: { type: "geojson", data: new URL(worldUrl, window.location.href).href },
        routes: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
      },
      layers: [
        { id: "sea", type: "background", paint: { "background-color": "#c3dffb" } },
        {
          id: "shallow",
          type: "line",
          source: "world",
          paint: { "line-color": "#dceefe", "line-width": ["interpolate", ["linear"], ["zoom"], 3, 3, 8, 16], "line-blur": 3 },
        },
        {
          id: "land",
          type: "fill",
          source: "world",
          paint: { "fill-color": ["case", ["get", "greece"], "#ffffff", "#edf3fa"] },
        },
        { id: "coast", type: "line", source: "world", paint: { "line-color": "#9fc0e4", "line-width": 0.8 } },
        {
          id: "routes",
          type: "line",
          source: "routes",
          filter: ["!", ["get", "chosen"]],
          layout: { "line-cap": "round" },
          paint: { "line-color": "#0a50f0", "line-opacity": 0.35, "line-width": 1.5, "line-dasharray": [1, 3] },
        },
        {
          id: "chosen",
          type: "line",
          source: "routes",
          filter: ["get", "chosen"],
          layout: { "line-cap": "round" },
          paint: { "line-color": "#0a50f0", "line-width": 3 },
        },
      ],
    },
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new NavigationControl({ showCompass: false }), "top-right");
  // Screen readers do not hear of the map, so the Tab key must not stop somewhere inside of it either
  for (const part of container.querySelectorAll<HTMLElement>("canvas, button, summary, a")) part.tabIndex = -1;
  return map;
}

/** A map that lives as long as its component. It is there after its first drawing, and never without WebGL. */
export function useMap() {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibre>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let created: MapLibre;
    try {
      created = createMap(container.current!);
    } catch {
      // The device has no WebGL
      setFailed(true);
      return;
    }
    created.once("load", () => setMap(created));
    return () => {
      setMap(undefined);
      created.remove();
    };
  }, []);
  return { container, map, failed };
}

type PinProps = { map: MapLibre; airport: Airport; side?: Side; front?: boolean; children: ReactNode };

/** Puts normal React content on a place of the map. */
export function Pin({ map, airport, side = "right", front = false, children }: PinProps) {
  const [element] = useState(() => document.createElement("div"));
  const { longitude, latitude } = airport;
  useEffect(() => {
    const left = side === "left";
    const marker = new Marker({ element, anchor: left ? "right" : "left", offset: [left ? DOT : -DOT, 0] })
      .setLngLat([longitude, latitude])
      .addTo(map);
    return () => {
      marker.remove();
    };
  }, [map, element, side, longitude, latitude]);
  useEffect(() => {
    element.style.zIndex = front ? "2" : "1";
  }, [element, front]);
  return createPortal(children, element);
}

/** An aircraft from above. Its nose points to the east, so an angle of the map turns it the right way. */
export function PlaneShape({ className, ref }: { className: string; ref?: Ref<SVGSVGElement> }) {
  return (
    <svg ref={ref} viewBox="-20 -18 40 36" className={className}>
      <path
        d="M15 0c0-2-3-3-6-3H4L-3-13h-4l3 10h-6l-3-4h-3l2 7-2 7h3l3-4h6l-3 10h4L4 3h5c3 0 6-1 6-3z"
        fill="currentColor"
        stroke="#fff"
        strokeWidth="2.5"
        paintOrder="stroke"
      />
    </svg>
  );
}
