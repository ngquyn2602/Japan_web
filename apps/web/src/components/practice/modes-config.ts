export type PracticeModeId =
  | "vocab-flashcard"
  | "vocab-meaning"
  | "kanji-recognition"
  | "kanji-reading"
  | "grammar-quiz"
  | "grammar-cloze"
  | "sentence-builder"
  | "timed-reading"
  | "listening-quiz"
  | "dictation"
  | "shadowing";

export const PRACTICE_MODES_11: Array<{
  id: PracticeModeId;
  label: string;
  shortDesc: string;
}> = [
  { id: "vocab-flashcard", label: "1. Thẻ ghi nhớ từ vựng", shortDesc: "Flashcard kèm Hán-Việt" },
  { id: "vocab-meaning", label: "2. Nhớ nghĩa từ vựng", shortDesc: "Chọn nghĩa đúng" },
  { id: "kanji-recognition", label: "3. Nhận diện Hán tự", shortDesc: "Nhìn nghĩa chọn chữ Hán" },
  { id: "kanji-reading", label: "4. Đọc và hiểu Hán tự", shortDesc: "Chọn cách đọc & nghĩa" },
  { id: "grammar-quiz", label: "5. Trắc nghiệm ngữ pháp", shortDesc: "Chọn mẫu ngữ pháp đúng" },
  { id: "grammar-cloze", label: "6. Điền khuyết ngữ pháp", shortDesc: "Hoàn chỉnh trợ từ/mẫu câu" },
  { id: "sentence-builder", label: "7. Sắp xếp câu", shortDesc: "Ghép mảnh từ thành câu" },
  { id: "timed-reading", label: "8. Đọc hiểu có giới hạn thời gian", shortDesc: "Bấm giờ như thi thật" },
  { id: "listening-quiz", label: "9. Nghe hiểu", shortDesc: "Nghe câu hỏi & chọn ý đúng" },
  { id: "dictation", label: "10. Nghe chép chính tả", shortDesc: "Nghe và gõ lại tiếng Nhật" },
  { id: "shadowing", label: "11. Shadowing", shortDesc: "Nghe và nói đuổi theo" },
];

export function normalizePracticeMode(raw: string | null | undefined): PracticeModeId {
  switch (raw) {
    case "flashcard":
    case "vocab-flashcard":
      return "vocab-flashcard";
    case "vocab-meaning":
      return "vocab-meaning";
    case "kanji-recognition":
      return "kanji-recognition";
    case "kanji-reading":
      return "kanji-reading";
    case "grammar":
    case "grammar-quiz":
      return "grammar-quiz";
    case "cloze":
    case "grammar-cloze":
      return "grammar-cloze";
    case "sentence-builder":
      return "sentence-builder";
    case "timed-reading":
      return "timed-reading";
    case "listening-quiz":
      return "listening-quiz";
    case "dictation":
      return "dictation";
    case "shadowing":
      return "shadowing";
    default:
      return "vocab-flashcard";
  }
}
