import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { copyFileSync, readFileSync } from "node:fs";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/** What a server does for the real Meltemi, and GitHub Pages cannot do for the demo. */
function withoutServer(outDir: string): Plugin {
  return {
    name: "meltemi-demo-pages",
    // The same rules as Nginx sends, inside of the page. A page cannot say who may put it into a frame
    transformIndexHtml() {
      const headers = readFileSync("security-headers.conf", "utf8");
      const policy = /Content-Security-Policy "([^"]+)"/.exec(headers)?.[1]?.replace(/; frame-ancestors [^;]+/, "");
      if (!policy) throw new Error("security-headers.conf has no Content-Security-Policy");
      return [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: policy }, injectTo: "head-prepend" }];
    },
    // GitHub Pages opens this file for every address without a file of its own, and the web app finds the right screen
    writeBundle() {
      copyFileSync(`${outDir}/index.html`, `${outDir}/404.html`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const demo = mode === "demo";
  const outDir = demo ? "dist-demo" : "dist";
  return {
    // The address of the demo is https://pdrikos21.github.io/meltemi/
    base: demo ? "/meltemi/" : "/",
    plugins: [react(), tailwindcss(), ...(demo ? [withoutServer(outDir)] : [])],
    server: {
      port: 5173,
      strictPort: true,
      // The browser talks only to Vite, which forwards API calls to Spring Boot
      // ws: true forwards the WebSocket too. The API sees the address of the page and accepts only sockets of its own site
      proxy: { "/api": { target: "http://127.0.0.1:8090", ws: true } },
    },
    preview: { port: 4173, strictPort: true },
    // The libraries of the map and of the 3D cabin are this large, and each arrives only when somebody opens it
    build: { outDir, chunkSizeWarningLimit: 1100 },
    test: { environment: "jsdom" },
  };
});
