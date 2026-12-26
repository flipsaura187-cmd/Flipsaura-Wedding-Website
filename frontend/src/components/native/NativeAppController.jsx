import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  configureNativeStatusBar,
  isNativeAndroid,
  isNativePlatform,
  openExternalUrl,
} from "@/utils/nativeBridge";

/**
 * Isolated native Android runtime controller.
 * Completely inert on standard web browsers (`isNativePlatform() === false`).
 * Handles:
 *  - Android status bar styling & non-overlay safe layout
 *  - Hardware Back Button (closes open dialogs -> navigates back -> home exit confirmation)
 *  - Safe external link opening via @capacitor/browser
 */
export default function NativeAppController() {
  const location = useLocation();
  const navigate = useNavigate();
  const [showExitPrompt, setShowExitPrompt] = useState(false);

  // 1. Configure Android system status bar once on mount
  useEffect(() => {
    if (!isNativeAndroid()) return;
    configureNativeStatusBar();
    document.documentElement.classList.add("beplanr-native-android");
    return () => {
      document.documentElement.classList.remove("beplanr-native-android");
    };
  }, []);

  // 2. Hardware Back Button handler
  useEffect(() => {
    if (!isNativeAndroid()) return undefined;
    let listenerHandle = null;
    let cancelled = false;

    (async () => {
      try {
        const { App } = await import("@capacitor/app");
        if (cancelled) return;
        listenerHandle = await App.addListener("backButton", ({ canGoBack }) => {
          // If our exit confirmation is already open, dismiss it
          if (showExitPrompt) {
            setShowExitPrompt(false);
            return;
          }

          // Close any open modal/dialog first via Escape event
          const openDialog = document.querySelector('[role="dialog"][aria-modal="true"]');
          if (openDialog) {
            window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
            return;
          }

          // Navigate back inside React Router if not on home
          if (location.pathname !== "/" && (canGoBack || window.history.length > 1)) {
            navigate(-1);
            return;
          }

          if (location.pathname !== "/") {
            navigate("/", { replace: true });
            return;
          }

          // On home screen: prompt before exiting
          setShowExitPrompt(true);
        });
      } catch (err) {
        if (import.meta.env.DEV) {
          console.warn("[BEPLANR Native] backButton listener failed:", err?.message || err);
        }
      }
    })();

    return () => {
      cancelled = true;
      listenerHandle?.remove?.();
    };
  }, [location.pathname, navigate, showExitPrompt]);

  // 3. Android App Links deep-link handler (e.g. https://www.beplanr.com/i/:slug)
  useEffect(() => {
    if (!isNativePlatform()) return undefined;
    let urlHandle = null;
    let cancelled = false;

    (async () => {
      try {
        const { App } = await import("@capacitor/app");
        if (cancelled) return;

        const routeFromDeepLink = (rawUrl) => {
          if (!rawUrl) return;
          try {
            const parsed = new URL(rawUrl);
            const host = parsed.hostname.toLowerCase();
            if (host === "www.beplanr.com" || host === "beplanr.com") {
              const target = `${parsed.pathname || "/"}${parsed.search || ""}${parsed.hash || ""}`;
              navigate(target);
            }
          } catch {
            // Ignore malformed deep links
          }
        };

        // Handle cold-start deep link (app launched directly from a shared link)
        const launch = await App.getLaunchUrl().catch(() => null);
        if (!cancelled && launch?.url) {
          routeFromDeepLink(launch.url);
        }

        urlHandle = await App.addListener("appUrlOpen", ({ url }) => {
          routeFromDeepLink(url);
        });
      } catch (err) {
        if (import.meta.env.DEV) {
          console.warn("[BEPLANR Native] appUrlOpen listener failed:", err?.message || err);
        }
      }
    })();

    return () => {
      cancelled = true;
      urlHandle?.remove?.();
    };
  }, [navigate]);

  // 4. Intercept external target="_blank" links on native Android
  useEffect(() => {
    if (!isNativePlatform()) return undefined;

    const handleLinkClick = (event) => {
      const anchor = event.target?.closest?.("a[href]");
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";
      if (!/^https?:\/\//i.test(href)) return;

      try {
        const url = new URL(href);
        const host = url.hostname.toLowerCase();
        // Let WhatsApp / tel / mailto / internal beplanr links pass normally unless target="_blank"
        if (host === "wa.me" || host.endsWith("whatsapp.com")) return;
        if (anchor.getAttribute("target") === "_blank") {
          event.preventDefault();
          openExternalUrl(href);
        }
      } catch {
        // Ignore malformed hrefs
      }
    };

    document.addEventListener("click", handleLinkClick, true);
    return () => document.removeEventListener("click", handleLinkClick, true);
  }, []);

  if (!showExitPrompt) return null;

  const handleConfirmExit = async () => {
    setShowExitPrompt(false);
    try {
      const { App } = await import("@capacitor/app");
      await App.exitApp();
    } catch {
      // No-op outside native runtime
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Exit BEPLANR"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 px-5 backdrop-blur-xs"
    >
      <div className="w-full max-w-xs rounded-2xl bg-white p-5 shadow-2xl border border-amber-900/10 text-center">
        <h3 className="font-editorial text-xl font-semibold text-espresso">
          Exit BEPLANR?
        </h3>
        <p className="mt-2 text-xs text-muted leading-relaxed">
          Are you sure you want to close the app? Any unsaved edits in your current session are saved locally.
        </p>
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setShowExitPrompt(false)}
            className="flex-1 rounded-xl border border-amber-900/20 px-4 py-2.5 text-xs font-semibold text-espresso hover:bg-ivory/60"
          >
            Stay
          </button>
          <button
            type="button"
            onClick={handleConfirmExit}
            className="flex-1 rounded-xl bg-wine px-4 py-2.5 text-xs font-semibold text-ivory hover:opacity-95"
          >
            Exit App
          </button>
        </div>
      </div>
    </div>
  );
}
