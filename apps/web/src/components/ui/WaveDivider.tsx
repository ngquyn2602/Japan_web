interface WaveDividerProps {
  topColor: string;
  bottomColor: string;
  variant?: "gentle" | "playful" | "step";
  flip?: boolean;
}

export function WaveDivider({
  topColor,
  bottomColor,
  variant = "gentle",
  flip = false,
}: WaveDividerProps) {
  const path =
    variant === "playful"
      ? "M0,48 C220,104 420,-8 720,44 C1020,96 1240,8 1440,52 L1440,96 L0,96 Z"
      : variant === "step"
        ? "M0,64 C280,16 540,92 840,40 C1120,-6 1280,74 1440,36 L1440,96 L0,96 Z"
        : "M0,36 C320,88 620,0 960,52 C1180,84 1330,42 1440,26 L1440,96 L0,96 Z";

  return (
    <div
      aria-hidden="true"
      className="relative -my-px w-full overflow-hidden leading-none select-none"
      style={{ backgroundColor: topColor }}
    >
      <svg
        viewBox="0 0 1440 96"
        preserveAspectRatio="none"
        className={`block h-10 w-full sm:h-14 ${flip ? "-scale-x-100" : ""}`}
      >
        <path d={path} fill={bottomColor} />
      </svg>
    </div>
  );
}

interface KanjiWatermarkProps {
  glyph: string;
  className?: string;
}

export function KanjiWatermark({ glyph, className = "" }: KanjiWatermarkProps) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none select-none font-ja font-bold leading-none ${className}`}
    >
      {glyph}
    </span>
  );
}

export function FujiSticker({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 96 64"
      className={className}
      fill="none"
    >
      <circle cx="72" cy="18" r="11" fill="#FFC83D" />
      <path
        d="M8 58 L36 16 L60 16 L88 58 Z"
        fill="#4DA8FF"
        stroke="#16233B"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M36 16 L60 16 L66 28 L55 24 L48 31 L40 24 L30 28 Z"
        fill="#FFFFFF"
        stroke="#16233B"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ToriiSticker({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 80 72"
      className={className}
      fill="none"
    >
      <path
        d="M6 16 C28 22 52 22 74 16 L71 24 C50 28 30 28 9 24 Z"
        fill="#FF6B81"
        stroke="#16233B"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <rect
        x="14"
        y="30"
        width="52"
        height="7"
        rx="3"
        fill="#FF8FA3"
        stroke="#16233B"
        strokeWidth="2.5"
      />
      <rect
        x="21"
        y="24"
        width="8"
        height="42"
        rx="2"
        fill="#FF6B81"
        stroke="#16233B"
        strokeWidth="2.5"
      />
      <rect
        x="51"
        y="24"
        width="8"
        height="42"
        rx="2"
        fill="#FF6B81"
        stroke="#16233B"
        strokeWidth="2.5"
      />
      <rect
        x="36"
        y="22"
        width="8"
        height="10"
        rx="1.5"
        fill="#FFC83D"
        stroke="#16233B"
        strokeWidth="2"
      />
    </svg>
  );
}
