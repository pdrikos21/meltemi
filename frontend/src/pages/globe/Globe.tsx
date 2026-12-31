import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { type RefObject, Suspense, useEffect, useMemo, useRef } from "react";
import {
  BufferGeometry,
  CatmullRomCurve3,
  DoubleSide,
  Float32BufferAttribute,
  type InstancedMesh,
  Matrix4,
  Shape,
  ShapeGeometry,
  TextureLoader,
  TubeGeometry,
  Vector3,
} from "three";
import dayUrl from "../../assets/globe/day.webp";
import nightUrl from "../../assets/globe/night.webp";
import type { Airport } from "../../api";
import { type Reading, worldTime } from "../../world";
import { flyingAt } from "../live/flying";
import type { OnMap } from "../live/useAirborne";
import { distanceKm, onTheWay, type Point, pointOf, routeLine } from "../map/geo";
import { easing } from "../seats/cabin3d/easing";
import { WatchForLoss } from "../seats/cabin3d/WatchForLoss";
import { airMaterial, cityMaterial, groundMaterial, lift, onGlobe } from "./earth";
import { sunOver } from "./sun";

const LENS = 30;
/** How much of the picture the globe fills, so that the air around it has a place too */
const FILLS = 0.84;
/** Beyond this the globe would be upside down */
const HIGHEST = 62;
const EARTH_KM = 6371;
const STEPS = 64;

const angleOf = (from: Airport, to: Airport) => distanceKm(from, to) / EARTH_KM;

/** The points of a route above the ground. */
const flightPath = (from: Airport, to: Airport): Vector3[] => {
  const angle = angleOf(from, to);
  return routeLine(from, to).map((point, step) => onGlobe(point, lift(step / STEPS, angle)));
};

/** Seen from above, with the nose to the right. The same shape as on the map, as straight lines. */
function planeShape(): ShapeGeometry {
  const half = [[15, 0], [12, 2.4], [5, 3], [-2.5, 13], [-7, 13], [-4, 3], [-10, 2.6], [-13, 6.5], [-16, 6.5], [-14.4, 0]] as const;
  const shape = new Shape();
  shape.moveTo(half[0][0], half[0][1]);
  for (const [x, y] of half.slice(1)) shape.lineTo(x, y);
  for (const [x, y] of half.slice(1, -1).toReversed()) shape.lineTo(x, -y);
  return new ShapeGeometry(shape).scale(0.0018, 0.0018, 1);
}

type Moment = { world: Reading | undefined };
const timeOf = ({ world }: Moment) => (world ? worldTime(world) : Date.now());

function Earth({ moment }: { moment: RefObject<Moment> }) {
  const [day, night] = useLoader(TextureLoader, [dayUrl, nightUrl]);
  const [ground, air] = useMemo(() => [groundMaterial(day!, night!), airMaterial()], [day, night]);
  useFrame(() => {
    const sun = onGlobe(sunOver(timeOf(moment.current)));
    ground.uniforms["sun"]!.value.copy(sun);
    air.uniforms["sun"]!.value.copy(sun);
  });
  return (
    <>
      <mesh material={ground}>
        <sphereGeometry args={[1, 96, 64]} />
      </mesh>
      <mesh material={air}>
        <sphereGeometry args={[1.15, 64, 48]} />
      </mesh>
    </>
  );
}

function Cities({ airports, chosen }: { airports: Airport[]; chosen: string }) {
  const pixels = useThree((state) => state.viewport.dpr);
  const material = useMemo(cityMaterial, []);
  const points = useMemo(() => {
    const geometry = new BufferGeometry().setFromPoints(airports.map((airport) => onGlobe(pointOf(airport), 1.006)));
    return geometry.setAttribute("number", new Float32BufferAttribute(airports.map((_, index) => index), 1));
  }, [airports]);
  useFrame(() => {
    material.uniforms["pixels"]!.value = pixels;
    material.uniforms["chosen"]!.value = airports.findIndex(({ code }) => code === chosen);
  });
  return <points geometry={points} material={material} renderOrder={2} />;
}

/** The way to the chosen city. It draws itself from the hub. */
function Way({ from, to }: { from: Airport; to: Airport }) {
  const drawn = useRef(0);
  const way = useMemo(() => new TubeGeometry(new CatmullRomCurve3(flightPath(from, to)), STEPS, 0.004, 6), [from, to]);
  useEffect(() => {
    drawn.current = 0;
    return () => way.dispose();
  }, [way]);
  useFrame(({ invalidate }, delta) => {
    drawn.current += (1 - drawn.current) * easing(delta, 2.4);
    const all = way.index?.count ?? 0;
    // Whole rings, so the end of the line stays clean
    way.setDrawRange(0, drawn.current > 0.99 ? all : Math.ceil(drawn.current * STEPS) * (all / STEPS));
    if (drawn.current < 0.99) invalidate();
  });
  return (
    <mesh geometry={way}>
      <meshBasicMaterial color="#ffc233" />
    </mesh>
  );
}

function Planes({ flights, moment }: { flights: OnMap[]; moment: RefObject<Moment> }) {
  const planes = useRef<InstancedMesh>(null);
  const shape = useMemo(planeShape, []);
  const ways = useMemo(() => {
    const points = flights.flatMap(({ from, to }) => {
      const path = flightPath(from, to);
      return path.slice(1).flatMap((point, step) => [path[step]!, point]);
    });
    return new BufferGeometry().setFromPoints(points);
    // The lines change only with the flights, and not with every answer about them
  }, [flights.map(({ flight }) => flight.code).join()]);
  useEffect(() => () => ways.dispose(), [ways]);

  useFrame(() => {
    const time = timeOf(moment.current);
    const [place, matrix] = [new Vector3(), new Matrix4()];
    flights.forEach(({ from, to, starts }, index) => {
      const { part } = flyingAt(starts, from, to, time);
      const angle = angleOf(from, to);
      const at = (share: number) => onGlobe(onTheWay(from, to, share), lift(share, angle));
      place.copy(at(part));
      const ahead = at(Math.min(1, part + 0.01)).sub(at(Math.max(0, part - 0.01))).normalize();
      const up = place.clone().normalize();
      const side = up.clone().cross(ahead).normalize();
      matrix.makeBasis(ahead, side, up).setPosition(place.addScaledVector(up, 0.004));
      planes.current?.setMatrixAt(index, matrix);
    });
    if (planes.current) planes.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <lineSegments geometry={ways}>
        <lineBasicMaterial color="#9cc8ff" transparent opacity={0.45} depthWrite={false} />
      </lineSegments>
      {/* The number of planes is fixed when it is made, so another number needs another one */}
      <instancedMesh
        key={flights.length}
        ref={planes}
        args={[shape, undefined, flights.length]}
        frustumCulled={false}
        renderOrder={3}
      >
        <meshBasicMaterial color="#ffffff" side={DoubleSide} />
      </instancedMesh>
    </>
  );
}

export type GlobeProps = {
  airports: Airport[];
  hub: Airport;
  city: Airport;
  flights: OnMap[];
  world: Reading | undefined;
  /** called with the city that somebody pressed */
  onChoose: (city: Airport) => void;
  /** called when somebody turns the globe */
  onTurn: () => void;
  /** called when the graphics card gives up */
  onLost: () => void;
};

/** Between the hub and the city, so that both are in sight, but closer to the city. */
function middle(hub: Airport, city: Airport): Point {
  const [longitude, latitude] = onTheWay(hub, city, 0.62);
  return [longitude, latitude * 0.8];
}

type Look = { from: Point; to: Point };
type Picker = (x: number, y: number) => Airport | undefined;

/** Turns the camera around the globe, and knows which city is under a finger. */
function View({ look, airports, picker }: { look: Look; airports: Airport[]; picker: RefObject<Picker | undefined> }) {
  const { camera, size } = useThree();
  useFrame(({ invalidate }, delta) => {
    const { from, to } = look;
    const step = easing(delta, 3.2);
    // The shorter way around
    const across = ((((to[0] - from[0]) % 360) + 540) % 360) - 180;
    from[0] += across * step;
    from[1] += (to[1] - from[1]) * step;
    const half = Math.tan((LENS * Math.PI) / 360);
    const share = (FILLS * Math.min(size.width, size.height)) / size.height;
    camera.position.copy(onGlobe(from, Math.hypot(1, 1 / (half * share))));
    camera.lookAt(0, 0, 0);
    if (Math.abs(across) + Math.abs(to[1] - from[1]) > 0.02) invalidate();
  });
  useEffect(() => {
    picker.current = (x, y) => {
      const near = airports.map((airport) => {
        const place = onGlobe(pointOf(airport));
        // A city on the other side has the earth in front of it
        const inSight = place.dot(camera.position) > 1.02;
        place.project(camera);
        const distance = Math.hypot(((place.x + 1) / 2) * size.width - x, ((1 - place.y) / 2) * size.height - y);
        return { airport, distance: inSight ? distance : Number.POSITIVE_INFINITY };
      });
      const nearest = near.reduce((best, one) => (one.distance < best.distance ? one : best));
      return nearest.distance < 24 ? nearest.airport : undefined;
    };
  }, [airports, camera, picker, size]);
  return null;
}

/** Draws again when something outside of the picture changed, and while time passes. */
function Refresh({ on, world }: { on: unknown; world: Reading | undefined }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => invalidate(), [on, invalidate]);
  const fast = (world?.speed ?? 1) > 1;
  useEffect(() => {
    // In real time nobody can see how the shadow moves
    const timer = setInterval(invalidate, fast ? 50 : 5_000);
    return () => clearInterval(timer);
  }, [fast, invalidate]);
  return null;
}

/**
 * The earth with its real day and night, our cities and the flights that are in the air.
 * It is a decoration for screen readers, because the text beside it says the same.
 */
export function Globe({ airports, hub, city, flights, world, onChoose, onTurn, onLost }: GlobeProps) {
  const moment = useRef<Moment>({ world });
  useEffect(() => {
    moment.current = { world };
  }, [world]);
  const look = useMemo<Look>(() => ({ from: [hub.longitude - 60, 20], to: middle(hub, city) }), [hub]);
  useEffect(() => {
    look.to = middle(hub, city);
  }, [look, hub, city]);
  const picker = useRef<Picker>(undefined);
  const again = useRef<() => void>(undefined);
  const drag = useRef<{ x: number; y: number; to: Point; moved: boolean }>(undefined);

  return (
    <div
      aria-hidden="true"
      // A finger that moves up or down still scrolls the page
      className="size-full cursor-grab touch-pan-y active:cursor-grabbing"
      onPointerDown={(event) => {
        drag.current = { x: event.clientX, y: event.clientY, to: [...look.to], moved: false };
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        if (!start || event.buttons === 0) return;
        const [x, y] = [event.clientX - start.x, event.clientY - start.y];
        if (!start.moved && Math.hypot(x, y) < 6) return;
        if (!start.moved) onTurn();
        start.moved = true;
        const perPixel = 130 / event.currentTarget.clientWidth;
        look.to = [
          start.to[0] - x * perPixel,
          Math.min(HIGHEST, Math.max(-HIGHEST, start.to[1] + y * perPixel)),
        ];
        again.current?.();
      }}
      onPointerUp={(event) => {
        const start = drag.current;
        drag.current = undefined;
        if (!start || start.moved) return;
        const box = event.currentTarget.getBoundingClientRect();
        const pressed = picker.current?.(event.clientX - box.left, event.clientY - box.top);
        if (pressed) onChoose(pressed);
      }}
      onPointerCancel={() => (drag.current = undefined)}
    >
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        flat
        camera={{ fov: LENS, near: 0.1, far: 20 }}
        onCreated={({ invalidate }) => {
          again.current = invalidate;
        }}
      >
        <Suspense fallback={null}>
          <Earth moment={moment} />
          <Cities airports={airports} chosen={city.code} />
          {city !== hub && <Way from={hub} to={city} />}
          {flights.length > 0 && <Planes flights={flights} moment={moment} />}
        </Suspense>
        <View look={look} airports={airports} picker={picker} />
        <Refresh on={city} world={world} />
        <WatchForLoss onLost={onLost} />
      </Canvas>
    </div>
  );
}
