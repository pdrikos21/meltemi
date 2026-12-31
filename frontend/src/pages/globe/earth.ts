import { AdditiveBlending, BackSide, ShaderMaterial, SRGBColorSpace, type Texture, Vector3 } from "three";
import type { Point } from "../map/geo";

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** A place on the globe, whose radius is 1. It fits the way in which a sphere of three.js wears a flat map. */
export function onGlobe([longitude, latitude]: Point, radius = 1, to = new Vector3()): Vector3 {
  const [fromPole, around] = [radians(90 - latitude), radians(longitude + 180)];
  return to.set(
    -radius * Math.sin(fromPole) * Math.cos(around),
    radius * Math.cos(fromPole),
    radius * Math.sin(fromPole) * Math.sin(around),
  );
}

/** How high above the ground a line passes, so that it does not run through the earth. */
export const lift = (part: number, angle: number) => 1.004 + 0.16 * Math.min(1, angle) * Math.sin(Math.PI * part);

const AROUND = /* glsl */ `
  varying vec3 place;
  varying vec3 eye;
  varying vec2 onMap;
  void main() {
    place = position;
    onMap = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    eye = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/** The day where the sun shines and the lights of the cities where it does not. */
export function groundMaterial(day: Texture, night: Texture): ShaderMaterial {
  for (const picture of [day, night]) {
    picture.colorSpace = SRGBColorSpace;
    // Without this, the ground gets blurry towards the edge of the globe
    picture.anisotropy = 8;
    picture.needsUpdate = true;
  }
  return new ShaderMaterial({
    uniforms: { day: { value: day }, night: { value: night }, sun: { value: new Vector3(1, 0, 0) } },
    vertexShader: AROUND,
    fragmentShader: /* glsl */ `
      uniform sampler2D day;
      uniform sampler2D night;
      uniform vec3 sun;
      varying vec3 place;
      varying vec3 eye;
      varying vec2 onMap;
      void main() {
        vec3 up = normalize(place);
        float height = dot(up, sun);
        // The light fades through the dusk, which is about 18 degrees wide
        float light = smoothstep(-0.12, 0.2, height);
        vec3 ground = texture2D(day, onMap).rgb;
        // The sea is the part of the picture where blue is much stronger than red
        float sea = smoothstep(0.0, 0.05, ground.b - ground.r * 1.2);
        vec3 bright = pow(ground, vec3(0.82)) * mix(vec3(1.65), vec3(1.2, 1.5, 2.1), sea) * (0.3 + 0.95 * max(height, 0.0));
        float mirror = pow(max(dot(reflect(-sun, up), normalize(eye)), 0.0), 26.0);
        bright += sea * mirror * vec3(1.0, 0.92, 0.78) * 0.38;
        vec3 dark = texture2D(night, onMap).rgb;
        // The lamps are the warm points of the picture. Everything else is moonlight
        float lamp = smoothstep(0.01, 0.13, dark.r - dark.b * 0.6);
        // A smaller copy of the picture is blurry, and that gives the large cities their glow
        vec3 blurry = texture2D(night, onMap, 2.5).rgb;
        float glow = max(blurry.r - blurry.b * 0.5, 0.0) * 7.0;
        vec3 lamps = dark * vec3(0.35, 0.5, 0.95) + lamp * vec3(1.6, 1.0, 0.42) + glow * vec3(1.0, 0.55, 0.18);
        vec3 colour = mix(lamps, bright, light);
        // The last light of the day is warm
        colour *= mix(vec3(1.0), vec3(1.25, 0.92, 0.72), smoothstep(0.2, 0.02, height) * light);
        // The air is thicker at the edge
        float edge = pow(1.0 - max(dot(up, normalize(eye)), 0.0), 2.6);
        colour = mix(colour, mix(vec3(0.005, 0.03, 0.12), vec3(0.24, 0.52, 1.0), light), edge * 0.75);
        gl_FragColor = vec4(colour, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** The thin blue light around the earth, brighter on the side of the day. */
export const airMaterial = () =>
  new ShaderMaterial({
    side: BackSide,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { sun: { value: new Vector3(1, 0, 0) } },
    vertexShader: AROUND,
    fragmentShader: /* glsl */ `
      uniform vec3 sun;
      varying vec3 place;
      varying vec3 eye;
      void main() {
        vec3 up = normalize(place);
        float edge = clamp(-dot(up, normalize(eye)), 0.0, 1.0);
        float light = smoothstep(-0.45, 0.5, dot(up, sun));
        float strength = pow(edge / 0.52, 3.2) * (0.14 + 0.86 * light);
        gl_FragColor = vec4(vec3(0.25, 0.55, 1.0) * strength, strength);
        #include <colorspace_fragment>
      }
    `,
  });

/** Round points of the same size on every screen. The chosen one is larger, and the earth hides those behind it. */
export const cityMaterial = () =>
  new ShaderMaterial({
    transparent: true,
    // The earth would cut a point near its edge into halves
    depthTest: false,
    uniforms: { chosen: { value: -1 }, pixels: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float number;
      uniform float chosen;
      uniform float pixels;
      varying float isChosen;
      void main() {
        isChosen = 1.0 - step(0.5, abs(number - chosen));
        gl_PointSize = mix(7.0, 17.0, isChosen) * pixels;
        // The ones behind the earth go to a place outside of the picture
        bool inSight = dot(position, cameraPosition) > 1.01;
        gl_Position = inSight ? projectionMatrix * modelViewMatrix * vec4(position, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float isChosen;
      void main() {
        float far = length(gl_PointCoord - 0.5) * 2.0;
        float shape = 1.0 - smoothstep(0.8, 1.0, far);
        vec3 inside = mix(vec3(1.0), vec3(1.0, 0.75, 0.2), isChosen);
        float border = smoothstep(0.5, 0.62, far);
        gl_FragColor = vec4(mix(inside, mix(vec3(0.03, 0.2, 0.75), vec3(1.0), isChosen), border), shape);
        #include <colorspace_fragment>
      }
    `,
  });
