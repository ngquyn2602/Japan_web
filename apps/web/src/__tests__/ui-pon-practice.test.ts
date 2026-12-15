import { describe, expect, it } from "vitest";
import {
  clampTilt,
  mapPonStateToSprite,
  pickWordOfTheDay,
  PON_STATES,
  resolvePonAccessories,
  shouldPonFetchProgress,
} from "@/components/Pon";
import {
  buildGuidedPracticeSession,
  computeWeakAreasSummary,
} from "@/components/practice/session-builder";
import { LEVEL_COLOR_THEMES } from "@/lib/theme/levels";

describe("Design tokens & JLPT level color themes", () => {
  it("maps N5-N1 consistently to mint, blue, sun, orange, and peach", () => {
    expect(LEVEL_COLOR_THEMES.N5.solidHex).toBe("#5ED4A5");
    expect(LEVEL_COLOR_THEMES.N4.solidHex).toBe("#4DA8FF");
    expect(LEVEL_COLOR_THEMES.N3.solidHex).toBe("#FFC83D");
    expect(LEVEL_COLOR_THEMES.N2.solidHex).toBe("#FF9A3C");
    expect(LEVEL_COLOR_THEMES.N1.solidHex).toBe("#FF6B81");
  });
});

describe("Pon mascot states, tilt clamping, and streak accessories", () => {
  it("defines all 6 required mascot states and maps F2 mood aliases cleanly", () => {
    expect(PON_STATES).toEqual(["sit", "stand", "happy", "sad", "sleep", "celebrate"]);
    expect(mapPonStateToSprite("idle")).toBe("sit");
    expect(mapPonStateToSprite("cheer")).toBe("celebrate");
    expect(mapPonStateToSprite("sleepy")).toBe("sleep");
    expect(mapPonStateToSprite("miss")).toBe("sad");
  });

  it("clamps cursor tilt inside max degree bounds", () => {
    expect(clampTilt(5, -5, 10)).toEqual({ rx: 10, ry: 10 });
    expect(clampTilt(-3, 2, 10)).toEqual({ rx: -10, ry: -10 });
    expect(clampTilt(0.5, -0.2, 10)).toEqual({ rx: 2, ry: 5 });
  });

  it("unlocks streak accessories monotonically from streak length", () => {
    expect(resolvePonAccessories(0)).toHaveLength(0);
    expect(resolvePonAccessories(3).map((a) => a.id)).toEqual(["hachimaki"]);
    expect(resolvePonAccessories(7).map((a) => a.id)).toEqual([
      "hachimaki",
      "star-pin",
    ]);
    expect(resolvePonAccessories(30).map((a) => a.id)).toEqual([
      "hachimaki",
      "star-pin",
      "sakura-clip",
      "crown",
    ]);
  });

  it("cycles words of the day cleanly", () => {
    const first = pickWordOfTheDay(0);
    const second = pickWordOfTheDay(1);
    expect(first.word.length).toBeGreaterThan(0);
    expect(second.reading.length).toBeGreaterThan(0);
    expect(first.word).not.toBe(second.word);
  });

  it("never fetches /api/progress when visitor is unauthenticated or streakDays is given", () => {
    expect(shouldPonFetchProgress(false, undefined)).toBe(false);
    expect(shouldPonFetchProgress(false, 0)).toBe(false);
    expect(shouldPonFetchProgress(true, 5)).toBe(false);
    expect(shouldPonFetchProgress(true, undefined)).toBe(true);
  });
});

describe("Guided practice session builder & weak area analysis", () => {
  it("builds 10, 15, and 20 question sessions with valid options", () => {
    for (const len of [10, 15, 20] as const) {
      const qs = buildGuidedPracticeSession({ level: "N3", skill: "all", length: len });
      expect(qs).toHaveLength(len);
      for (const q of qs) {
        expect(q.options).toContain(q.correctAnswer);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.explanation.length).toBeGreaterThan(5);
      }
    }
  });

  it("aggregates weak areas sorted from lowest accuracy to highest", () => {
    const summary = computeWeakAreasSummary([
      {
        questionId: "q1",
        level: "N3",
        skill: "vocab",
        skillLabel: "Từ vựng",
        prompt: "p1",
        userAnswer: "a",
        correctAnswer: "a",
        isCorrect: true,
        explanation: "e1",
      },
      {
        questionId: "q2",
        level: "N3",
        skill: "grammar",
        skillLabel: "Ngữ pháp",
        prompt: "p2",
        userAnswer: "x",
        correctAnswer: "y",
        isCorrect: false,
        explanation: "e2",
      },
      {
        questionId: "q3",
        level: "N3",
        skill: "grammar",
        skillLabel: "Ngữ pháp",
        prompt: "p3",
        userAnswer: "a",
        correctAnswer: "a",
        isCorrect: true,
        explanation: "e3",
      },
    ]);
    expect(summary[0]?.skill).toBe("grammar");
    expect(summary[0]?.accuracyPercent).toBe(50);
    expect(summary[1]?.skill).toBe("vocab");
    expect(summary[1]?.accuracyPercent).toBe(100);
  });
});
