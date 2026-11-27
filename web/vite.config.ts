import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

// GitHub Pages serves the site at /<repo-name>/. CI sets VITE_BASE from the repo name.
const rawBase = process.env.VITE_BASE ?? "/bangalore-events/";
const base = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;

const THEME = "#4338ca";

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "Bangalore Events",
        short_name: "BLR Events",
        description: "Upcoming events in Bangalore, from public sources.",
        lang: "en-IN",
        start_url: base,
        scope: base,
        display: "standalone",
        orientation: "portrait",
        theme_color: THEME,
        background_color: "#ffffff",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // App shell only; event data is handled by the runtime rule below.
        globPatterns: ["**/*.{js,css,html,svg,png,webmanifest}"],
        navigateFallback: "index.html",
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/(events|meta)\.json$/.test(url.pathname),
            handler: "NetworkFirst",
            options: {
              cacheName: "event-data",
              networkTimeoutSeconds: 6,
              expiration: { maxEntries: 4 },
            },
          },
        ],
      },
    }),
  ],
});
