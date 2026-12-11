import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In dev, the SPA runs on 5173 and proxies /api to the Express server on 5000.
// In the container, Express serves the built bundle, so everything is one origin.
export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:5000",
    },
  },
  build: {
    outDir: "dist",
  },
});
