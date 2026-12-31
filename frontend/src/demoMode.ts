import { lazy } from "react";

/** True only for the demo on GitHub Pages, which npm run demo builds. There the API is a part of the page, see demo/. */
export const DEMO = import.meta.env.MODE === "demo";

const nothing = () => null;

// The build knows the mode, so the usual Meltemi contains nothing of the demo
export const DemoStrip =
  import.meta.env.MODE === "demo"
    ? lazy(async () => ({ default: (await import("./demo/DemoStrip")).DemoStrip }))
    : nothing;
export const DemoEntrance =
  import.meta.env.MODE === "demo"
    ? lazy(async () => ({ default: (await import("./demo/DemoEntrance")).DemoEntrance }))
    : nothing;
export const AboutDemo =
  import.meta.env.MODE === "demo"
    ? lazy(async () => ({ default: (await import("./demo/AboutDemo")).AboutDemo }))
    : nothing;
