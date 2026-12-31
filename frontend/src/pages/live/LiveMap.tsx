import { type GeoJSONSource, LngLatBounds, type Map as MapLibre, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Airport, FlightCourse } from "../../api";
import { t } from "../../language";
import { calm } from "../../motion";
import { type Reading, worldTime } from "../../world";
import { onRoute, routeLine } from "../map/geo";
import { Pin, PlaneShape, useMap, WORLD } from "../map/mapParts";
import { flyingAt } from "./flying";

/** A flight whose two airports are known */
export type OnMap = FlightCourse & { from: Airport; to: Airport };

type PlaneProps = { map: MapLibre; one: OnMap; world: Reading; chosen: boolean; onChoose: () => void };

/** One aircraft. It moves by itself between two answers of the API, because it knows its times. */
function Plane({ map, one, world, chosen, onChoose }: PlaneProps) {
  const [element] = useState(() => document.createElement("div"));
  const shape = useRef<SVGSVGElement>(null);
  const { from, to, starts } = one;
  // The latest answer, without a new marker for each of them
  const latest = useRef({ starts, world });
  useEffect(() => {
    latest.current = { starts, world };
  }, [starts, world]);

  useEffect(() => {
    const place = () => {
      const now = latest.current;
      const { part } = flyingAt(now.starts, from, to, worldTime(now.world));
      const { point, angle } = onRoute(from, to, part);
      if (shape.current) shape.current.style.rotate = `${angle}deg`;
      return point;
    };
    const marker = new Marker({ element }).setLngLat(place()).addTo(map);
    // In real time nobody can see a movement between two seconds
    const smooth = () => !calm() && latest.current.world.speed > 1;
    let frame = 0;
    let last = 0;
    const move = (now: number) => {
      if (smooth() || now - last >= 1_000) {
        marker.setLngLat(place());
        last = now;
      }
      frame = requestAnimationFrame(move);
    };
    frame = requestAnimationFrame(move);
    return () => {
      cancelAnimationFrame(frame);
      marker.remove();
    };
  }, [map, element, from, to]);
  useEffect(() => {
    element.style.zIndex = chosen ? "4" : "3";
  }, [element, chosen]);

  return createPortal(
    <button
      type="button"
      tabIndex={-1}
      onClick={onChoose}
      className="group relative flex cursor-pointer items-center justify-center p-1.5"
    >
      <PlaneShape
        ref={shape}
        className={`drop-shadow-md transition-[width] ${chosen ? "w-11 text-aegean" : "w-7 text-deep group-hover:text-aegean"}`}
      />
      <span
        className={`absolute top-full rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap shadow-md ${chosen ? "bg-aegean text-white" : "hidden bg-white group-hover:block"}`}
      >
        {from.city} - {to.city}
      </span>
    </button>,
    element,
  );
}

type Props = {
  flights: OnMap[];
  world: Reading;
  chosen: OnMap | undefined;
  onChoose: (code: string) => void;
};

/** Decoration for screen readers, because the list beside it has the same flights as real buttons. */
export function LiveMap({ flights, world, chosen, onChoose }: Props) {
  const { container, map, failed } = useMap();
  const airports = new Map(flights.flatMap(({ from, to }) => [from, to]).map((airport) => [airport.code, airport]));
  const code = chosen?.flight.code;
  // The lines change only with the flights, and not with every answer about them
  const routes = flights.map(({ flight }) => flight.code).join();

  useEffect(() => {
    map?.getSource<GeoJSONSource>("routes")?.setData({
      type: "FeatureCollection",
      features: flights.map(({ flight, from, to }) => ({
        type: "Feature",
        properties: { chosen: flight.code === code },
        geometry: { type: "LineString", coordinates: routeLine(from, to) },
      })),
    });
  }, [map, routes, code]);

  // Shows the whole route of the chosen flight, or else the world
  const { from, to } = chosen ?? {};
  useEffect(() => {
    if (!map) return;
    const bounds = new LngLatBounds();
    if (from && to) for (const point of routeLine(from, to)) bounds.extend(point);
    const small = map.getContainer().clientWidth < 600;
    map.fitBounds(bounds.isEmpty() ? WORLD : bounds, {
      padding: from ? (small ? 45 : 90) : 20,
      maxZoom: 6.8,
      duration: calm() ? 0 : 1_400,
    });
  }, [map, from, to]);

  if (failed) {
    return (
      <p className="flex size-full items-center justify-center p-8 text-center">
        {t("This device cannot draw the map. The list has the same flights.")}
      </p>
    );
  }
  return (
    <>
      <div ref={container} aria-hidden="true" className="size-full" />
      {map &&
        [...airports.values()].map((airport) => {
          const named = airport === from || airport === to;
          return (
            <Pin key={airport.code} map={map} airport={airport} front={named}>
              <span title={airport.city} className="flex items-center gap-1.5">
                <span className="mx-1 block size-2 rounded-full border border-white bg-aegean" />
                {named && (
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap shadow-md">
                    {airport.city}
                  </span>
                )}
              </span>
            </Pin>
          );
        })}
      {map &&
        flights.map((one) => (
          <Plane
            key={one.flight.code}
            map={map}
            one={one}
            world={world}
            chosen={one.flight.code === code}
            onChoose={() => onChoose(one.flight.code)}
          />
        ))}
    </>
  );
}
