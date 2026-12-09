"use client";

import React, { useEffect, useRef } from "react";

interface Petal {
  x: number;
  y: number;
  size: 4 | 6 | 8;
  vy: number;
  vx: number;
  phase: number;
  swaySpeed: number;
  swayAmp: number;
  color: string;
}

interface Seagull {
  ix: number;
  iy: number;
  speed: number;
  flapSpeed: number;
  phase: number;
  span: number;
}

interface Butterfly {
  homeX: number;
  homeY: number;
  radiusX: number;
  radiusY: number;
  speed: number;
  phase: number;
  color: string;
}

interface SleepZ {
  progress: number;
  speed: number;
  offsetX: number;
}

interface BreezeSparkle {
  offsetX: number;
  offsetY: number;
  speed: number;
  phase: number;
}

const BG_NAT_W = 1376;
const BG_NAT_H = 768;

const PETAL_COUNT = 34;
const PETAL_COLORS = ["#ffd1dc", "#ffb7c5", "#ff9eb5", "#ffe4ec"] as const;
const PETAL_SIZES = [4, 6, 8] as const;

function createPetal(width: number, height: number, initial: boolean): Petal {
  const size = PETAL_SIZES[Math.floor(Math.random() * PETAL_SIZES.length)];
  return {
    x: Math.random() * width,
    y: initial ? Math.random() * height : -12 - Math.random() * 40,
    size,
    vy: 24 + Math.random() * 26,
    vx: 10 + Math.random() * 14,
    phase: Math.random() * Math.PI * 2,
    swaySpeed: 1.2 + Math.random() * 1.4,
    swayAmp: 10 + Math.random() * 16,
    color: PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)],
  };
}

function createSeagulls(): Seagull[] {
  return [
    { ix: 0.16, iy: 0.12, speed: 0.018, flapSpeed: 4.5, phase: 0.2, span: 12 },
    { ix: 0.34, iy: 0.21, speed: 0.014, flapSpeed: 4.1, phase: 1.8, span: 10 },
    { ix: 0.56, iy: 0.14, speed: 0.021, flapSpeed: 5.0, phase: 3.1, span: 11 },
    { ix: 0.72, iy: 0.26, speed: 0.016, flapSpeed: 4.4, phase: 4.6, span: 9 },
    { ix: 0.88, iy: 0.10, speed: 0.019, flapSpeed: 4.8, phase: 2.5, span: 10 },
  ];
}

function createButterflies(): Butterfly[] {
  return [
    { homeX: 0.88, homeY: 0.19, radiusX: 0.028, radiusY: 0.024, speed: 2.1, phase: 0.0, color: "#ffe066" },
    { homeX: 0.94, homeY: 0.22, radiusX: 0.022, radiusY: 0.028, speed: 2.6, phase: 1.4, color: "#ffb7c5" },
    { homeX: 0.91, homeY: 0.15, radiusX: 0.025, radiusY: 0.020, speed: 1.9, phase: 2.8, color: "#7dd3fc" },
    { homeX: 0.93, homeY: 0.82, radiusX: 0.024, radiusY: 0.026, speed: 2.3, phase: 0.7, color: "#fde047" },
    { homeX: 0.96, homeY: 0.85, radiusX: 0.018, radiusY: 0.022, speed: 2.8, phase: 3.6, color: "#ff9eb5" },
    { homeX: 0.55, homeY: 0.82, radiusX: 0.016, radiusY: 0.014, speed: 1.8, phase: 4.2, color: "#e0f2fe" },
  ];
}

function createSleepZs(): SleepZ[] {
  return [
    { progress: 0.0, speed: 0.24, offsetX: 0 },
    { progress: 0.34, speed: 0.24, offsetX: 5 },
    { progress: 0.68, speed: 0.24, offsetX: -3 },
  ];
}

function createBreezeSparkles(): BreezeSparkle[] {
  return [
    { offsetX: -12, offsetY: -10, speed: 14, phase: 0.0 },
    { offsetX: -4, offsetY: 4, speed: 18, phase: 1.5 },
    { offsetX: 6, offsetY: -4, speed: 12, phase: 3.0 },
  ];
}

export function PixelSakuraCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let petals: Petal[] = [];
    const seagulls = createSeagulls();
    const butterflies = createButterflies();
    const sleepZs = createSleepZs();
    const sparkles = createBreezeSparkles();

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      if (petals.length === 0) {
        petals = Array.from({ length: PETAL_COUNT }, () =>
          createPetal(width, height, true),
        );
      }
    };

    const stopAnimation = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      ctx.clearRect(0, 0, width, height);
    };

    const startAnimation = () => {
      if (motionQuery.matches) {
        stopAnimation();
        return;
      }
      resize();
      let lastTime = performance.now();
      let elapsed = 0;

      const tick = (now: number) => {
        if (motionQuery.matches) {
          stopAnimation();
          return;
        }
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        elapsed += dt;

        ctx.clearRect(0, 0, width, height);

        // Compute exact projection matching .kl2-bg-media (1376x768 cover at 70% 50%)
        const bgScale = Math.max(width / BG_NAT_W, height / BG_NAT_H);
        const renderedW = BG_NAT_W * bgScale;
        const renderedH = BG_NAT_H * bgScale;
        const offsetX = 0.7 * (width - renderedW);
        const offsetY = 0.5 * (height - renderedH);
        const toScreen = (ix: number, iy: number) => ({
          x: offsetX + ix * renderedW,
          y: offsetY + iy * renderedH,
        });

        // 1. Rooftop red flag flutter (ix: 0.628, iy: 0.258)
        const flagPos = toScreen(0.626, 0.256);
        const flagWave = Math.round(Math.sin(elapsed * 6.5) * 2);
        const flagLen = Math.max(14, Math.round(24 * bgScale));
        const flagH = Math.max(7, Math.round(11 * bgScale));
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(
          Math.round(flagPos.x),
          Math.round(flagPos.y + flagWave * 0.5),
          flagLen,
          flagH,
        );
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(
          Math.round(flagPos.x + flagLen * 0.45),
          Math.round(flagPos.y + flagWave),
          Math.round(flagLen * 0.6),
          Math.max(4, Math.round(flagH * 0.7)),
        );

        // 2. Flapping seagulls across the cyan sky
        for (const bird of seagulls) {
          bird.ix = (bird.ix + bird.speed * dt) % 1.08;
          const bx = bird.ix > 1.04 ? bird.ix - 1.08 : bird.ix;
          const by = bird.iy + Math.sin(elapsed * 1.4 + bird.phase) * 0.012;
          const pos = toScreen(bx, by);
          const wingLift = Math.sin(elapsed * bird.flapSpeed + bird.phase) * 4;
          const sx = Math.round(pos.x);
          const sy = Math.round(pos.y);

          ctx.fillStyle = "#ffffff";
          ctx.fillRect(sx - 2, sy, 4, 2);
          ctx.fillStyle = "#e0f2fe";
          ctx.fillRect(sx - bird.span, Math.round(sy - wingLift), Math.round(bird.span * 0.7), 2);
          ctx.fillRect(sx + 3, Math.round(sy - wingLift), Math.round(bird.span * 0.7), 2);
          ctx.fillStyle = "#0c4a6e";
          ctx.fillRect(sx - 1, sy + 2, 2, 1);
        }

        // 3. Sleeping black cat on AC unit (ix: 0.648, iy: 0.778): rising "Zzz"
        const catPos = toScreen(0.648, 0.772);
        ctx.font = 'bold 11px "DotGothic16", monospace';
        for (const z of sleepZs) {
          z.progress = (z.progress + z.speed * dt) % 1;
          const alpha = Math.sin(z.progress * Math.PI);
          const zx = Math.round(catPos.x + z.offsetX + Math.sin(z.progress * 5) * 4);
          const zy = Math.round(catPos.y - z.progress * 34);
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(0.9, alpha));
          ctx.fillStyle = "#081638";
          ctx.fillText(z.progress > 0.5 ? "Z" : "z", zx + 1, zy + 1);
          ctx.fillStyle = "#fff8f0";
          ctx.fillText(z.progress > 0.5 ? "Z" : "z", zx, zy);
          ctx.restore();
        }

        // 4. Girl on the pier (ix: 0.548, iy: 0.84): sea-breeze sparkles & water ripples under feet
        const girlPos = toScreen(0.548, 0.84);
        for (const sp of sparkles) {
          const cycle = (elapsed * 0.7 + sp.phase) % 2;
          const alpha = Math.sin((cycle / 2) * Math.PI) * 0.75;
          const sx = Math.round(girlPos.x + sp.offsetX + cycle * sp.speed);
          const sy = Math.round(girlPos.y + sp.offsetY + Math.sin(elapsed * 2 + sp.phase) * 3);
          ctx.save();
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(sx, sy, 3, 3);
          ctx.restore();
        }

        const feetWater = toScreen(0.548, 0.968);
        for (let r = 0; r < 2; r += 1) {
          const ripplePhase = (elapsed * 0.9 + r * 0.5) % 1;
          const rw = Math.round((10 + ripplePhase * 22) * bgScale);
          ctx.save();
          ctx.globalAlpha = (1 - ripplePhase) * 0.55;
          ctx.fillStyle = "#e0f2fe";
          ctx.fillRect(Math.round(feetWater.x - rw / 2), Math.round(feetWater.y + r * 4), rw, 2);
          ctx.restore();
        }

        // 5. Harbor water light glints along bottom water surface
        for (let g = 0; g < 6; g += 1) {
          const gix = 0.25 + g * 0.12 + Math.sin(elapsed * 0.6 + g) * 0.015;
          const giy = 0.962 + (g % 3) * 0.012;
          const gp = toScreen(gix, giy);
          const shimmer = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(elapsed * 2.4 + g * 1.7));
          ctx.save();
          ctx.globalAlpha = shimmer;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(Math.round(gp.x), Math.round(gp.y), Math.round(18 + (g % 2) * 10), 2);
          ctx.restore();
        }

        // 6. Fluttering butterflies near rooftop garden & flower shop pots
        for (const bf of butterflies) {
          const t = elapsed * bf.speed + bf.phase;
          const bix = bf.homeX + Math.sin(t) * bf.radiusX;
          const biy = bf.homeY + Math.sin(t * 2) * bf.radiusY;
          const bp = toScreen(bix, biy);
          const wingOpen = Math.sin(elapsed * 14 + bf.phase) > 0;
          const bx = Math.round(bp.x);
          const by = Math.round(bp.y);

          ctx.fillStyle = "#081638";
          ctx.fillRect(bx, by, 2, 3);
          ctx.fillStyle = bf.color;
          if (wingOpen) {
            ctx.fillRect(bx - 3, by - 1, 3, 3);
            ctx.fillRect(bx + 2, by - 1, 3, 3);
          } else {
            ctx.fillRect(bx - 1, by - 2, 3, 2);
          }
        }

        // 7. 34 pixel-style sakura petals falling with sine sway & slight right wind
        for (let i = 0; i < petals.length; i += 1) {
          const p = petals[i];
          p.phase += p.swaySpeed * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          const drawX = Math.round((p.x + Math.sin(p.phase) * p.swayAmp) / 2) * 2;
          const drawY = Math.round(p.y / 2) * 2;

          if (drawY > height + 12 || drawX > width + 24) {
            const respawnFromLeft = Math.random() < 0.35;
            const fresh = createPetal(width, height, false);
            if (respawnFromLeft) {
              fresh.x = -12;
              fresh.y = Math.random() * height * 0.85;
            }
            petals[i] = fresh;
            continue;
          }

          ctx.fillStyle = p.color;
          ctx.fillRect(drawX, drawY, p.size, Math.max(2, p.size - 2));
        }

        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
    };

    const onMotionChange = () => {
      stopAnimation();
      if (!motionQuery.matches) {
        startAnimation();
      }
    };

    window.addEventListener("resize", resize);
    motionQuery.addEventListener("change", onMotionChange);
    startAnimation();

    return () => {
      window.removeEventListener("resize", resize);
      motionQuery.removeEventListener("change", onMotionChange);
      stopAnimation();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="kl2-sakura-canvas" />;
}
