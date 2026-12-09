"use client";

import type { CSSProperties } from "react";

/**
 * Falling sakura petals — a fixed, purely decorative layer rendered once on
 * the homepage (inside `.sakura-theme`). Animation lives in sakura.css; this
 * component only emits the per-petal custom properties.
 *
 * Petal parameters come from a seeded LCG computed at module scope: the
 * sequence is identical on server and client, so SSR markup matches the
 * first client render (no hydration mismatch), while still looking random.
 */

const PETAL_COUNT = 12;
const PETAL_COLORS = ["#f9a8c9", "#fbb6ce", "#ffc7dd"] as const;

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Petal = {
  style: CSSProperties & Record<`--${string}`, string | number>;
};

function buildPetals(): Petal[] {
  const random = mulberry32(0x5a6b7a); // fixed seed → deterministic render
  return Array.from({ length: PETAL_COUNT }, (_, idx) => {
    const size = 8 + random() * 8; // 8–16px delicate petals
    // Confine petals to outer empty margins (left 1–9%, right 90–97%)
    const onLeftEdge = idx % 2 === 0;
    const xPercent = onLeftEdge ? 1 + random() * 8 : 90 + random() * 7;
    return {
      style: {
        "--petal-x": `${xPercent.toFixed(2)}%`,
        "--petal-size": `${size.toFixed(2)}px`,
        "--petal-duration": `${(10 + random() * 8).toFixed(2)}s`, // 10–18s gentle fall
        "--petal-delay": `${(-random() * 18).toFixed(2)}s`, // negative → mid-flight at load
        "--petal-drift": `${(random() * 72 - 36).toFixed(0)}px`, // subtle ±36px sway in empty area
        "--petal-opacity": (0.4 + random() * 0.18).toFixed(2), // 0.40–0.58 lower opacity
        "--petal-color": PETAL_COLORS[Math.floor(random() * PETAL_COLORS.length)],
      },
    };
  });
}

const PETALS = buildPetals();

export function SakuraPetals() {
  return (
    <div className="sakura-petals" aria-hidden="true">
      {PETALS.map((petal, index) => (
        <span key={index} className="sakura-petal" style={petal.style} />
      ))}
    </div>
  );
}
