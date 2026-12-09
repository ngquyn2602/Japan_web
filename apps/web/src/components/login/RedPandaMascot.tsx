import React from "react";

interface RedPandaMascotProps {
  className?: string;
  mood?: "idle" | "happy";
  variant?: "3d" | "pixel";
}

export function RedPandaMascot({
  className,
  mood = "idle",
  variant = "3d",
}: RedPandaMascotProps) {
  if (variant === "3d") {
    return (
      <img
        src="/images/kotoba-mascot-3d.png"
        width={784}
        height={824}
        alt=""
        aria-hidden="true"
        decoding="async"
        className={`${className ?? ""} kotoba-mascot-3d-img block h-auto object-contain select-none ${
          mood === "happy" ? "kotoba-mascot-happy" : ""
        }`.trim()}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 16 13"
      width="88"
      height="72"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      className={`${className ?? ""} kl2-panda-svg ${
        mood === "happy" ? "is-happy" : ""
      }`.trim()}
    >
      <g className="kl2-panda-body">
        {/* Left ear */}
        <g className="kl2-panda-ear-left">
          <rect x="1" y="0" width="2" height="1" fill="#fff8f0" />
          <rect x="1" y="1" width="1" height="2" fill="#fff8f0" />
          <rect x="2" y="1" width="2" height="2" fill="#3a1d17" />
        </g>

        {/* Right ear */}
        <g className="kl2-panda-ear-right">
          <rect x="13" y="0" width="2" height="1" fill="#fff8f0" />
          <rect x="14" y="1" width="1" height="2" fill="#fff8f0" />
          <rect x="12" y="1" width="2" height="2" fill="#3a1d17" />
        </g>

        {/* Head & fur base */}
        <rect x="4" y="2" width="8" height="1" fill="#d95830" />
        <rect x="2" y="3" width="12" height="1" fill="#d95830" />
        <rect x="4" y="3" width="8" height="1" fill="#ec7446" />
        <rect x="2" y="4" width="12" height="2" fill="#d95830" />
        <rect x="3" y="6" width="10" height="4" fill="#d95830" />
        <rect x="2" y="10" width="12" height="1" fill="#d95830" />

        {/* Cream eyebrow dots */}
        <rect x="4" y="4" width="2" height="1" fill="#fff8f0" />
        <rect x="10" y="4" width="2" height="1" fill="#fff8f0" />

        {/* Eyes */}
        <rect x="4" y="5" width="1" height="1" fill="#fff8f0" />
        <rect x="5" y="5" width="1" height="2" fill="#2b1814" />
        <rect x="11" y="5" width="1" height="1" fill="#fff8f0" />
        <rect x="10" y="5" width="1" height="2" fill="#2b1814" />

        {/* Animated blink eyelids */}
        <g className="kl2-panda-blink">
          <rect x="4" y="5" width="2" height="2" fill="#d95830" />
          <rect x="10" y="5" width="2" height="2" fill="#d95830" />
          <rect x="4" y="6" width="2" height="1" fill="#2b1814" />
          <rect x="10" y="6" width="2" height="1" fill="#2b1814" />
        </g>

        {/* White cheeks & muzzle */}
        <rect x="1" y="6" width="2" height="2" fill="#fff8f0" />
        <rect x="13" y="6" width="2" height="2" fill="#fff8f0" />
        <rect x="6" y="6" width="4" height="1" fill="#fff8f0" />
        <rect x="5" y="7" width="6" height="1" fill="#fff8f0" />
        <rect x="4" y="8" width="8" height="1" fill="#fff8f0" />
        <rect x="6" y="9" width="4" height="1" fill="#fff8f0" />

        {/* Dark cheek tear markings */}
        <rect x="4" y="6" width="1" height="1" fill="#5c2b1e" />
        <rect x="11" y="6" width="1" height="1" fill="#5c2b1e" />
        <rect x="3" y="7" width="2" height="1" fill="#5c2b1e" />
        <rect x="11" y="7" width="2" height="1" fill="#5c2b1e" />
        <rect x="2" y="8" width="2" height="1" fill="#5c2b1e" />
        <rect x="12" y="8" width="2" height="1" fill="#5c2b1e" />

        {/* Happy blush */}
        {mood === "happy" && (
          <>
            <rect x="2" y="7" width="1" height="1" fill="#ff8fa3" />
            <rect x="13" y="7" width="1" height="1" fill="#ff8fa3" />
          </>
        )}

        {/* Nose & smile */}
        <rect x="7" y="7" width="2" height="1" fill="#2b1814" />
        <rect x="7" y="8" width="2" height="1" fill="#e0475b" />

        {/* Shoulders & peeking paws */}
        <rect x="4" y="10" width="2" height="1" fill="#3a1d17" />
        <rect x="10" y="10" width="2" height="1" fill="#3a1d17" />
        <rect x="4" y="11" width="8" height="1" fill="#d95830" />
        <rect x="2" y="11" width="2" height="2" fill="#2b1814" />
        <rect x="12" y="11" width="2" height="2" fill="#2b1814" />
        <rect x="4" y="12" width="1" height="1" fill="#fff8f0" />
        <rect x="11" y="12" width="1" height="1" fill="#fff8f0" />
      </g>
    </svg>
  );
}
