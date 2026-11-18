/**
 * Speech Synthesis & Recognition Utilities for Japanese Learning
 */

// Global voice cache
let japaneseVoice: SpeechSynthesisVoice | null = null;

export function getJapaneseVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  if (japaneseVoice) return japaneseVoice;

  const voices = window.speechSynthesis.getVoices();
  japaneseVoice =
    voices.find((v) => v.lang === "ja-JP" || v.lang.startsWith("ja")) ||
    voices.find((v) => v.name.toLowerCase().includes("japanese") || v.name.toLowerCase().includes("kyoko")) ||
    null;

  return japaneseVoice;
}

export function playJapaneseSpeech(text: string, rate = 1.0, onEnd?: () => void): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    console.warn("SpeechSynthesis not supported");
    return false;
  }

  // Cancel any running speech
  window.speechSynthesis.cancel();

  // Clean ruby/brackets if present
  const cleanText = text.replace(/<[^>]*>/g, "").replace(/[（(][^）)]*[）)]/g, "");

  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = "ja-JP";
  utterance.rate = Math.max(0.5, Math.min(1.5, rate));
  utterance.pitch = 1.0;

  const voice = getJapaneseVoice();
  if (voice) {
    utterance.voice = voice;
  }

  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = () => onEnd();
  }

  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeech(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Normalizes Japanese text for fuzzy comparison (converts katakana to hiragana, strips spaces/punctuation)
 */
export function normalizeJapanese(text: string): string {
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/[、。！？\s\.,!?]/g, "")
    .replace(/[\u30a1-\u30f6]/g, (match) => {
      // Katakana to Hiragana conversion
      const chr = match.charCodeAt(0) - 0x60;
      return String.fromCharCode(chr);
    })
    .toLowerCase();
}

/**
 * Levenshtein distance between two strings
 */
function levenshteinDistance(s1: string, s2: string): number {
  const m = s1.length;
  const n = s2.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (s1[i - 1] === s2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
  }

  return dp[m][n];
}

export interface PronunciationScoreResult {
  score: number; // 0 to 100
  accuracyGrade: "Xuất sắc" | "Tốt" | "Cần cải thiện" | "Chưa nhận diện được";
  feedback: string;
  matchedMoras: Array<{
    mora: string;
    isCorrect: boolean;
  }>;
}

/**
 * Calculates pronunciation score comparing target sentence vs recognized learner audio text
 */
export function calculatePronunciationScore(
  targetText: string,
  spokenText: string,
  targetMoras?: string[]
): PronunciationScoreResult {
  const normTarget = normalizeJapanese(targetText);
  const normSpoken = normalizeJapanese(spokenText);

  if (!normSpoken || normSpoken.length === 0) {
    return {
      score: 0,
      accuracyGrade: "Chưa nhận diện được",
      feedback: "Chưa thu được âm thanh rõ ràng. Vui lòng nói to và gần micro hơn.",
      matchedMoras: (targetMoras || [targetText]).map((m) => ({ mora: m, isCorrect: false })),
    };
  }

  const dist = levenshteinDistance(normTarget, normSpoken);
  const maxLen = Math.max(normTarget.length, normSpoken.length);
  const similarity = maxLen === 0 ? 1 : Math.max(0, (maxLen - dist) / maxLen);
  const score = Math.round(similarity * 100);

  // Evaluate mora breakdown if provided
  const moras = targetMoras && targetMoras.length > 0 ? targetMoras : normTarget.split("");
  const matchedMoras = moras.map((mora) => {
    const cleanMora = normalizeJapanese(mora);
    return {
      mora,
      isCorrect: normSpoken.includes(cleanMora) || score >= 80,
    };
  });

  let accuracyGrade: PronunciationScoreResult["accuracyGrade"] = "Xuất sắc";
  let feedback = "Phát âm rất chuẩn xác và tự nhiên!";

  if (score >= 85) {
    accuracyGrade = "Xuất sắc";
    feedback = "Tuyệt vời! Ngữ điệu và trường âm phát âm rất rõ ràng.";
  } else if (score >= 65) {
    accuracyGrade = "Tốt";
    feedback = "Khá tốt! Chú ý thêm các trường âm (chouon) và âm ngắt (sokuon).";
  } else {
    accuracyGrade = "Cần cải thiện";
    feedback = "Cần luyện tập thêm. Hãy nghe kỹ lại mẫu bản xứ và nhấn nhá theo nhịp điệu.";
  }

  return {
    score,
    accuracyGrade,
    feedback,
    matchedMoras,
  };
}
