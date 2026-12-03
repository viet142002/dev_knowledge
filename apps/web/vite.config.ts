/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// The Worker maps /about to the static page; the dev server needs the same.
const aboutPage: Plugin = {
  name: "about-page",
  configureServer(server) {
    server.middlewares.use((request, _response, next) => {
      if (request.url === "/about") request.url = "/about/index.html";
      next();
    });
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), aboutPage],
  server: { proxy: { "/api": "http://localhost:8787" } },
  test: { environment: "jsdom", setupFiles: ["./test/setup.ts"], testTimeout: 20_000 },
});
