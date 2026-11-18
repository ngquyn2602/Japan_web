import { describe, expect, it } from "vitest";
import { calculatePronunciationScore, normalizeJapanese } from "../utils/speech";
import { calculateNextReview } from "../utils/srs";

describe("Japanese speech normalization & scoring", () => {
  it("converts katakana to hiragana and strips punctuation", () => {
    expect(normalizeJapanese("カタカナ、ひらがな！")).toBe("かたかなひらがな");
    expect(normalizeJapanese("<ruby>日本<rt>にほん</rt></ruby>")).toBe("日本にほん");
  });

  it("scores exact and empty spoken inputs accurately", () => {
    const exact = calculatePronunciationScore("にほんご", "ニホンゴ");
    expect(exact.score).toBe(100);
    expect(exact.accuracyGrade).toBe("Xuất sắc");

    const empty = calculatePronunciationScore("にほんご", "");
    expect(empty.score).toBe(0);
    expect(empty.accuracyGrade).toBe("Chưa nhận diện được");
  });
});

describe("Spaced Repetition (SRS) scheduling", () => {
  it("resets interval on 'again' and increases on 'good'/'easy'", () => {
    const firstGood = calculateNextReview(undefined, "good", "vocab-1", "vocab");
    expect(firstGood.intervalDays).toBe(1);
    expect(firstGood.repetitionCount).toBe(1);

    const secondGood = calculateNextReview(firstGood, "good", "vocab-1", "vocab");
    expect(secondGood.intervalDays).toBe(3);
    expect(secondGood.state).toBe("review");

    const lapsed = calculateNextReview(secondGood, "again", "vocab-1", "vocab");
    expect(lapsed.intervalDays).toBe(1);
    expect(lapsed.mistakeCount).toBe(1);
    expect(lapsed.state).toBe("learning");
  });
});
