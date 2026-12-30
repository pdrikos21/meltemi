import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // The browser talks only to Vite, which forwards API calls to Spring Boot
    proxy: { "/api": "http://localhost:8090" },
  },
  // The library of the map is this large, and it arrives only when somebody opens the map
  build: { chunkSizeWarningLimit: 1100 },
  test: { environment: "jsdom" },
});
