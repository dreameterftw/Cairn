import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

const api = process.env.VITE_PROXY_API ?? "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["cairn.svg"],
      manifest: {
        name: "Cairn field record",
        short_name: "Cairn",
        description: "Mark the path. Prove every step.",
        start_url: "/app",
        display: "standalone",
        orientation: "portrait",
        background_color: "#0e0b09",
        theme_color: "#0e0b09",
        icons: [
          { src: "/cairn.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "/cairn-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,woff2}"],
        // The worker app must open offline. Public artwork, other alphabets and the pack editor need not.
        globIgnores: ["**/*{cyrillic,greek,vietnamese,latin-ext}*", "**/{Editor,Design,Landing}-*"],
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  server: {
    proxy: { "/api": { target: api, rewrite: (path) => path.replace(/^\/api/, "") } },
  },
  preview: {
    proxy: { "/api": { target: api, rewrite: (path) => path.replace(/^\/api/, "") } },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
