import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // The browser talks only to Vite, which forwards API calls to Spring Boot
    // ws: true forwards the WebSocket too. The API sees the address of the page and accepts only sockets of its own site
    proxy: { "/api": { target: "http://localhost:8090", ws: true } },
  },
  // The library of the map is this large, and it arrives only when somebody opens the map
  build: { chunkSizeWarningLimit: 1100 },
  test: { environment: "jsdom" },
});
