import type { JlptLevel } from "@/types";

export interface LevelColorTheme {
  level: JlptLevel;
  solidHex: string;
  softBgHex: string;
  borderHex: string;
  inkHex: string;
  title: string;
}

/**
 * Canonical per-level JLPT palette shared across chips, progress bars, cards, and practice UI.
 * All foreground/background combinations satisfy WCAG AA contrast using Navy #16233B ink.
 */
export const LEVEL_COLOR_THEMES: Record<JlptLevel, LevelColorTheme> = {
  N5: {
    level: "N5",
    solidHex: "#5ED4A5",
    softBgHex: "#E7FBF3",
    borderHex: "#249F72",
    inkHex: "#16233B",
    title: "Sơ cấp 1",
  },
  N4: {
    level: "N4",
    solidHex: "#4DA8FF",
    softBgHex: "#E6F3FF",
    borderHex: "#1D78D8",
    inkHex: "#16233B",
    title: "Sơ cấp 2",
  },
  N3: {
    level: "N3",
    solidHex: "#FFC83D",
    softBgHex: "#FFF6D9",
    borderHex: "#D19400",
    inkHex: "#16233B",
    title: "Trung cấp",
  },
  N2: {
    level: "N2",
    solidHex: "#FF9A3C",
    softBgHex: "#FFF0E0",
    borderHex: "#D46908",
    inkHex: "#16233B",
    title: "Trung cao cấp",
  },
  N1: {
    level: "N1",
    solidHex: "#FF6B81",
    softBgHex: "#FFE9ED",
    borderHex: "#C9374E",
    inkHex: "#16233B",
    title: "Cao cấp",
  },
};

export function getLevelTheme(level: JlptLevel): LevelColorTheme {
  return LEVEL_COLOR_THEMES[level];
}
