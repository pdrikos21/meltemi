import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { BackSide, ShaderMaterial, Vector2 } from "three";
import { calm } from "../../../motion";
import type { Daylight } from "./daylight";
import { winglet, wing, wingLines } from "./shapes";

const VERTEX = `
varying vec3 place;
void main() {
  place = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY = `
varying vec3 place;
uniform vec3 top, horizon, sun, direction;
uniform float night;
float chance(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
void main() {
  vec3 look = normalize(place);
  vec3 colour = mix(horizon, top, pow(max(look.y, 0.0), 0.5));
  float near = max(dot(look, direction), 0.0);
  colour += sun * (pow(near, 14.0) * 0.28 + pow(near, 180.0) * 0.5) * (1.0 - night * 0.75);
  colour = mix(colour, mix(sun, vec3(1.0), 0.65), smoothstep(0.9990, 0.9994, near));
  // One star in some of the small cells of the sky
  vec3 cell = floor(look * 110.0);
  float star = step(0.985, chance(cell)) * smoothstep(0.32, 0.0, length(fract(look * 110.0) - 0.5));
  colour += star * night * smoothstep(0.02, 0.25, look.y);
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}`;

const CLOUDS = `
varying vec3 place;
uniform vec3 bright, shade, below, horizon, direction;
uniform vec2 drift;
float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float soft(vec2 p) {
  vec2 cell = floor(p), part = fract(p);
  part = part * part * (3.0 - 2.0 * part);
  return mix(mix(chance(cell), chance(cell + vec2(1, 0)), part.x),
             mix(chance(cell + vec2(0, 1)), chance(cell + vec2(1, 1)), part.x), part.y);
}
float puffs(vec2 p) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < 5; i++) { sum += size * soft(p); p = p * 2.03 + 17.0; size *= 0.5; }
  return sum;
}
void main() {
  // The plane of the clouds lies flat, so its own y is the direction of the flight
  vec2 p = place.xy * 0.035 + drift;
  float here = puffs(p);
  // Less cloud towards the sun means that light falls on this side
  float lit = clamp(0.55 + (here - puffs(p + vec2(direction.x, -direction.z) * 0.35)) * 3.2, 0.0, 1.0);
  vec3 colour = mix(below, mix(shade, bright, lit), smoothstep(0.34, 0.56, here));
  colour = mix(colour, horizon, smoothstep(60.0, 460.0, length(place.xy)));
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}`;

type Props = {
  light: Daylight;
  /** from the middle of the cabin to its wall */
  halfWidth: number;
  /** where the front edge of the wing meets the plane */
  wingStart: number;
  /** true on the left side of the plane, where the light at the end of the wing is red */
  left: boolean;
  /** how far along the cabin the passenger sits, because the sky is the same from everywhere */
  z: number;
};

/** What is outside: the sky, a sea of clouds and the wing. */
export function Outside({ light, halfWidth, wingStart, left, z }: Props) {
  const shapes = useMemo(() => ({ wing: wing(), winglet: winglet(), lines: wingLines() }), []);
  const [sky, clouds] = useMemo(() => {
    const uniforms = Object.fromEntries(Object.entries(light).map(([name, value]) => [name, { value }]));
    return [
      new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: SKY, uniforms, side: BackSide, depthWrite: false }),
      new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: CLOUDS,
        uniforms: { ...uniforms, drift: { value: new Vector2() } },
        depthWrite: false,
      }),
    ];
  }, [light]);

  useFrame((_, delta) => {
    // The clouds pass from the front to the back
    if (!calm()) clouds.uniforms.drift!.value.y += Math.min(delta, 0.05) * 0.05;
  });

  const sunlight = light.night > 0 ? 0.35 : 2.6;
  return (
    <group>
      <group position={[0, 0, z]}>
        <mesh material={sky} renderOrder={-2} frustumCulled={false}>
          <sphereGeometry args={[600, 32, 20]} />
        </mesh>
        <mesh material={clouds} renderOrder={-1} position={[0, -22, 0]} rotation={[-Math.PI / 2, 0, 0]} frustumCulled={false}>
          <circleGeometry args={[590, 48]} />
        </mesh>
      </group>
      <hemisphereLight args={[light.horizon, light.shade, light.night > 0.5 ? 0.9 : 1.6]} />
      <directionalLight color={light.sun} intensity={sunlight} position={light.direction.clone().multiplyScalar(50)} />
      <group position={[halfWidth + 0.2, -0.45, wingStart]}>
        <mesh geometry={shapes.wing}>
          <meshStandardMaterial color="#e3e9f1" roughness={0.45} metalness={0.1} />
        </mesh>
        <lineSegments geometry={shapes.lines}>
          <lineBasicMaterial color="#8d9bb0" />
        </lineSegments>
        <mesh geometry={shapes.winglet}>
          <meshStandardMaterial color="#0a50f0" roughness={0.5} />
        </mesh>
        {/* The engine */}
        <mesh position={[4.6, -0.55, 1.1]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.72, 1.7, 8, 24]} />
          <meshStandardMaterial color="#cfd8e4" roughness={0.4} metalness={0.2} />
        </mesh>
        {/* Green on the right and red on the left, on every aircraft of the world */}
        <mesh position={[15.02, 1.02, 7.5]}>
          <sphereGeometry args={[0.07, 12, 8]} />
          <meshBasicMaterial color={left ? "#ff3b30" : "#2dff6e"} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
