"use client";
import { useEffect } from "react";
import HomePage from "@/pages/home";

export default function AboutPage() {
  useEffect(() => {
    let attempts = 0;
    let timerId = null;

    const scrollToAbout = () => {
      const target = document.getElementById("about");
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (attempts < 10) {
        attempts += 1;
        timerId = window.setTimeout(scrollToAbout, 100);
      }
    };

    const rafId = window.requestAnimationFrame(scrollToAbout);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, []);

  return <HomePage />;
}