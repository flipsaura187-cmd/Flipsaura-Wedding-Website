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
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          redux: ["@reduxjs/toolkit", "react-redux"],
          icons: ["lucide-react"],
          axios: ["axios"],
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