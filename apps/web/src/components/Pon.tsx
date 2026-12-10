"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

export type PonState =
  | "sit"
  | "stand"
  | "happy"
  | "sad"
  | "sleep"
  | "celebrate";

export const PON_STATES: readonly PonState[] = [
  "sit",
  "stand",
  "happy",
  "sad",
  "sleep",
  "celebrate",
] as const;

export interface PonWordOfDay {
  word: string;
  reading: string;
  meaningVi: string;
  level: string;
}

export const PON_WORDS_OF_THE_DAY: readonly PonWordOfDay[] = [
  { word: "習慣", reading: "しゅうかん", meaningVi: "thói quen", level: "N3" },
  { word: "頑張る", reading: "がんばる", meaningVi: "cố gắng hết sức", level: "N4" },
  { word: "一歩", reading: "いっぽ", meaningVi: "một bước tiến", level: "N3" },
  { word: "桜", reading: "さくら", meaningVi: "hoa anh đào", level: "N5" },
  { word: "継続", reading: "けいぞく", meaningVi: "duy trì liên tục", level: "N2" },
  { word: "本質", reading: "ほんしつ", meaningVi: "bản chất cốt lõi", level: "N1" },
];

export interface PonAccessory {
  id: "hachimaki" | "star-pin" | "sakura-clip" | "crown";
  label: string;
  minStreak: number;
}

export const PON_ACCESSORIES: readonly PonAccessory[] = [
  { id: "hachimaki", label: "Băng đô Nỗ lực", minStreak: 3 },
  { id: "star-pin", label: "Huy hiệu Sao 7 ngày", minStreak: 7 },
  { id: "sakura-clip", label: "Kẹp Sakura 14 ngày", minStreak: 14 },
  { id: "crown", label: "Vương miện Bậc thầy 30 ngày", minStreak: 30 },
];

export function resolvePonAccessories(streakDays: number): PonAccessory[] {
  const safeDays = Number.isFinite(streakDays) ? Math.max(0, streakDays) : 0;
  return PON_ACCESSORIES.filter((acc) => safeDays >= acc.minStreak);
}

export function clampTilt(dx: number, dy: number, maxDeg = 10): { rx: number; ry: number } {
  const rx = Math.max(-maxDeg, Math.min(maxDeg, -dy * maxDeg));
  const ry = Math.max(-maxDeg, Math.min(maxDeg, dx * maxDeg));
  return {
    rx: Number(rx.toFixed(2)),
    ry: Number(ry.toFixed(2)),
  };
}

export function pickWordOfTheDay(indexSeed: number): PonWordOfDay {
  const safeIndex = Math.abs(Math.trunc(indexSeed)) % PON_WORDS_OF_THE_DAY.length;
  return PON_WORDS_OF_THE_DAY[safeIndex]!;
}

const DEFAULT_LINES: Record<PonState, { ja: string; vi: string }> = {
  sit: {
    ja: "いっしょに勉強しよう！",
    vi: "Bấm vào Pon để nghe từ vựng hôm nay nhé!",
  },
  stand: {
    ja: "準備できたよ！",
    vi: "Pon sẵn sàng đồng hành cùng bạn!",
  },
  happy: {
    ja: "すごい！正解だよ！",
    vi: "Chuẩn rồi! Giữ vững phong độ nhé!",
  },
  sad: {
    ja: "ドンマイ！もう一回！",
    vi: "Không sao đâu, đọc lại giải thích rồi thử tiếp nhé!",
  },
  sleep: {
    ja: "すやすや…zzz",
    vi: "Pon chợp mắt chút sau 30 giây chờ bạn…",
  },
  celebrate: {
    ja: "やったね！最高！",
    vi: "Chúc mừng cột mốc mới của bạn!",
  },
};

const STATE_ALT_LABEL: Record<PonState, string> = {
  sit: "Linh vật Pon gấu trúc đỏ đang ngồi nghỉ chờ bạn học tiếng Nhật",
  stand: "Linh vật Pon đang đứng vẫy tay sẵn sàng bắt đầu",
  happy: "Linh vật Pon đang vui mừng vì bạn trả lời đúng",
  sad: "Linh vật Pon đang động viên bạn thử lại",
  sleep: "Linh vật Pon đang ngủ gật vì bạn tạm dừng 30 giây",
  celebrate: "Linh vật Pon đang ăn mừng thành tích chuỗi ngày học",
};

interface PonProps {
  state?: PonState;
  streakDays?: number;
  isAuthenticated?: boolean;
  message?: string;
  sizeClassName?: string;
  peek?: "none" | "top-right" | "bottom-right" | "left";
  showSpeechBubble?: boolean;
  onWordSpeak?: (word: PonWordOfDay) => void;
}

function subscribeReducedMotion(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function subscribeVisibility(cb: () => void): () => void {
  if (typeof document === "undefined") return () => {};
  document.addEventListener("visibilitychange", cb);
  return () => document.removeEventListener("visibilitychange", cb);
}

function getVisibilitySnapshot(): boolean {
  if (typeof document === "undefined") return false;
  return document.hidden;
}

export function shouldPonFetchProgress(
  isAuthenticated: boolean,
  streakDays?: number,
): boolean {
  return isAuthenticated && typeof streakDays !== "number";
}

export function Pon({
  state,
  streakDays,
  isAuthenticated = false,
  message,
  sizeClassName = "w-28 sm:w-32",
  peek = "none",
  showSpeechBubble = true,
  onWordSpeak,
}: PonProps) {
  const [hovered, setHovered] = useState(false);
  const [sleeping, setSleeping] = useState(false);
  const [clickedHappy, setClickedHappy] = useState(false);
  const [fetchedStreak, setFetchedStreak] = useState<number>(0);
  const tabHidden = useSyncExternalStore(
    subscribeVisibility,
    getVisibilitySnapshot,
    () => false,
  );
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const [wordIndex, setWordIndex] = useState<number>(() => new Date().getDate());
  const [announcedWord, setAnnouncedWord] = useState<PonWordOfDay | null>(null);
  const clickTimerRef = useRef<number | null>(null);

  // Optional API hook for streak accessories when authenticated and streakDays prop is omitted
  useEffect(() => {
    if (!shouldPonFetchProgress(isAuthenticated, streakDays)) return;
    let active = true;
    fetch("/api/progress")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.summary) return;
        if (typeof data.summary.streakDays === "number") {
          setFetchedStreak(data.summary.streakDays);
        }
      })
      .catch(() => {
        // Silent fallback for anonymous visitors
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, streakDays]);

  // Auto-transition to "sleep" after 30s inactivity when state is idle ("sit" or undefined)
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (state && state !== "sit") {
      return;
    }
    let timer = window.setTimeout(() => setSleeping(true), 30_000);
    const resetInactivity = () => {
      setSleeping(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setSleeping(true), 30_000);
    };
    const events: Array<keyof WindowEventMap> = ["pointerdown", "keydown", "scroll"];
    for (const ev of events) {
      window.addEventListener(ev, resetInactivity, { passive: true });
    }
    return () => {
      window.clearTimeout(timer);
      for (const ev of events) {
        window.removeEventListener(ev, resetInactivity);
      }
    };
  }, [state]);

  useEffect(() => {
    return () => {
      if (clickTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(clickTimerRef.current);
      }
    };
  }, []);

  const effectiveStreak = typeof streakDays === "number" ? streakDays : fetchedStreak;
  const unlockedAccessories = useMemo(
    () => resolvePonAccessories(effectiveStreak),
    [effectiveStreak],
  );

  const displayState: PonState = useMemo(() => {
    if (clickedHappy) return "happy";
    if (state && state !== "sit") return state;
    if (hovered) return "stand";
    if (sleeping) return "sleep";
    return state ?? "sit";
  }, [clickedHappy, hovered, sleeping, state]);

  const handleActivate = useCallback(() => {
    setSleeping(false);
    setClickedHappy(true);
    if (clickTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(clickTimerRef.current);
    }
    if (typeof window !== "undefined") {
      clickTimerRef.current = window.setTimeout(() => setClickedHappy(false), 2200);
    }

    const nextIdx = wordIndex + 1;
    setWordIndex(nextIdx);
    const chosen = pickWordOfTheDay(nextIdx);
    setAnnouncedWord(chosen);
    onWordSpeak?.(chosen);

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(chosen.word);
        utter.lang = "ja-JP";
        utter.rate = 0.92;
        window.speechSynthesis.speak(utter);
      } catch {
        // Speech synthesis unavailable in headless/restricted environment
      }
    }
  }, [onWordSpeak, wordIndex]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (reducedMotion || tabHidden) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const dy = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      setTilt(clampTilt(dx, dy, 10));
    },
    [reducedMotion, tabHidden],
  );

  const handlePointerLeave = useCallback(() => {
    setHovered(false);
    setTilt({ rx: 0, ry: 0 });
  }, []);

  const peekClass =
    peek === "top-right"
      ? "sm:absolute sm:-top-20 sm:-right-4 z-20"
      : peek === "bottom-right"
        ? "sm:absolute sm:-bottom-6 sm:-right-4 z-20"
        : peek === "left"
          ? "sm:-ml-4"
          : "";

  const bubbleCopy = announcedWord
    ? {
        ja: `${announcedWord.word}（${announcedWord.reading}）`,
        vi: `Từ hôm nay (${announcedWord.level}): ${announcedWord.meaningVi}`,
      }
    : message
      ? { ja: DEFAULT_LINES[displayState].ja, vi: message }
      : DEFAULT_LINES[displayState];

  return (
    <div
      className={`inline-flex flex-col items-center gap-1.5 select-none ${peekClass} ${
        tabHidden ? "pon-tab-paused" : ""
      }`}
    >
      {showSpeechBubble && (
        <div
          aria-live="polite"
          className="relative max-w-[230px] rounded-2xl border-2 border-[var(--kotoba-navy)] bg-white px-3 py-2 text-left shadow-[0_4px_0_#16233B]"
        >
          <p className="font-ja text-xs font-bold text-[#C9374E]" lang="ja">
            {bubbleCopy.ja}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold leading-snug text-[var(--kotoba-navy)]">
            {bubbleCopy.vi}
          </p>
          {unlockedAccessories.length > 0 && (
            <p className="mt-1 text-[10px] font-bold text-[#14532D]">
              Chuỗi {effectiveStreak} ngày · {unlockedAccessories[unlockedAccessories.length - 1]?.label}
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        aria-label={`${STATE_ALT_LABEL[displayState]}. Bấm hoặc nhấn Enter để nghe một từ vựng tiếng Nhật hôm nay`}
        data-pon-state={displayState}
        onClick={handleActivate}
        onMouseEnter={() => {
          setHovered(true);
          setSleeping(false);
        }}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={
          reducedMotion
            ? undefined
            : {
                transform: `perspective(420px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                transition: "transform 160ms ease-out",
              }
        }
        className={`group relative ${sizeClassName} aspect-square cursor-pointer rounded-3xl bg-transparent p-1 focus-visible:outline-3 focus-visible:outline-[var(--kotoba-peach)]`}
      >
        <div className={`relative h-full w-full pon-state-${displayState}`}>
          {PON_STATES.map((spriteState) => {
            const isActive = spriteState === displayState;
            return (
              <img
                key={spriteState}
                src={`/pon/${spriteState}.png`}
                alt={isActive ? STATE_ALT_LABEL[displayState] : ""}
                aria-hidden={!isActive}
                width={512}
                height={512}
                className={`pointer-events-none absolute inset-0 h-full w-full object-contain drop-shadow-[0_10px_14px_rgba(22,35,59,0.22)] transition-opacity duration-300 ${
                  isActive ? "opacity-100" : "opacity-0"
                }`}
              />
            );
          })}

          {/* Streak-unlocked accessories rendered declaratively over Pon */}
          {unlockedAccessories.some((a) => a.id === "hachimaki") && (
            <span
              title="Băng đô Nỗ lực (chuỗi 3+ ngày)"
              className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 rounded-full border-2 border-[var(--kotoba-navy)] bg-[var(--kotoba-peach)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--kotoba-navy)] shadow-xs"
            >
              必勝
            </span>
          )}
          {unlockedAccessories.some((a) => a.id === "crown") && (
            <span
              title="Vương miện Bậc thầy (chuỗi 30+ ngày)"
              aria-hidden="true"
              className="pointer-events-none absolute -top-2 right-2 text-lg drop-shadow-xs"
            >
              👑
            </span>
          )}
          {displayState === "sleep" && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 right-1 rounded-full border border-[var(--kotoba-navy)] bg-[var(--kotoba-sky)] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[var(--kotoba-navy)]"
            >
              Zzz
            </span>
          )}
        </div>
      </button>
    </div>
  );
}
