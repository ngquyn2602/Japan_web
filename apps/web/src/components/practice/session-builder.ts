import { KANJI_LIST } from "@/data/curriculum/kanjiData";
import { JLPT_LEVELS } from "@/data/curriculum/overview";
import {
  CLOZE_LIST,
  GRAMMAR_QUIZ_LIST,
  LISTENING_QUIZ_LIST,
  VOCABULARY_LIST,
} from "@/data/learningData";
import type { JlptLevel } from "@/types";

export type PracticeSkillFilter = "all" | "vocab" | "kanji" | "grammar" | "listening";

export interface SessionQuestion {
  id: string;
  level: JlptLevel;
  skill: Exclude<PracticeSkillFilter, "all">;
  skillLabel: string;
  prompt: string;
  promptSub?: string;
  audioText?: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface SessionAnswerRecord {
  questionId: string;
  level: JlptLevel;
  skill: Exclude<PracticeSkillFilter, "all">;
  skillLabel: string;
  prompt: string;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string;
}

export interface WeakAreaBreakdown {
  skill: Exclude<PracticeSkillFilter, "all">;
  skillLabel: string;
  total: number;
  correct: number;
  accuracyPercent: number;
}

const SKILL_LABELS: Record<Exclude<PracticeSkillFilter, "all">, string> = {
  vocab: "Từ vựng",
  kanji: "Hán tự",
  grammar: "Ngữ pháp",
  listening: "Nghe hiểu",
};

function matchesLevel(itemLevel: JlptLevel, targetLevel: JlptLevel | "ALL"): boolean {
  return targetLevel === "ALL" || itemLevel === targetLevel;
}

function deterministicPickDistractors(
  pool: string[],
  correct: string,
  count: number,
  seedIdx: number,
): string[] {
  const unique = Array.from(new Set(pool.filter((p) => p && p !== correct)));
  if (unique.length === 0) return [];
  const chosen: string[] = [];
  for (let i = 0; i < unique.length && chosen.length < count; i++) {
    const idx = (seedIdx + i * 3) % unique.length;
    const cand = unique[idx];
    if (cand && !chosen.includes(cand)) {
      chosen.push(cand);
    }
  }
  for (const fallback of unique) {
    if (chosen.length >= count) break;
    if (!chosen.includes(fallback)) chosen.push(fallback);
  }
  return chosen;
}

function rotateOptions(options: string[], correct: string, shift: number): string[] {
  const unique = Array.from(new Set(options)).slice(0, 4);
  if (!unique.includes(correct)) {
    unique[0] = correct;
  }
  const copy = [...unique];
  const offset = shift % copy.length;
  return [...copy.slice(offset), ...copy.slice(0, offset)];
}

export function buildGuidedPracticeSession(params: {
  level: JlptLevel | "ALL";
  skill: PracticeSkillFilter;
  length?: 10 | 15 | 20;
}): SessionQuestion[] {
  const targetLen = params.length ?? 10;
  const includeSkill = (s: Exclude<PracticeSkillFilter, "all">) =>
    params.skill === "all" || params.skill === s;

  const candidates: SessionQuestion[] = [];

  if (includeSkill("vocab")) {
    const levelVocab = VOCABULARY_LIST.filter((v) => matchesLevel(v.level, params.level));
    const vocabMeaningPool = levelVocab.map((v) => v.vietnameseMeaning);
    const fallbackMeaningPool = VOCABULARY_LIST.map((v) => v.vietnameseMeaning);

    levelVocab.forEach((v, idx) => {
      const dist = deterministicPickDistractors(
        vocabMeaningPool.length >= 4 ? vocabMeaningPool : fallbackMeaningPool,
        v.vietnameseMeaning,
        3,
        idx,
      );
      candidates.push({
        id: `sess-vm-${v.id}`,
        level: v.level,
        skill: "vocab",
        skillLabel: SKILL_LABELS.vocab,
        prompt: `Nghĩa của từ 「${v.kanji || v.hiragana}（${v.hiragana}）」 là gì?`,
        promptSub: v.hanViet ? `Âm Hán-Việt: ${v.hanViet}` : undefined,
        audioText: v.audioText,
        options: rotateOptions([v.vietnameseMeaning, ...dist], v.vietnameseMeaning, idx),
        correctAnswer: v.vietnameseMeaning,
        explanation: `「${v.kanji || v.hiragana}」 (${v.hiragana}) mang nghĩa "${v.vietnameseMeaning}". ${v.mnemonic ?? v.exampleSentence.vi}`,
      });

      const readingPool = levelVocab.map((w) => w.hiragana);
      const readDist = deterministicPickDistractors(
        readingPool.length >= 4 ? readingPool : VOCABULARY_LIST.map((w) => w.hiragana),
        v.hiragana,
        3,
        idx + 1,
      );
      if (v.kanji) {
        candidates.push({
          id: `sess-vr-${v.id}`,
          level: v.level,
          skill: "vocab",
          skillLabel: SKILL_LABELS.vocab,
          prompt: `Chọn cách đọc hiragana đúng của 「${v.kanji}」:`,
          promptSub: `Nghĩa: ${v.vietnameseMeaning}`,
          audioText: v.audioText,
          options: rotateOptions([v.hiragana, ...readDist], v.hiragana, idx + 2),
          correctAnswer: v.hiragana,
          explanation: `Cách đọc đúng là ${v.hiragana} (${v.romaji}) — nghĩa: ${v.vietnameseMeaning}.`,
        });
      }
    });
  }

  if (includeSkill("kanji")) {
    const levelKanji = KANJI_LIST.filter((k) => matchesLevel(k.level, params.level));
    const hvPool = levelKanji.map((k) => `${k.hanViet} (${k.meaning})`);
    const allHvPool = KANJI_LIST.map((k) => `${k.hanViet} (${k.meaning})`);

    levelKanji.forEach((k, idx) => {
      const answer = `${k.hanViet} (${k.meaning})`;
      const dist = deterministicPickDistractors(
        hvPool.length >= 4 ? hvPool : allHvPool,
        answer,
        3,
        idx,
      );
      candidates.push({
        id: `sess-kj-${k.level}-${k.literal}`,
        level: k.level,
        skill: "kanji",
        skillLabel: SKILL_LABELS.kanji,
        prompt: `Chữ Hán 「${k.literal}」 (Bộ ${k.radical}, ${k.strokes} nét) có âm Hán-Việt và nghĩa là gì?`,
        promptSub: k.examples[0]
          ? `Ví dụ: ${k.examples[0].word}（${k.examples[0].reading}）`
          : undefined,
        options: rotateOptions([answer, ...dist], answer, idx),
        correctAnswer: answer,
        explanation: `Chữ ${k.literal} (${k.hanViet}): ${k.mnemonic}`,
      });
    });
  }

  if (includeSkill("grammar")) {
    GRAMMAR_QUIZ_LIST.filter((g) => matchesLevel(g.level, params.level)).forEach((g, idx) => {
      candidates.push({
        id: `sess-gq-${g.id}`,
        level: g.level,
        skill: "grammar",
        skillLabel: SKILL_LABELS.grammar,
        prompt: g.prompt,
        promptSub: `Dịch: ${g.translationVi}`,
        options: rotateOptions(g.options, g.correctAnswer, idx),
        correctAnswer: g.correctAnswer,
        explanation: g.explanation,
      });
    });

    CLOZE_LIST.filter((c) => matchesLevel(c.level, params.level)).forEach((c, idx) => {
      candidates.push({
        id: `sess-cl-${c.id}`,
        level: c.level,
        skill: "grammar",
        skillLabel: SKILL_LABELS.grammar,
        prompt: `Điền mẫu phù hợp vào chỗ trống: ${c.sentencePre}（　　）${c.sentencePost}`,
        promptSub: `Nghĩa: ${c.translationVi}`,
        options: rotateOptions(c.options, c.correctAnswer, idx + 1),
        correctAnswer: c.correctAnswer,
        explanation: c.explanation,
      });
    });
  }

  if (includeSkill("listening")) {
    LISTENING_QUIZ_LIST.filter((l) => matchesLevel(l.level, params.level)).forEach((l, idx) => {
      const correctOpt = l.options.find((o) => o.isCorrect);
      if (!correctOpt) return;
      candidates.push({
        id: `sess-ls-${l.id}`,
        level: l.level,
        skill: "listening",
        skillLabel: SKILL_LABELS.listening,
        prompt: `Nghe hội thoại và trả lời: ${l.questionVi}`,
        promptSub: l.questionJa,
        audioText: l.audioPrompt,
        options: rotateOptions(
          l.options.map((o) => o.text),
          correctOpt.text,
          idx,
        ),
        correctAnswer: correctOpt.text,
        explanation: l.explanation,
      });
    });
  }

  // If a narrow single-level + single-skill filter yields fewer than targetLen items,
  // supplement from adjacent levels in JLPT_LEVELS without duplicating IDs.
  if (candidates.length < targetLen) {
    const seenIds = new Set(candidates.map((c) => c.id));
    const supplement =
      params.skill === "all" && params.level !== "ALL"
        ? buildGuidedPracticeSession({
            level: "ALL",
            skill: "all",
            length: targetLen,
          })
        : params.level !== "ALL"
          ? buildGuidedPracticeSession({
              level: "ALL",
              skill: params.skill,
              length: targetLen,
            })
          : [];
    for (const extra of supplement) {
      if (candidates.length >= targetLen) break;
      if (!seenIds.has(extra.id)) {
        seenIds.add(extra.id);
        candidates.push(extra);
      }
    }
  }

  // Interleave by skill for "all" sessions so learners get variety instead of blocks
  if (params.skill === "all") {
    const buckets: Record<string, SessionQuestion[]> = {};
    for (const q of candidates) {
      if (!buckets[q.skill]) buckets[q.skill] = [];
      buckets[q.skill]!.push(q);
    }
    const keys = Object.keys(buckets);
    const mixed: SessionQuestion[] = [];
    let round = 0;
    while (mixed.length < targetLen) {
      let addedAny = false;
      for (const k of keys) {
        const item = buckets[k]?.[round];
        if (item) {
          mixed.push(item);
          addedAny = true;
          if (mixed.length >= targetLen) break;
        }
      }
      if (!addedAny) break;
      round += 1;
    }
    return mixed.slice(0, targetLen);
  }

  return candidates.slice(0, targetLen);
}

export function computeWeakAreasSummary(
  records: SessionAnswerRecord[],
): WeakAreaBreakdown[] {
  const grouped = new Map<
    Exclude<PracticeSkillFilter, "all">,
    { skillLabel: string; total: number; correct: number }
  >();

  for (const r of records) {
    const entry = grouped.get(r.skill) ?? {
      skillLabel: r.skillLabel,
      total: 0,
      correct: 0,
    };
    entry.total += 1;
    if (r.isCorrect) entry.correct += 1;
    grouped.set(r.skill, entry);
  }

  const list: WeakAreaBreakdown[] = [];
  for (const [skill, stat] of grouped.entries()) {
    const accuracyPercent =
      stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 100;
    list.push({
      skill,
      skillLabel: stat.skillLabel,
      total: stat.total,
      correct: stat.correct,
      accuracyPercent,
    });
  }

  return list.sort((a, b) => a.accuracyPercent - b.accuracyPercent);
}

export const PRACTICE_LEVEL_OPTIONS: readonly (JlptLevel | "ALL")[] = [
  "ALL",
  ...JLPT_LEVELS,
];
