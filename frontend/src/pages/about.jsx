"use client";
import { useEffect } from "react";
import HomePage from "@/pages/home";

export default function AboutPage() {
  useEffect(() => {
    let attempts = 0;
    let timerId = null;
    let userInteracted = false;
    let resizeObserver = null;

    const scrollToAbout = (behavior = "auto") => {
      if (userInteracted) return;
      const target = document.getElementById("about");
      if (target) {
        target.scrollIntoView({ behavior, block: "start" });
        return;
      }
      if (attempts < 15) {
        attempts += 1;
        timerId = window.setTimeout(() => scrollToAbout(behavior), 100);
      }
    };

    const stopFollowing = () => {
      userInteracted = true;
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
    };

    // Re-align #about when async HomePage sections (Categories, Featured Listings) expand height
    // during initial direct-navigation load, while stopping immediately on user scroll/interaction.
    if (typeof ResizeObserver !== "undefined" && document.body) {
      resizeObserver = new ResizeObserver(() => {
        if (!userInteracted) {
          scrollToAbout("auto");
        }
      });
      resizeObserver.observe(document.body);
    }

    const settleTimer = window.setTimeout(() => {
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
    }, 3500);

    window.addEventListener("wheel", stopFollowing, { passive: true, once: true });
    window.addEventListener("touchstart", stopFollowing, { passive: true, once: true });
    window.addEventListener("keydown", stopFollowing, { passive: true, once: true });

    const rafId = window.requestAnimationFrame(() => scrollToAbout("smooth"));
    return () => {
      window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
      window.clearTimeout(settleTimer);
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener("wheel", stopFollowing);
      window.removeEventListener("touchstart", stopFollowing);
      window.removeEventListener("keydown", stopFollowing);
    };
  }, []);

  return <HomePage />;
}