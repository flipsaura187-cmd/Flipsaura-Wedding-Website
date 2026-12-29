import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

const SOCIAL_CRAWLER_UA_REGEX =
  /WhatsApp|facebookexternalhit|Facebot|Twitterbot|LinkedInBot|Slackbot|TelegramBot|Discordbot/i;

function invitationOgCrawlerMiddleware() {
  return {
    name: "invitation-og-crawler-proxy",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const ua = String(req.headers["user-agent"] || "");
        const url = String(req.url || "");
        if (SOCIAL_CRAWLER_UA_REGEX.test(ua) && url.startsWith("/i/")) {
          const slug = url.slice(3).split("?")[0].replace(/\/+$/, "");
          if (slug) {
            req.url = `/api/invitations/og/${encodeURIComponent(decodeURIComponent(slug))}`;
          }
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), invitationOgCrawlerMiddleware()],
  resolve: {
    alias: {
      "@": path.resolve(process.cwd(), "src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("firebase") || id.includes("@firebase")) return "firebase";
            if (id.includes("@capacitor")) return "capacitor";
            if (id.includes("i18next") || id.includes("react-i18next")) return "i18n";
            if (id.includes("@reduxjs/toolkit") || id.includes("react-redux")) return "redux";
            if (id.includes("lucide-react")) return "icons";
            if (id.includes("axios")) return "axios";
            if (id.includes("react-router") || id.includes("react-dom") || /node_modules[\\/]react[\\/]/.test(id)) {
              return "react";
            }
          }
          if (id.includes("/src/i18n/locales/en/") || id.includes("\\src\\i18n\\locales\\en\\")) {
            return "locales-en";
          }
          if (id.includes("/src/i18n/locales/hi/") || id.includes("\\src\\i18n\\locales\\hi\\")) {
            return "locales-hi";
          }
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
    headers: {
      "Cache-Control": "no-store",
    },
    proxy: {
      "/api": {
        target: "http://127.0.0.1:5000",
        changeOrigin: true,
      },
    },
  },
});