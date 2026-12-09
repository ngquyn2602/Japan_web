import type { JlptLevel } from "@/types";

export interface KanjiItem {
  literal: string;
  level: JlptLevel;
  hanViet: string;
  meaning: string;
  onyomi: string[];
  kunyomi: string[];
  radical: string;
  strokes: number;
  mnemonic: string;
  examples: Array<{
    word: string;
    reading: string;
    meaning: string;
  }>;
}

export const KANJI_LIST: KanjiItem[] = [
  // N5
  {
    literal: "日",
    level: "N5",
    hanViet: "NHẬT",
    meaning: "Mặt trời, ban ngày, Nhật Bản",
    onyomi: ["ニチ", "ジツ"],
    kunyomi: ["ひ", "か"],
    radical: "日 (Nhật)",
    strokes: 4,
    mnemonic: "Khung chữ nhật có nét ngang ở giữa giống hình ông mặt trời.",
    examples: [
      { word: "日本語", reading: "にほんご", meaning: "tiếng Nhật" },
      { word: "毎日", reading: "まいにち", meaning: "mỗi ngày" },
    ],
  },
  {
    literal: "本",
    level: "N5",
    hanViet: "BẢN",
    meaning: "Sách, gốc rễ, Nhật Bản",
    onyomi: ["ホン"],
    kunyomi: ["もと"],
    radical: "木 (Mộc)",
    strokes: 5,
    mnemonic: "Chữ Mộc (木) thêm một gạch ngang ở gốc rễ phía dưới thành Bản.",
    examples: [
      { word: "本", reading: "ほん", meaning: "quyển sách" },
      { word: "日本", reading: "にほん", meaning: "Nhật Bản" },
    ],
  },
  {
    literal: "語",
    level: "N5",
    hanViet: "NGỮ",
    meaning: "Ngôn ngữ, lời nói, kể lại",
    onyomi: ["ゴ"],
    kunyomi: ["かた.る"],
    radical: "言 (Ngôn)",
    strokes: 14,
    mnemonic: "Bên trái là Ngôn (言 - lời nói), bên phải là Ngũ (五) và Khẩu (口).",
    examples: [
      { word: "日本語", reading: "にほんご", meaning: "tiếng Nhật" },
      { word: "英語", reading: "えいご", meaning: "tiếng Anh" },
    ],
  },
  {
    literal: "学",
    level: "N5",
    hanViet: "HỌC",
    meaning: "Học tập, trường học",
    onyomi: ["ガク"],
    kunyomi: ["まな.ぶ"],
    radical: "子 (Tử)",
    strokes: 8,
    mnemonic: "Đứa trẻ (子) ngồi dưới mái nhà học 3 nét kiến thức.",
    examples: [
      { word: "学生", reading: "がくせい", meaning: "học sinh, sinh viên" },
      { word: "大学", reading: "だいがく", meaning: "đại học" },
    ],
  },
  {
    literal: "生",
    level: "N5",
    hanViet: "SINH",
    meaning: "Sống, sinh ra, tươi sống",
    onyomi: ["セイ", "ショウ"],
    kunyomi: ["い.きる", "う.まれる", "なま"],
    radical: "生 (Sinh)",
    strokes: 5,
    mnemonic: "Mầm cây vươn lên từ mặt đất tượng trưng cho sự sống.",
    examples: [
      { word: "先生", reading: "せんせい", meaning: "giáo viên" },
      { word: "生活", reading: "せいかつ", meaning: "đời sống" },
    ],
  },
  {
    literal: "時",
    level: "N5",
    hanViet: "THỜI",
    meaning: "Thời gian, giờ giấc",
    onyomi: ["ジ"],
    kunyomi: ["とき"],
    radical: "日 (Nhật)",
    strokes: 10,
    mnemonic: "Mặt trời (日) chiếu qua ngôi chùa (寺) giúp người xưa đo thời gian.",
    examples: [
      { word: "時間", reading: "じかん", meaning: "thời gian" },
      { word: "時計", reading: "とけい", meaning: "đồng hồ" },
    ],
  },
  {
    literal: "間",
    level: "N5",
    hanViet: "GIAN",
    meaning: "Khoảng giữa, không gian, thời gian",
    onyomi: ["カン", "ケン"],
    kunyomi: ["あいだ", "ま"],
    radical: "門 (Môn)",
    strokes: 12,
    mnemonic: "Ánh mặt trời (日) lọt qua khe cửa (門) ở khoảng giữa.",
    examples: [
      { word: "時間", reading: "じかん", meaning: "thời gian" },
      { word: "人間", reading: "にんげん", meaning: "con người" },
    ],
  },
  {
    literal: "駅",
    level: "N5",
    hanViet: "DỊCH",
    meaning: "Nhà ga, trạm dừng",
    onyomi: ["エキ"],
    kunyomi: [],
    radical: "馬 (Mã)",
    strokes: 14,
    mnemonic: "Xưa dùng ngựa (馬) dừng ở trạm dịch; nay là ga tàu.",
    examples: [
      { word: "駅", reading: "えき", meaning: "nhà ga" },
      { word: "駅前", reading: "えきまえ", meaning: "trước nhà ga" },
    ],
  },
  // N4
  {
    literal: "約",
    level: "N4",
    hanViet: "ƯỚC",
    meaning: "Hẹn ước, ước chừng, tóm tắt",
    onyomi: ["ヤク"],
    kunyomi: [],
    radical: "糸 (Mịch)",
    strokes: 9,
    mnemonic: "Sợi chỉ (糸) buộc lại thành lời hẹn ước (勺).",
    examples: [
      { word: "約束", reading: "やくそく", meaning: "lời hứa" },
      { word: "予約", reading: "よやく", meaning: "đặt trước" },
    ],
  },
  {
    literal: "経",
    level: "N4",
    hanViet: "KINH",
    meaning: "Trải qua, kinh tế, kinh nghiệm",
    onyomi: ["ケイ", "キョウ"],
    kunyomi: ["へ.る", "た.つ"],
    radical: "糸 (Mịch)",
    strokes: 11,
    mnemonic: "Sợi chỉ dọc dệt qua thời gian tạo nên kinh nghiệm.",
    examples: [
      { word: "経験", reading: "けいけん", meaning: "kinh nghiệm" },
      { word: "経済", reading: "けいざい", meaning: "kinh tế" },
    ],
  },
  {
    literal: "験",
    level: "N4",
    hanViet: "NGHIỆM",
    meaning: "Kiểm tra, trải nghiệm, thử nghiệm",
    onyomi: ["ケン", "ゲン"],
    kunyomi: [],
    radical: "馬 (Mã)",
    strokes: 18,
    mnemonic: "Kiểm tra sức ngựa (馬) trước khi lên đường.",
    examples: [
      { word: "試験", reading: "しけん", meaning: "kỳ thi" },
      { word: "経験", reading: "けいけん", meaning: "kinh nghiệm" },
    ],
  },
  {
    literal: "仕",
    level: "N4",
    hanViet: "SĨ",
    meaning: "Làm việc, phụng sự",
    onyomi: ["シ", "ジ"],
    kunyomi: ["つか.える"],
    radical: "亻 (Nhân đứng)",
    strokes: 5,
    mnemonic: "Người (亻) và học sĩ (士) cùng làm công việc.",
    examples: [
      { word: "仕事", reading: "しごと", meaning: "công việc" },
      { word: "仕方", reading: "しかた", meaning: "cách làm" },
    ],
  },
  {
    literal: "事",
    level: "N4",
    hanViet: "SỰ",
    meaning: "Sự việc, công việc, chuyện",
    onyomi: ["ジ", "ズ"],
    kunyomi: ["こと"],
    radical: "亅 (Quyết)",
    strokes: 8,
    mnemonic: "Bàn tay cầm bút ghi chép mọi sự việc.",
    examples: [
      { word: "仕事", reading: "しごと", meaning: "công việc" },
      { word: "返事", reading: "へんじ", meaning: "câu trả lời" },
    ],
  },
  {
    literal: "勉",
    level: "N4",
    hanViet: "MIỄN",
    meaning: "Cố gắng, nỗ lực",
    onyomi: ["ベン"],
    kunyomi: ["つと.める"],
    radical: "力 (Lực)",
    strokes: 10,
    mnemonic: "Dùng sức lực (力) vượt qua khó khăn để học hành.",
    examples: [
      { word: "勉強", reading: "べんきょう", meaning: "học tập" },
    ],
  },
  // N3
  {
    literal: "調",
    level: "N3",
    hanViet: "ĐIỀU",
    meaning: "Điều tra, điều chỉnh, giai điệu",
    onyomi: ["チョウ"],
    kunyomi: ["しら.べる", "ととの.える"],
    radical: "言 (Ngôn)",
    strokes: 15,
    mnemonic: "Lời nói (言) hỏi thăm chu đáo (周) để điều tra.",
    examples: [
      { word: "調査", reading: "ちょうさ", meaning: "điều tra" },
      { word: "調べる", reading: "しらべる", meaning: "tra cứu" },
    ],
  },
  {
    literal: "査",
    level: "N3",
    hanViet: "TRA",
    meaning: "Kiểm tra, tra xét",
    onyomi: ["サ"],
    kunyomi: [],
    radical: "木 (Mộc)",
    strokes: 9,
    mnemonic: "Gỗ (木) được đặt lên mặt phẳng kiểm tra kỹ lưỡng.",
    examples: [
      { word: "調査", reading: "ちょうさ", meaning: "điều tra" },
      { word: "検査", reading: "けんさ", meaning: "kiểm tra" },
    ],
  },
  {
    literal: "予",
    level: "N3",
    hanViet: "DỰ",
    meaning: "Dự kiến, trước, chuẩn bị",
    onyomi: ["ヨ"],
    kunyomi: ["あらかじ.め"],
    radical: "亅 (Quyết)",
    strokes: 4,
    mnemonic: "Nét móc gọn biểu thị việc tính toán trước.",
    examples: [
      { word: "予定", reading: "よてい", meaning: "dự định, lịch trình" },
      { word: "予算", reading: "よさん", meaning: "ngân sách" },
    ],
  },
  {
    literal: "算",
    level: "N3",
    hanViet: "TOÁN",
    meaning: "Tính toán, dự toán",
    onyomi: ["サン"],
    kunyomi: [],
    radical: "竹 (Trúc)",
    strokes: 14,
    mnemonic: "Hai bàn tay (廾) dùng que tre (竹) và mắt (目) để tính toán.",
    examples: [
      { word: "予算", reading: "よさん", meaning: "ngân sách" },
      { word: "計算", reading: "けいさん", meaning: "tính toán" },
    ],
  },
  {
    literal: "変",
    level: "N3",
    hanViet: "BIẾN",
    meaning: "Thay đổi, biến đổi, kỳ lạ",
    onyomi: ["ヘン"],
    kunyomi: ["か.わる", "か.える"],
    radical: "夂 (Truy)",
    strokes: 9,
    mnemonic: "Lời nói thay đổi theo bước chân thời gian.",
    examples: [
      { word: "変更", reading: "へんこう", meaning: "thay đổi" },
      { word: "大変", reading: "たいへん", meaning: "vất vả, nghiêm trọng" },
    ],
  },
  {
    literal: "連",
    level: "N3",
    hanViet: "LIÊN",
    meaning: "Liên kết, nối liền, dẫn theo",
    onyomi: ["レン"],
    kunyomi: ["つら.なる", "つ.れる"],
    radical: "辶 (Sước)",
    strokes: 10,
    mnemonic: "Chiếc xe (車) chạy trên đường (辶) nối liền các nơi.",
    examples: [
      { word: "連絡", reading: "れんらく", meaning: "liên lạc" },
      { word: "関連", reading: "かんれん", meaning: "liên quan" },
    ],
  },
  // N2
  {
    literal: "復",
    level: "N2",
    hanViet: "PHỤC",
    meaning: "Khôi phục, quay lại, lặp lại",
    onyomi: ["フク"],
    kunyomi: [],
    radical: "彳 (Xích)",
    strokes: 12,
    mnemonic: "Bước chân (彳) quay trở lại trạng thái ban đầu.",
    examples: [
      { word: "復元", reading: "ふくげん", meaning: "khôi phục" },
      { word: "復習", reading: "ふくしゅう", meaning: "ôn tập" },
    ],
  },
  {
    literal: "元",
    level: "N2",
    hanViet: "NGUYÊN",
    meaning: "Gốc rễ, ban đầu, khỏe mạnh",
    onyomi: ["ゲン", "ガン"],
    kunyomi: ["もと"],
    radical: "儿 (Nhân đi)",
    strokes: 4,
    mnemonic: "Hai nét trên đầu người chỉ điểm khởi nguyên.",
    examples: [
      { word: "復元", reading: "ふくげん", meaning: "khôi phục nguyên trạng" },
      { word: "元気", reading: "げんき", meaning: "khỏe mạnh" },
    ],
  },
  {
    literal: "雇",
    level: "N2",
    hanViet: "CỐ",
    meaning: "Thuê mướn nhân công",
    onyomi: ["コ"],
    kunyomi: ["やと.う"],
    radical: "隹 (Chuy)",
    strokes: 12,
    mnemonic: "Cánh cửa (戸) mở ra đón chim (隹) về làm việc.",
    examples: [
      { word: "雇用", reading: "こよう", meaning: "tuyển dụng, thuê lao động" },
      { word: "雇う", reading: "やとう", meaning: "thuê mướn" },
    ],
  },
  {
    literal: "契",
    level: "N2",
    hanViet: "KHẾ",
    meaning: "Khế ước, giao kèo, hợp đồng",
    onyomi: ["ケイ"],
    kunyomi: ["ちぎ.る"],
    radical: "大 (Đại)",
    strokes: 9,
    mnemonic: "Khắc vạch trên thẻ gỗ (丰) bằng dao (刀) làm hợp đồng lớn (大).",
    examples: [
      { word: "契約", reading: "けいやく", meaning: "hợp đồng" },
      { word: "雇用契約書", reading: "こようけいやくしょ", meaning: "hợp đồng lao động" },
    ],
  },
  {
    literal: "導",
    level: "N2",
    hanViet: "ĐẠO",
    meaning: "Hướng dẫn, dẫn nhập",
    onyomi: ["ドウ"],
    kunyomi: ["みちび.く"],
    radical: "寸 (Thốn)",
    strokes: 15,
    mnemonic: "Con đường (道) được bàn tay (寸) chỉ dẫn rõ ràng.",
    examples: [
      { word: "導入", reading: "どうにゅう", meaning: "áp dụng, đưa vào" },
      { word: "指導", reading: "しどう", meaning: "chỉ đạo, hướng dẫn" },
    ],
  },
  {
    literal: "証",
    level: "N2",
    hanViet: "CHỨNG",
    meaning: "Bằng chứng, chứng minh",
    onyomi: ["ショウ"],
    kunyomi: ["あかし"],
    radical: "言 (Ngôn)",
    strokes: 12,
    mnemonic: "Lời nói (言) ngay thẳng chính xác (正) là bằng chứng.",
    examples: [
      { word: "証拠", reading: "しょうこ", meaning: "bằng chứng" },
      { word: "証明", reading: "しょうめい", meaning: "chứng minh" },
    ],
  },
  // N1
  {
    literal: "繊",
    level: "N1",
    hanViet: "TIÊM",
    meaning: "Mảnh mai, tinh tế, sợi vải",
    onyomi: ["セン"],
    kunyomi: [],
    radical: "糸 (Mịch)",
    strokes: 17,
    mnemonic: "Sợi tơ (糸) cực mảnh đòi hỏi sự khéo léo tinh tế.",
    examples: [
      { word: "繊細", reading: "せんさい", meaning: "tinh tế, nhạy cảm" },
      { word: "繊維", reading: "せんい", meaning: "sợi, chất xơ" },
    ],
  },
  {
    literal: "曖",
    level: "N1",
    hanViet: "ÁI",
    meaning: "Mờ mịt, mơ hồ, không rõ ràng",
    onyomi: ["アイ"],
    kunyomi: [],
    radical: "日 (Nhật)",
    strokes: 17,
    mnemonic: "Mặt trời (日) bị mây che khiến cảnh vật trở nên mơ hồ.",
    examples: [
      { word: "曖昧", reading: "あいまい", meaning: "mơ hồ, không rõ ràng" },
    ],
  },
  {
    literal: "昧",
    level: "N1",
    hanViet: "MUỘI",
    meaning: "Tối tăm, mờ mịt",
    onyomi: ["マイ"],
    kunyomi: ["くら.い"],
    radical: "日 (Nhật)",
    strokes: 9,
    mnemonic: "Mặt trời (日) chưa mọc (未) nên vẫn còn mù mờ.",
    examples: [
      { word: "曖昧", reading: "あいまい", meaning: "mơ hồ" },
    ],
  },
  {
    literal: "顕",
    level: "N1",
    hanViet: "HIỂN",
    meaning: "Hiển lộ, rõ rệt, nổi bật",
    onyomi: ["ケン"],
    kunyomi: ["あきらか"],
    radical: "頁 (Hiệt)",
    strokes: 18,
    mnemonic: "Sợi tơ nhỏ dưới ánh sáng trở nên hiện rõ trước mắt (頁).",
    examples: [
      { word: "顕著", reading: "けんちょ", meaning: "rõ rệt, nổi bật" },
    ],
  },
  {
    literal: "著",
    level: "N1",
    hanViet: "TRỨ",
    meaning: "Rõ rệt, trước tác, viết sách",
    onyomi: ["チョ"],
    kunyomi: ["あらわ.す", "いちじる.しい"],
    radical: "艹 (Thảo)",
    strokes: 11,
    mnemonic: "Tác giả viết sách để lưu danh rõ rệt.",
    examples: [
      { word: "顕著", reading: "けんちょ", meaning: "rõ rệt" },
      { word: "著者", reading: "ちょしゃ", meaning: "tác giả" },
    ],
  },
  {
    literal: "推",
    level: "N1",
    hanViet: "SUY",
    meaning: "Suy luận, thúc đẩy, tiến cử",
    onyomi: ["スイ"],
    kunyomi: ["お.す"],
    radical: "扌 (Thủ)",
    strokes: 11,
    mnemonic: "Bàn tay (扌) đẩy vấn đề tiến lên để suy luận.",
    examples: [
      { word: "推進", reading: "すいしん", meaning: "thúc đẩy" },
      { word: "推測", reading: "すいそく", meaning: "suy đoán" },
    ],
  },
];

export function extractKanjiDetails(text: string): KanjiItem[] {
  const seen = new Set<string>();
  const matches: KanjiItem[] = [];
  for (const char of text) {
    if (seen.has(char)) continue;
    const found = KANJI_LIST.find((item) => item.literal === char);
    if (found) {
      seen.add(char);
      matches.push(found);
    }
  }
  return matches;
}
