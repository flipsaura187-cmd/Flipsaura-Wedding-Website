import React, { useEffect, useRef } from "react";

const STAR_COLORS = ["#FAF1E4", "#F2D296", "#DEC089", "#E8A7BA"];

function createParticles(width, height, densityScale = 1) {
  const starCount = Math.max(26, Math.min(72, Math.round((width * height) / 14500 * densityScale)));
  const orbCount = Math.max(6, Math.min(14, Math.round((width * height) / 72000 * densityScale)));

  const stars = Array.from({ length: starCount }, (_, i) => ({
    x: Math.random() * width,
    y: Math.random() * height,
    radius: 0.65 + Math.random() * 1.65,
    baseAlpha: 0.25 + Math.random() * 0.6,
    twinkleSpeed: 0.0014 + Math.random() * 0.0022,
    phase: Math.random() * Math.PI * 2,
    driftX: (Math.random() - 0.5) * 0.12,
    driftY: -0.05 - Math.random() * 0.14,
    depth: 0.35 + Math.random() * 0.85,
    color: STAR_COLORS[i % STAR_COLORS.length],
  }));

  const bokeh = Array.from({ length: orbCount }, (_, i) => ({
    x: Math.random() * width,
    y: Math.random() * height,
    radius: 26 + Math.random() * 48,
    alpha: 0.04 + Math.random() * 0.06,
    vx: (Math.random() - 0.5) * 0.16,
    vy: -0.06 - Math.random() * 0.12,
    depth: 0.4 + Math.random() * 0.9,
    color: i % 3 === 0 ? "222, 192, 137" : i % 3 === 1 ? "198, 92, 134" : "248, 224, 178",
  }));

  return { stars, bokeh };
}

function createBurstParticles(cx, cy) {
  return Array.from({ length: 28 }, (_, i) => {
    const angle = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.28;
    const speed = 1.2 + Math.random() * 2.8;
    return {
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.7,
      size: 1.4 + Math.random() * 2.4,
      life: 1,
      decay: 0.015 + Math.random() * 0.012,
      color: i % 2 === 0 ? "#F5D99F" : "#DEC089",
    };
  });
}

/**
 * Lightweight 2D Canvas starfield, drifting gold-dust bokeh orbs, and seal-unlock ember burst.
 * Pauses when hidden or reduced-motion is active.
 */
export default function AmbientStarfieldCanvas({
  tilt = { x: 0, y: 0 },
  burstTrigger = 0,
  paused = false,
  reducedMotion = false,
  className = "",
}) {
  const canvasRef = useRef(null);
  const tiltRef = useRef(tilt);
  const burstRef = useRef([]);
  const prevBurstTriggerRef = useRef(burstTrigger);

  useEffect(() => {
    tiltRef.current = tilt;
  }, [tilt]);

  useEffect(() => {
    if (burstTrigger > prevBurstTriggerRef.current && !reducedMotion) {
      const canvas = canvasRef.current;
      const w = canvas ? canvas.clientWidth || 390 : 390;
      const h = canvas ? canvas.clientHeight || 560 : 560;
      burstRef.current.push(...createBurstParticles(w * 0.5, h * 0.54));
    }
    prevBurstTriggerRef.current = burstTrigger;
  }, [burstTrigger, reducedMotion]);

  useEffect(() => {
    if (reducedMotion || paused) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles = { stars: [], bokeh: [] };
    let rafId = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(240, rect.width || 390);
      height = Math.max(300, rect.height || 540);
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = createParticles(width, height, width < 500 ? 0.85 : 1);
    };

    resize();

    let observer = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(resize);
      observer.observe(canvas);
    }

    const renderFrame = (time) => {
      if (document.hidden) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      ctx.clearRect(0, 0, width, height);
      const px = Number(tiltRef.current?.x || 0) * 14;
      const py = Number(tiltRef.current?.y || 0) * 10;

      // Soft depth bokeh orbs
      for (const orb of particles.bokeh) {
        orb.x = (orb.x + orb.vx + width) % width;
        orb.y = (orb.y + orb.vy + height) % height;
        const ox = orb.x + px * orb.depth;
        const oy = orb.y + py * orb.depth;
        const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, orb.radius);
        grad.addColorStop(0, `rgba(${orb.color}, ${orb.alpha})`);
        grad.addColorStop(1, `rgba(${orb.color}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ox, oy, orb.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp twinkling gold stars
      for (const star of particles.stars) {
        star.x = (star.x + star.driftX + width) % width;
        star.y = (star.y + star.driftY + height) % height;
        const twinkle = 0.45 + 0.55 * Math.sin(time * star.twinkleSpeed + star.phase);
        const alpha = star.baseAlpha * twinkle;
        const sx = star.x + px * star.depth;
        const sy = star.y + py * star.depth;

        ctx.globalAlpha = alpha;
        ctx.fillStyle = star.color;
        ctx.beginPath();
        ctx.arc(sx, sy, star.radius, 0, Math.PI * 2);
        ctx.fill();

        // Occasional subtle 4-point gleam on brighter stars
        if (star.radius > 1.55 && twinkle > 0.78) {
          ctx.strokeStyle = star.color;
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(sx - star.radius * 2.2, sy);
          ctx.lineTo(sx + star.radius * 2.2, sy);
          ctx.moveTo(sx, sy - star.radius * 2.2);
          ctx.lineTo(sx, sy + star.radius * 2.2);
          ctx.stroke();
        }
      }

      // Celebratory wax-seal burst particles
      if (burstRef.current.length > 0) {
        const alive = [];
        for (const spark of burstRef.current) {
          spark.x += spark.vx;
          spark.y += spark.vy;
          spark.vy += 0.03;
          spark.vx *= 0.985;
          spark.life -= spark.decay;
          if (spark.life > 0) {
            ctx.globalAlpha = Math.max(0, spark.life);
            ctx.fillStyle = spark.color;
            ctx.beginPath();
            ctx.arc(spark.x, spark.y, spark.size, 0, Math.PI * 2);
            ctx.fill();
            alive.push(spark);
          }
        }
        burstRef.current = alive;
      }

      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [paused, reducedMotion]);

  if (reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
