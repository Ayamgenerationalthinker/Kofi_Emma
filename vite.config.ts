import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "robots.txt", "icons/apple-touch-icon.png"],
      manifest: {
        name: "Abele Drums Coach",
        short_name: "Abele Drums Coach",
        description:
          "Learn drums from beginner to professional: lessons, rudiments and a timing coach for Ghanaian gospel drummers.",
        theme_color: "#F6F7F9",
        background_color: "#F6F7F9",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/icon.svg", sizes: "any", type: "image/svg+xml" },
          { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // There is no backend to talk to — everything the app needs (the
        // curriculum content and the app shell) is bundled at build time,
        // so a plain cache-first precache of the build output is all that
        // is required for full offline use.
        navigateFallback: "/index.html",
        // The drum photos are part of the look, so they are precached for offline use too.
        globPatterns: ["**/*.{js,css,html,svg,png,webp,woff2,mp3}"],
      },
    }),
  ],
  server: {
    port: 5173,
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    globals: true,
    css: true,
  },
});
