import type { JlptLevel } from "@/types";

export interface RoadmapStageSummary {
  stageIndex: number;
  title: string;
  description: string;
  exampleJa: string;
  lessonIds: string[];
}

export interface LevelOverview {
  level: JlptLevel;
  shortTier: string;
  label: string;
  tagline: string;
  description: string;
  sampleLessonId: string;
  sampleLessonTitle: string;
  stages: RoadmapStageSummary[];
}

export const JLPT_LEVELS: JlptLevel[] = ["N5", "N4", "N3", "N2", "N1"];

export const LEVEL_OVERVIEWS: Record<JlptLevel, LevelOverview> = {
  N5: {
    level: "N5",
    shortTier: "Sơ cấp",
    label: "Sơ cấp N5",
    tagline: "Nền tảng cho người mới bắt đầu",
    description:
      "Làm quen bảng chữ cái, cấu trúc câu S-O-V, trợ từ cốt lõi, chữ Hán cơ bản và hội thoại chào hỏi hằng ngày.",
    sampleLessonId: "n5-1-1",
    sampleLessonTitle: "Bài 1: Giới thiệu bản thân & Trợ từ は・です",
    stages: [
      {
        stageIndex: 1,
        title: "Chặng 1: Khởi đầu & Câu khẳng định",
        description: "Trật tự câu tiếng Nhật, đại từ nhân xưng và giới thiệu tên, nghề nghiệp.",
        exampleJa: "～は ～です",
        lessonIds: ["n5-1-1", "n5-1-2"],
      },
      {
        stageIndex: 2,
        title: "Chặng 2: Sinh hoạt & Động từ nhóm I–III",
        description: "Diễn tả giờ giấc, đi lại và ăn uống với các trợ từ hành động, nơi chốn.",
        exampleJa: "を · に · で",
        lessonIds: ["n5-2-1", "n5-2-2"],
      },
      {
        stageIndex: 3,
        title: "Chặng 3: Tính từ & Kế hoạch cuối tuần",
        description: "Phân biệt hai nhóm tính từ và mẫu câu rủ rê lịch sự hằng ngày.",
        exampleJa: "い / な · ～ませんか",
        lessonIds: ["n5-3-1", "n5-3-2"],
      },
    ],
  },
  N4: {
    level: "N4",
    shortTier: "Sơ trung cấp",
    label: "Sơ trung cấp N4",
    tagline: "Giao tiếp tự nhiên trong đời sống",
    description:
      "Thành thạo thể て, thể từ điển, câu điều kiện, diễn tả kinh nghiệm, dự định và giao tiếp nơi công sở cơ bản.",
    sampleLessonId: "n4-1-1",
    sampleLessonTitle: "Bài 1: Thể て & Yêu cầu lịch sự ～てください",
    stages: [
      {
        stageIndex: 1,
        title: "Chặng 1: Thể て & Chuỗi hành động",
        description: "Nối các hành động liên tiếp, cách xin phép và diễn đạt sự cấm đoán.",
        exampleJa: "～て · ～てもいいですか",
        lessonIds: ["n4-1-1", "n4-1-2"],
      },
      {
        stageIndex: 2,
        title: "Chặng 2: Khả năng & Kinh nghiệm",
        description: "Nói về năng lực bản thân và chia sẻ trải nghiệm từng làm trước đây.",
        exampleJa: "Thể khả năng · ～たことがある",
        lessonIds: ["n4-2-1", "n4-2-2"],
      },
      {
        stageIndex: 3,
        title: "Chặng 3: Ý định & Cho nhận",
        description: "Phân biệt hướng cho nhận giữa người nói và cách truyền đạt lời nói.",
        exampleJa: "あげる · もらう · くれる",
        lessonIds: ["n4-3-1", "n4-3-2"],
      },
    ],
  },
  N3: {
    level: "N3",
    shortTier: "Trung cấp",
    label: "Trung cấp N3",
    tagline: "Đọc hiểu bài báo & giao tiếp công việc",
    description:
      "Rèn đọc hiểu đoạn văn dài có thời gian, nắm chắc bị động, sai khiến, kính ngữ cơ bản và sắc thái tự nhiên.",
    sampleLessonId: "n3-1-1",
    sampleLessonTitle: "Bài 1: Diễn tả khuynh hướng & Bối cảnh ～ようにする",
    stages: [
      {
        stageIndex: 1,
        title: "Chặng 1: Thói quen & Biến đổi",
        description: "Các mẫu diễn đạt sự nỗ lực rèn luyện, thay đổi trạng thái và thói quen.",
        exampleJa: "～ようにする · ～ようになる",
        lessonIds: ["n3-1-1", "n3-1-2"],
      },
      {
        stageIndex: 2,
        title: "Chặng 2: Bị động & Sai khiến trong công việc",
        description: "Hiểu đúng quan hệ chủ thể hành động trong văn bản và email công việc.",
        exampleJa: "～られる · ～させる",
        lessonIds: ["n3-2-1", "n3-2-2"],
      },
      {
        stageIndex: 3,
        title: "Chặng 3: Lập luận & Đọc hiểu JLPT N3",
        description: "Liên kết ý mạch lạc, đối chiếu thông tin và chiến lược đọc hiểu bấm giờ.",
        exampleJa: "～によると · ～わけではない",
        lessonIds: ["n3-3-1", "n3-3-2"],
      },
    ],
  },
  N2: {
    level: "N2",
    shortTier: "Trung cao cấp",
    label: "Trung cao cấp N2",
    tagline: "Ngôn ngữ báo chí & môi trường doanh nghiệp",
    description:
      "Làm chủ ngữ pháp văn viết trang trọng, kính ngữ công sở nâng cao, đọc bài phân tích xã hội và tin thời sự.",
    sampleLessonId: "n2-1-1",
    sampleLessonTitle: "Bài 1: Khẳng định & Bối cảnh văn viết ～において・～にあたって",
    stages: [
      {
        stageIndex: 1,
        title: "Chặng 1: Ngữ cảnh & Quan hệ nhân quả",
        description: "Các liên kết trang trọng thường gặp trong báo cáo, thông báo và tin tức.",
        exampleJa: "～において · ～にあたって",
        lessonIds: ["n2-1-1", "n2-1-2"],
      },
      {
        stageIndex: 2,
        title: "Chặng 2: Phán đoán & Nhượng bộ",
        description: "Diễn đạt lập luận sắc bén khi nêu điều kiện tương phản hoặc giới hạn.",
        exampleJa: "～にもかかわらず · ～わけにはいかない",
        lessonIds: ["n2-2-1", "n2-2-2"],
      },
      {
        stageIndex: 3,
        title: "Chặng 3: Kính ngữ & Đọc sâu",
        description: "Ứng xử chuẩn mực với khách hàng và phân tích bài xã luận chuyên sâu.",
        exampleJa: "Tôn kính ngữ · Khiêm nhường ngữ",
        lessonIds: ["n2-3-1", "n2-3-2"],
      },
    ],
  },
  N1: {
    level: "N1",
    shortTier: "Cao cấp",
    label: "Cao cấp N1",
    tagline: "Diễn đạt tinh tế & đọc hiểu chuyên sâu",
    description:
      "Chinh phục cấu trúc cổ điển trong văn bản chính luận, sắc thái tu từ tinh tế và đọc hiểu học thuật tốc độ cao.",
    sampleLessonId: "n1-1-1",
    sampleLessonTitle: "Bài 1: Sắc thái khẳng định & giới hạn ～ならではの・～に至っては",
    stages: [
      {
        stageIndex: 1,
        title: "Chặng 1: Văn phong chính luận & Nhấn mạnh",
        description: "Các mẫu văn viết trang trọng nhấn mạnh nét đặc trưng và mức độ tột bậc.",
        exampleJa: "～ならではの · ～極まりない",
        lessonIds: ["n1-1-1", "n1-1-2"],
      },
      {
        stageIndex: 2,
        title: "Chặng 2: Điều kiện giả định & Đánh giá",
        description: "Cấu trúc giả định cao cấp và cách diễn đạt hệ quả bất khả kháng.",
        exampleJa: "～としたところで · ～を余儀なくされる",
        lessonIds: ["n1-2-1", "n1-2-2"],
      },
      {
        stageIndex: 3,
        title: "Chặng 3: Tổng hợp & Đọc hiểu chuyên sâu",
        description: "Phân tích hàm ý tác giả và đối chiếu quan điểm đa chiều trong học thuật.",
        exampleJa: "～に至っては · ～といえども",
        lessonIds: ["n1-3-1", "n1-3-2"],
      },
    ],
  },
};

export function normalizeTargetLevel(level: string | null | undefined): JlptLevel {
  if (!level) return "N5";
  const upper = level.toUpperCase();
  if (upper === "N5" || upper === "N4" || upper === "N3" || upper === "N2" || upper === "N1") {
    return upper;
  }
  return "N5";
}
