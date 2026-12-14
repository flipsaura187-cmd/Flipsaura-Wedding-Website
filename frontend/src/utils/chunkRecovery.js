import { lazy } from "react";

const RELOAD_STORAGE_KEY = "beplanr_chunk_reload_at";
const RELOAD_COOLDOWN_MS = 15000;

const CHUNK_ERROR_PATTERNS = [
  "failed to fetch dynamically imported module",
  "importing a module script failed",
  "error loading dynamically imported module",
  "unable to preload css",
  "loading chunk",
  "loading css chunk",
  "chunkloaderror",
];

/**
 * Detect Vite / dynamic-import chunk failures caused by stale cached HTML after deployments
 * or transient module fetch interruptions.
 */
export function isChunkLoadError(error) {
  if (!error) return false;
  const name = String(error.name || "").toLowerCase();
  const message = String(error.message || error || "").toLowerCase();
  if (name === "chunkloaderror") return true;
  return CHUNK_ERROR_PATTERNS.some((pattern) => message.includes(pattern));
}

/**
 * Trigger a single hard page reload with a sessionStorage cooldown guard so users
 * seamlessly receive the newest deployment manifest without entering a reload loop.
 */
export function triggerChunkReload() {
  if (typeof window === "undefined") return false;
  try {
    const lastReload = Number(window.sessionStorage.getItem(RELOAD_STORAGE_KEY) || "0");
    const now = Date.now();
    if (!lastReload || now - lastReload > RELOAD_COOLDOWN_MS) {
      window.sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now));
      window.location.reload();
      return true;
    }
  } catch {
    // Ignore sessionStorage restrictions in private/embedded browsers
  }
  return false;
}

/**
 * Wrap React.lazy route loaders with automatic retry and stale-chunk recovery.
 */
export function lazyWithRetry(importer) {
  return lazy(async () => {
    try {
      return await importer();
    } catch (firstErr) {
      // Retry once immediately in case of a transient network hiccup
      try {
        return await importer();
      } catch (secondErr) {
        if (isChunkLoadError(secondErr) && triggerChunkReload()) {
          // Keep Suspense pending while browser reloads fresh index.html
          return new Promise(() => {});
        }
        throw secondErr;
      }
    }
  });
}
