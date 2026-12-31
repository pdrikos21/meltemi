import "maplibre-gl/dist/maplibre-gl.css";
import { type GeoJSONSource, LngLatBounds, Map as MapLibre, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Airport, Area, Destination } from "../../api";
import worldUrl from "../../assets/map/world.json?url";
import { formatShortPrice } from "../../format";
import { t } from "../../language";
import { onRoute, pointOf, routeLine } from "./geo";
import { placeNames, type Side } from "./labels";

setWorkerUrl(workerUrl);

const WORLD = new LngLatBounds([-125, -45], [155, 66]);
/** Farther away than this, sixty dots need less room */
const FAR = 3.5;
const FLIGHT_MS = 4_500;
const DOT = 8;

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
  map.getCanvas().tabIndex = -1;
  return map;
}

type PinProps = { map: MapLibre; airport: Airport; side?: Side; front?: boolean; children: ReactNode };

/** Puts normal React content on a place of the map. */
function Pin({ map, airport, side = "right", front = false, children }: PinProps) {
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

/** Flies along the chosen route again and again. */
function FlyingPlane({ map, from, to }: { map: MapLibre; from: Airport; to: Airport }) {
  const [element] = useState(() => document.createElement("div"));
  useEffect(() => {
    element.style.zIndex = "3";
    element.style.pointerEvents = "none";
    const start = onRoute(from, to, 0.5);
    const marker = new Marker({ element, rotationAlignment: "map" })
      .setLngLat(start.point)
      .setRotation(start.angle)
      .addTo(map);
    let frame = 0;
    if (!calm()) {
      const takeOff = performance.now();
      const fly = (now: number) => {
        // Slow at both ends, like a take-off and a landing
        const part = (Math.max(0, now - takeOff) % FLIGHT_MS) / FLIGHT_MS;
        const { point, angle } = onRoute(from, to, (1 - Math.cos(part * Math.PI)) / 2);
        marker.setLngLat(point).setRotation(angle);
        frame = requestAnimationFrame(fly);
      };
      frame = requestAnimationFrame(fly);
    }
    return () => {
      cancelAnimationFrame(frame);
      marker.remove();
    };
  }, [map, element, from, to]);
  return createPortal(
    <svg viewBox="-20 -18 40 36" className="w-10 drop-shadow-md">
      <path
        d="M15 0c0-2-3-3-6-3H4L-3-13h-4l3 10h-6l-3-4h-3l2 7-2 7h3l3-4h6l-3 10h4L4 3h5c3 0 6-1 6-3z"
        fill="#0a50f0"
        stroke="#fff"
        strokeWidth="2.5"
        paintOrder="stroke"
      />
    </svg>,
    element,
  );
}

type Props = {
  airports: Airport[];
  origin: Airport;
  destinations: Destination[];
  chosen: Airport | undefined;
  /** the part of the world to show, or nothing for all of it */
  area: Area | undefined;
  onChoose: (airport: string) => void;
};

/** Decoration for screen readers, because the list beside it has the same cities as real buttons. */
export function WorldMap({ airports, origin, destinations, chosen, area, onChoose }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibre>();
  const [far, setFar] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sides, setSides] = useState<Map<string, Side>>(new Map());

  useEffect(() => {
    let created: MapLibre;
    try {
      created = createMap(container.current!);
    } catch {
      // The device has no WebGL
      setFailed(true);
      return;
    }
    created.on("zoom", () => setFar(created.getZoom() < FAR));
    created.once("load", () => setMap(created));
    return () => {
      setMap(undefined);
      created.remove();
    };
  }, []);

  useEffect(() => {
    const lines = destinations.flatMap(({ airport: code }) => {
      const airport = airports.find((one) => one.code === code);
      return airport && (!area || airport.area === area)
        ? {
            type: "Feature" as const,
            properties: { chosen: code === chosen?.code },
            geometry: { type: "LineString" as const, coordinates: routeLine(origin, airport) },
          }
        : [];
    });
    map?.getSource<GeoJSONSource>("routes")?.setData({ type: "FeatureCollection", features: lines });
  }, [map, airports, origin, destinations, chosen, area]);

  // Shows the whole chosen route, or else everything that the list has
  useEffect(() => {
    if (!map) return;
    const bounds = new LngLatBounds(pointOf(origin), pointOf(origin));
    if (chosen) for (const point of routeLine(origin, chosen)) bounds.extend(point);
    else {
      for (const airport of airports) {
        const reachable = destinations.some((one) => one.airport === airport.code);
        if (reachable && (!area || airport.area === area)) bounds.extend(pointOf(airport));
      }
    }
    const nowhere = !chosen && destinations.length === 0;
    const small = map.getContainer().clientWidth < 600;
    map.fitBounds(nowhere ? WORLD : bounds, {
      padding: small ? { top: 50, bottom: 40, left: 40, right: 60 } : { top: 70, bottom: 70, left: 90, right: 110 },
      maxZoom: 6.8,
      duration: 1_400,
    });
  }, [map, airports, origin, destinations, chosen, area]);

  // The names depend on how far the dots are from each other, so every new zoom decides again
  useEffect(() => {
    if (!map) return;
    const important = ({ code }: Airport) => {
      if (code === chosen?.code) return 0;
      if (code === origin.code) return 1;
      const position = destinations.findIndex((one) => one.airport === code);
      return position === -1 ? Number.POSITIVE_INFINITY : position + 2;
    };
    const update = () =>
      setSides(
        placeNames(
          airports
            .filter((airport) => Number.isFinite(important(airport)))
            .toSorted((a, b) => important(a) - important(b))
            .map((airport) => {
              const { x, y } = map.project(pointOf(airport));
              // Room for the price, where it is shown
              const price = airport.code === chosen?.code || map.getZoom() >= FAR ? " 000 \u20ac" : "";
              return { code: airport.code, name: airport.city + price, x, y };
            }),
          map.getContainer().clientWidth,
        ),
      );
    update();
    map.on("moveend", update);
    return () => {
      map.off("moveend", update);
    };
  }, [map, airports, origin, destinations, chosen]);

  if (failed) {
    return (
      <p className="flex size-full items-center justify-center p-8 text-center">
        {t("This device cannot draw the map. The list has the same cities.")}
      </p>
    );
  }
  return (
    <>
      <div ref={container} aria-hidden="true" className="size-full" />
      {map &&
        airports.map((airport) => {
          const { code, city } = airport;
          const destination = destinations.find((one) => one.airport === code);
          const main = code === origin.code || code === chosen?.code;
          const side = sides.get(code);
          if (code !== origin.code && !destination) {
            return (
              <Pin key={code} map={map} airport={airport}>
                <span
                  title={t("No flights to {{city}}", { city })}
                  className={`block rounded-full border-white bg-field/60 ${far ? "size-2 border" : "size-4 border-4"}`}
                />
              </Pin>
            );
          }
          return (
            <Pin key={code} map={map} airport={airport} side={side} front={main}>
              <button
                type="button"
                tabIndex={-1}
                disabled={!destination}
                onClick={() => onChoose(code)}
                // The space around the dot belongs to it, because a finger is wider than a dot
                className={`group relative flex cursor-pointer items-center gap-1.5 before:absolute hover:z-10 disabled:cursor-default ${far ? "before:-inset-1.5" : "before:-inset-3"} ${side === "left" ? "flex-row-reverse" : "flex-row"}`}
              >
                <span
                  className={`relative rounded-full border-white shadow-md ${far && !main ? "size-3 border-2" : "size-4 border-3"} ${destination ? "bg-aegean" : "bg-deep"}`}
                />
                <span
                  className={`relative rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap shadow-md transition-colors ${
                    code === chosen?.code
                      ? "bg-aegean text-white"
                      : destination
                        ? "bg-white text-deep group-hover:bg-aegean group-hover:text-white"
                        : "bg-deep text-white"
                  } ${side ? "" : "absolute left-full ml-1 hidden group-hover:block"}`}
                >
                  {city}
                  {destination && (main || !far) && ` ${formatShortPrice(destination.lowestPriceCents)}`}
                </span>
              </button>
            </Pin>
          );
        })}
      {map && chosen && <FlyingPlane key={`${origin.code}${chosen.code}`} map={map} from={origin} to={chosen} />}
    </>
  );
}
