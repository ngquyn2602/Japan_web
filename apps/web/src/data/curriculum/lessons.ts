import type { JlptLevel } from "@/types";
import { LEVEL_OVERVIEWS } from "./overview";

export interface LessonGrammarLecture {
  id: string;
  pattern: string;
  formula: string;
  meaning: string;
  explanation: string;
  commonMistake?: string;
  examples: Array<{
    ja: string;
    reading: string;
    romaji: string;
    vi: string;
  }>;
}

export interface LessonVocabEntry {
  id: string;
  word: string;
  reading: string;
  romaji: string;
  hanViet?: string;
  meaning: string;
  mnemonic: string;
  relatedWords: string[];
  example: {
    ja: string;
    reading: string;
    vi: string;
  };
}

export interface LessonExercise {
  id: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface CurriculumLesson {
  id: string;
  level: JlptLevel;
  stageIndex: number;
  stageTitle: string;
  order: number;
  title: string;
  titleJa: string;
  durationMinutes: number;
  isSample: boolean;
  summary: string;
  beginnerGuide?: {
    title: string;
    points: string[];
  };
  grammarLectures: LessonGrammarLecture[];
  vocabulary: LessonVocabEntry[];
  kanjiLiterals: string[];
  relatedPracticeModes: Array<{ label: string; href: string }>;
  exercises: LessonExercise[];
}

export const CURRICULUM_LESSONS: CurriculumLesson[] = [
  // ================= N5 =================
  {
    id: "n5-1-1",
    level: "N5",
    stageIndex: 1,
    stageTitle: LEVEL_OVERVIEWS.N5.stages[0].title,
    order: 1,
    title: "Bài 1: Giới thiệu bản thân & Trợ từ は・です",
    titleJa: "自己紹介と「〜は〜です」",
    durationMinutes: 15,
    isSample: true,
    summary:
      "Làm quen trật tự câu cơ bản trong tiếng Nhật, cách nói tên, quốc tịch, nghề nghiệp và đặt câu hỏi lịch sự với か.",
    beginnerGuide: {
      title: "Hướng dẫn dành riêng cho người mới bắt đầu (N5)",
      points: [
        "1. Trật tự câu tiếng Nhật đặt động từ/từ kết thúc ở CUỐI câu (Chủ ngữ + Tân ngữ + Động từ/です), ngược với tiếng Việt.",
        "2. Chữ は đứng làm trợ từ đánh dấu chủ đề luôn đọc là 'wa' (không đọc 'ha').",
        "3. Chữ です (desu) đứng cuối câu giúp câu lịch sự, thường đọc nhẹ âm 'u' thành gần như 'đết-sự'.",
        "4. Để đổi thành câu hỏi, bạn KHÔNG cần đảo ngữ — chỉ cần thêm か (ka) vào cuối câu.",
      ],
    },
    grammarLectures: [
      {
        id: "g-n5-1-1a",
        pattern: "A は B です",
        formula: "Danh từ 1 + は (wa) + Danh từ 2 + です",
        meaning: "A là B (câu khẳng định lịch sự)",
        explanation:
          "は đánh dấu chủ đề câu đang nói tới. です đóng vai trò kết thúc câu lịch sự tương đương 'là' trong trường hợp giới thiệu danh từ.",
        commonMistake:
          "Người mới hay đọc trợ từ は là 'ha'. Hãy nhớ khi làm trợ từ chủ đề, は luôn đọc là 'wa'.",
        examples: [
          {
            ja: "私はミンです。",
            reading: "わたしはミンです。",
            romaji: "Watashi wa Min desu.",
            vi: "Tôi là Minh.",
          },
          {
            ja: "私はベトナム人です。",
            reading: "わたしはベトナムじんです。",
            romaji: "Watashi wa Betonamu-jin desu.",
            vi: "Tôi là người Việt Nam.",
          },
        ],
      },
      {
        id: "g-n5-1-1b",
        pattern: "A は B ではありません / ですか",
        formula: "Danh từ 1 + は + Danh từ 2 + ではありません (phủ định) / ですか (nghi vấn)",
        meaning: "A không phải là B / A có phải là B không?",
        explanation:
          "Trong giao tiếp hàng ngày lịch sự có thể dùng じゃありません; trong văn viết trang trọng dùng ではありません.",
        examples: [
          {
            ja: "私は先生ではありません。学生です。",
            reading: "わたしはせんせいではありません。がくせいです。",
            romaji: "Watashi wa sensei dewa arimasen. Gakusei desu.",
            vi: "Tôi không phải giáo viên. Tôi là học sinh.",
          },
          {
            ja: "あなたは学生ですか。",
            reading: "あなたはがくせいですか。",
            romaji: "Anata wa gakusei desu ka.",
            vi: "Bạn có phải là học sinh không?",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n5-1",
        word: "私",
        reading: "わたし",
        romaji: "watashi",
        hanViet: "TƯ",
        meaning: "Tôi (dùng chung lịch sự)",
        mnemonic: "TƯ (cá nhân riêng tư) — cách xưng 'tôi' an toàn nhất khi mới học.",
        relatedWords: ["あなた (bạn)", "私たち (chúng tôi)"],
        example: {
          ja: "私はランです。",
          reading: "わたしはランです。",
          vi: "Tôi là Lan.",
        },
      },
      {
        id: "v-n5-2",
        word: "学生",
        reading: "がくせい",
        romaji: "gakusei",
        hanViet: "HỌC SINH",
        meaning: "Học sinh, sinh viên",
        mnemonic: "HỌC (gaku) + SINH (sei) -> nghe gần giống âm Hán-Việt.",
        relatedWords: ["先生 (giáo viên)", "大学 (đại học)"],
        example: {
          ja: "ナムさんは大学の学生です。",
          reading: "ナムさんはだいがくのがくせいです。",
          vi: "Bạn Nam là sinh viên đại học.",
        },
      },
      {
        id: "v-n5-3",
        word: "先生",
        reading: "せんせい",
        romaji: "sensei",
        hanViet: "TIÊN SINH",
        meaning: "Thầy cô giáo, bác sĩ",
        mnemonic: "TIÊN (trước) + SINH (sinh ra) = người đi trước dẫn đường.",
        relatedWords: ["学生 (học sinh)", "日本語 (tiếng Nhật)"],
        example: {
          ja: "山田先生は日本語の先生です。",
          reading: "やまだせんせいはにほんごのせんせいです。",
          vi: "Thầy Yamada là giáo viên tiếng Nhật.",
        },
      },
      {
        id: "v-n5-4",
        word: "日本語",
        reading: "にほんご",
        romaji: "nihongo",
        hanViet: "NHẬT BẢN NGỮ",
        meaning: "Tiếng Nhật",
        mnemonic: "Thêm chữ 語 (Ngữ) sau tên quốc gia để thành ngôn ngữ: ベトナム語 (tiếng Việt).",
        relatedWords: ["日本 (Nhật Bản)", "ベトナム語 (tiếng Việt)"],
        example: {
          ja: "日本語は楽しいです。",
          reading: "にほんごはたのしいです。",
          vi: "Tiếng Nhật rất thú vị.",
        },
      },
    ],
    kanjiLiterals: ["日", "本", "語", "学", "生"],
    relatedPracticeModes: [
      { label: "Flashcard từ vựng N5", href: "/practice?mode=vocab-flashcard&level=N5" },
      { label: "Nghe chép chính tả N5", href: "/practice?mode=dictation&level=N5" },
    ],
    exercises: [
      {
        id: "ex-n5-1-1",
        prompt: "Chọn trợ từ đúng: 私（　）ベトナム人です。",
        options: ["は", "を", "に", "で"],
        answerIndex: 0,
        explanation: "は (đọc là wa) đánh dấu chủ đề của câu giới thiệu bản thân.",
      },
      {
        id: "ex-n5-1-2",
        prompt: "Câu nào hỏi lịch sự 'Anh Nam có phải là sinh viên không?'",
        options: [
          "ナムさんは学生ですか。",
          "ナムさんは学生を。",
          "ナムさんは学生ではありません。",
          "ナムさんですか学生は。",
        ],
        answerIndex: 0,
        explanation: "Thêm か vào cuối câu lịch sự です để tạo câu nghi vấn.",
      },
      {
        id: "ex-n5-1-3",
        prompt: "Nghĩa của từ 「先生 (せんせい)」 là gì?",
        options: ["Thầy cô giáo / người có chuyên môn", "Nhà ga", "Sách vở", "Thời gian"],
        answerIndex: 0,
        explanation: "先生 (TIÊN SINH) dùng để gọi giáo viên, bác sĩ hoặc người có chuyên môn.",
      },
    ],
  },
  {
    id: "n5-1-2",
    level: "N5",
    stageIndex: 1,
    stageTitle: LEVEL_OVERVIEWS.N5.stages[0].title,
    order: 2,
    title: "Bài 2: Chỉ định từ これ・それ・あれ & Sở hữu の",
    titleJa: "指示詞「これ・それ・あれ」と助詞「の」",
    durationMinutes: 15,
    isSample: false,
    summary: "Cách chỉ đồ vật theo khoảng cách và nối hai danh từ bằng trợ từ sở hữu の.",
    beginnerGuide: {
      title: "Mẹo nhớ khoảng cách コ・ソ・ア",
      points: [
        "こ (ko): vật ở gần người nói.",
        "そ (so): vật ở gần người nghe.",
        "あ (a): vật ở xa cả hai người.",
      ],
    },
    grammarLectures: [
      {
        id: "g-n5-1-2a",
        pattern: "これは N1 の N2 です",
        formula: "これ / それ / あれ + は + Danh từ + です",
        meaning: "Đây/Đó/Kia là...",
        explanation: "これ đứng một mình làm đại từ; nếu đi kèm danh từ phía sau phải dùng この + Danh từ.",
        examples: [
          {
            ja: "これは私の日本語の本です。",
            reading: "これはわたしのにほんごのほんです。",
            romaji: "Kore wa watashi no nihongo no hon desu.",
            vi: "Đây là quyển sách tiếng Nhật của tôi.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n5-5",
        word: "本",
        reading: "ほん",
        romaji: "hon",
        hanViet: "BẢN",
        meaning: "Quyển sách",
        mnemonic: "BẢN sách gốc — âm đọc 'hon'.",
        relatedWords: ["本屋 (hiệu sách)", "日本語 (tiếng Nhật)"],
        example: { ja: "それは誰の本ですか。", reading: "それはだれのほんですか。", vi: "Đó là sách của ai vậy?" },
      },
    ],
    kanjiLiterals: ["本", "日"],
    relatedPracticeModes: [{ label: "Điền khuyết N5", href: "/practice?mode=grammar-cloze&level=N5" }],
    exercises: [
      {
        id: "ex-n5-1-2a",
        prompt: "Để nói 'sách của tôi', chọn cụm đúng:",
        options: ["私の本", "私は本", "私を本", "私に本"],
        answerIndex: 0,
        explanation: "Trợ từ の nối hai danh từ để chỉ sở hữu hoặc thuộc về.",
      },
    ],
  },
  {
    id: "n5-2-1",
    level: "N5",
    stageIndex: 2,
    stageTitle: LEVEL_OVERVIEWS.N5.stages[1].title,
    order: 3,
    title: "Bài 3: Động từ thì hiện tại ～ます & Trợ từ を・に",
    titleJa: "動詞の「〜ます」と目的語の「を」",
    durationMinutes: 18,
    isSample: false,
    summary: "Chia động từ lịch sự thể ます, diễn tả giờ giấc thức dậy, học tập và ăn uống.",
    grammarLectures: [
      {
        id: "g-n5-2-1a",
        pattern: "Danh từ + を + Động từます",
        formula: "Thời gian + に + Tân ngữ + を + Động từます",
        meaning: "Làm gì đó vào lúc mấy giờ",
        explanation: "Trợ từ に gắn vào mốc thời gian cụ thể (6 giờ, thứ Hai), không gắn vào 毎日 (mỗi ngày) hay 今日 (hôm nay).",
        examples: [
          {
            ja: "毎朝七時にパンを食べます。",
            reading: "まいあさしちじにパンをたべます。",
            romaji: "Maiasa shichi-ji ni pan o tabemasu.",
            vi: "Mỗi sáng tôi ăn bánh mì lúc 7 giờ.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n5-6",
        word: "毎日",
        reading: "まいにち",
        romaji: "mainichi",
        hanViet: "MỖI NHẬT",
        meaning: "Mỗi ngày",
        mnemonic: "MỖI (mai) + NHẬT (nichi) = hằng ngày.",
        relatedWords: ["毎朝 (mỗi sáng)", "時間 (thời gian)"],
        example: { ja: "毎日勉強します。", reading: "まいにちべんきょうします。", vi: "Mỗi ngày tôi đều học." },
      },
    ],
    kanjiLiterals: ["時", "間", "日"],
    relatedPracticeModes: [{ label: "Sắp xếp câu N5", href: "/practice?mode=sentence-builder&level=N5" }],
    exercises: [
      {
        id: "ex-n5-2-1a",
        prompt: "Chọn câu đúng cho 'Tôi học lúc 8 giờ':",
        options: [
          "八時に勉強します。",
          "八時を勉強します。",
          "毎日時に勉強します。",
          "八時は勉強を。",
        ],
        answerIndex: 0,
        explanation: "Mốc thời gian cụ thể (八時) đi với trợ từ に.",
      },
    ],
  },
  {
    id: "n5-2-2",
    level: "N5",
    stageIndex: 2,
    stageTitle: LEVEL_OVERVIEWS.N5.stages[1].title,
    order: 4,
    title: "Bài 4: Di chuyển với へ・で & Địa điểm",
    titleJa: "移動の「へ」と交通手段の「で」",
    durationMinutes: 16,
    isSample: false,
    summary: "Nói đi đến nhà ga, trường học bằng phương tiện gì và với ai.",
    grammarLectures: [
      {
        id: "g-n5-2-2a",
        pattern: "Phương tiện + で + Địa điểm + へ 行きます",
        formula: "Phương tiện + で + Địa điểm + へ/に + 行きます・来ます",
        meaning: "Đi/đến địa điểm nào đó bằng phương tiện gì",
        explanation: "Trợ từ へ đọc là 'e', chỉ phương hướng di chuyển; で chỉ phương tiện hoặc nơi hành động diễn ra.",
        examples: [
          {
            ja: "電車で駅へ行きます。",
            reading: "でんしゃでえきへいきます。",
            romaji: "Densha de eki e ikimasu.",
            vi: "Tôi đi đến nhà ga bằng tàu điện.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n5-7",
        word: "駅",
        reading: "えき",
        romaji: "eki",
        hanViet: "DỊCH",
        meaning: "Nhà ga",
        mnemonic: "Ga tàu nơi dừng chân.",
        relatedWords: ["電車 (tàu điện)", "駅前 (trước ga)"],
        example: { ja: "駅はどこですか。", reading: "えきはどこですか。", vi: "Nhà ga ở đâu vậy?" },
      },
    ],
    kanjiLiterals: ["駅"],
    relatedPracticeModes: [{ label: "Nghe hiểu N5", href: "/practice?mode=listening-quiz&level=N5" }],
    exercises: [
      {
        id: "ex-n5-2-2a",
        prompt: "Điền trợ từ phương tiện: バス（　）会社へ行きます。",
        options: ["で", "を", "へ", "は"],
        answerIndex: 0,
        explanation: "Trợ từ で đứng sau phương tiện giao thông.",
      },
    ],
  },
  {
    id: "n5-3-1",
    level: "N5",
    stageIndex: 3,
    stageTitle: LEVEL_OVERVIEWS.N5.stages[2].title,
    order: 5,
    title: "Bài 5: Tính từ đuôi い & Tính từ đuôi な",
    titleJa: "い形容詞と な形容詞",
    durationMinutes: 18,
    isSample: false,
    summary: "Cách chia khẳng định, phủ định và bổ nghĩa cho danh từ của hai nhóm tính từ.",
    grammarLectures: [
      {
        id: "g-n5-3-1a",
        pattern: "Tính từ い vs Tính từ な",
        formula: "A-い -> A-くないです / A-な -> A ではありません",
        meaning: "Miêu tả tính chất, cảm xúc",
        explanation: "Tính từ な giữ な khi đứng trước danh từ (きれいな花), nhưng bỏ な trước です (きれいです).",
        examples: [
          {
            ja: "この部屋は静かです。",
            reading: "このへやはしずかです。",
            romaji: "Kono heya wa shizuka desu.",
            vi: "Căn phòng này yên tĩnh.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n5-8",
        word: "時間",
        reading: "じかん",
        romaji: "jikan",
        hanViet: "THỜI GIAN",
        meaning: "Thời gian",
        mnemonic: "THỜI (ji) + GIAN (kan).",
        relatedWords: ["時計 (đồng hồ)", "毎日 (mỗi ngày)"],
        example: { ja: "時間がありません。", reading: "じかんがありません。", vi: "Tôi không có thời gian." },
      },
    ],
    kanjiLiterals: ["時", "間"],
    relatedPracticeModes: [{ label: "Nhớ nghĩa từ vựng N5", href: "/practice?mode=vocab-meaning&level=N5" }],
    exercises: [
      {
        id: "ex-n5-3-1a",
        prompt: "Dạng phủ định của 高い (đắt/cao) là:",
        options: ["高くないです", "高いではありません", "高なないです", "高いじゃない"],
        answerIndex: 0,
        explanation: "Tính từ đuôi い bỏ い thêm くないです.",
      },
    ],
  },
  {
    id: "n5-3-2",
    level: "N5",
    stageIndex: 3,
    stageTitle: LEVEL_OVERVIEWS.N5.stages[2].title,
    order: 6,
    title: "Bài 6: Rủ rê lịch sự ～ませんか & Quá khứ ～ました",
    titleJa: "お誘い「〜ませんか」と過去形「〜ました」",
    durationMinutes: 16,
    isSample: false,
    summary: "Mời bạn bè đi ăn/xem phim lịch sự và kể lại hoạt động cuối tuần vừa qua.",
    grammarLectures: [
      {
        id: "g-n5-3-2a",
        pattern: "Vませんか / Vましょう",
        formula: "Động từ bỏ ます + ませんか (rủ rê) / ましょう (cùng làm nhé)",
        meaning: "Bạn cùng... với tôi nhé?",
        explanation: "～ませんか nhẹ nhàng hỏi ý kiến đối phương, rất lịch sự khi mời hẹn.",
        examples: [
          {
            ja: "日曜日、一緒に映画を見ませんか。",
            reading: "にちようび、いっしょにえいがをみませんか。",
            romaji: "Nichiyōbi, issho ni eiga o mimasen ka.",
            vi: "Chủ nhật bạn đi xem phim cùng mình nhé?",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n5-9",
        word: "映画",
        reading: "えいが",
        romaji: "eiga",
        hanViet: "ẢNH HỌA",
        meaning: "Bộ phim",
        mnemonic: "Bức ảnh chuyển động = điện ảnh.",
        relatedWords: ["映画館 (rạp chiếu phim)"],
        example: { ja: "昨日映画を見ました。", reading: "きのうえいがをみました。", vi: "Hôm qua tôi đã xem phim." },
      },
    ],
    kanjiLiterals: ["日"],
    relatedPracticeModes: [{ label: "Shadowing N5", href: "/practice?mode=shadowing&level=N5" }],
    exercises: [
      {
        id: "ex-n5-3-2a",
        prompt: "Để rủ đồng nghiệp cùng uống cà phê, câu nào tự nhiên nhất?",
        options: [
          "コーヒーを飲みませんか。",
          "コーヒーを飲みましたか。",
          "コーヒーを飲みますか。",
          "コーヒーを飲め。",
        ],
        answerIndex: 0,
        explanation: "～ませんか dùng để rủ rê lịch sự.",
      },
    ],
  },

  // ================= N4 =================
  {
    id: "n4-1-1",
    level: "N4",
    stageIndex: 1,
    stageTitle: LEVEL_OVERVIEWS.N4.stages[0].title,
    order: 1,
    title: "Bài 1: Thể て & Yêu cầu lịch sự ～てください",
    titleJa: "て形と「〜てください」",
    durationMinutes: 18,
    isSample: true,
    summary:
      "Nắm vững quy tắc chia thể て của cả 3 nhóm động từ để nối câu, nhờ vả và mô tả trạng thái đang diễn ra.",
    grammarLectures: [
      {
        id: "g-n4-1-1a",
        pattern: "Vて + ください / Vて + います",
        formula: "Động từ thể て + ください (Hãy làm...)",
        meaning: "Nhờ vả, hướng dẫn lịch sự hoặc nối liên tiếp hành động",
        explanation:
          "Nhóm I nhớ theo nhóm âm cuối: う・つ・る → って; む・ぶ・ぬ → んで; く → いて; ぐ → いで; す → して. Ngoại lệ 行く → 行って.",
        commonMistake: "Hay nhầm 行く thành 行いて. Đúng phải là 行って.",
        examples: [
          {
            ja: "ここに名前を書いてください。",
            reading: "ここになまえをかいてください。",
            romaji: "Koko ni namae o kaite kudasai.",
            vi: "Hãy viết tên vào đây giúp tôi.",
          },
          {
            ja: "今、駅で友達を待っています。",
            reading: "いま、えきでともだちをまっています。",
            romaji: "Ima, eki de tomodachi o matte imasu.",
            vi: "Bây giờ tôi đang đợi bạn ở nhà ga.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n4-1",
        word: "約束",
        reading: "やくそく",
        romaji: "yakusoku",
        hanViet: "ƯỚC THÚC",
        meaning: "Lời hứa, cuộc hẹn",
        mnemonic: "ƯỚC (yaku) + THÚC (soku) = hẹn ước gắn kết.",
        relatedWords: ["予約 (đặt trước)"],
        example: {
          ja: "約束を守ってください。",
          reading: "やくそくをまもってください。",
          vi: "Hãy giữ lời hứa nhé.",
        },
      },
      {
        id: "v-n4-2",
        word: "準備",
        reading: "じゅんび",
        romaji: "junbi",
        hanViet: "CHUẨN BỊ",
        meaning: "Chuẩn bị",
        mnemonic: "CHUẨN BỊ -> junbi rất dễ nhớ.",
        relatedWords: ["用意 (sửa soạn)"],
        example: {
          ja: "出かける前に準備してください。",
          reading: "でかけるまえにじゅんびしてください。",
          vi: "Hãy chuẩn bị trước khi ra ngoài.",
        },
      },
    ],
    kanjiLiterals: ["約", "仕", "事"],
    relatedPracticeModes: [
      { label: "Flashcard N4", href: "/practice?mode=vocab-flashcard&level=N4" },
      { label: "Trắc nghiệm ngữ pháp N4", href: "/practice?mode=grammar-quiz&level=N4" },
    ],
    exercises: [
      {
        id: "ex-n4-1-1a",
        prompt: "Thể て của động từ 書く (viết) là:",
        options: ["書いて", "書って", "書んで", "書して"],
        answerIndex: 0,
        explanation: "Động từ nhóm I kết thúc bằng く đổi thành いて.",
      },
      {
        id: "ex-n4-1-1b",
        prompt: "Thể て của ngoại lệ 行く (đi) là:",
        options: ["行って", "行いて", "行んで", "行して"],
        answerIndex: 0,
        explanation: "行く là ngoại lệ của nhóm I: 行く -> 行って.",
      },
    ],
  },
  {
    id: "n4-1-2",
    level: "N4",
    stageIndex: 1,
    stageTitle: LEVEL_OVERVIEWS.N4.stages[0].title,
    order: 2,
    title: "Bài 2: Xin phép ～てもいいですか & Cấm đoán ～てはいけません",
    titleJa: "許可「〜てもいいですか」と禁止「〜てはいけません」",
    durationMinutes: 16,
    isSample: false,
    summary: "Hỏi xin phép nơi công cộng, văn phòng và hiểu các quy định cấm đoán.",
    grammarLectures: [
      {
        id: "g-n4-1-2a",
        pattern: "Vてもいいですか / Vてはいけません",
        formula: "Động từ thể て + もいいですか / はいけません",
        meaning: "Tôi làm... có được không? / Không được phép làm...",
        explanation: "Trong giao tiếp thân mật hơn ở lớp học/công ty có thể nghe てはだめですよ.",
        examples: [
          {
            ja: "ここで写真を撮ってもいいですか。",
            reading: "ここでしゃしんをとってもいいですか。",
            romaji: "Koko de shashin o totte mo ii desu ka.",
            vi: "Tôi chụp ảnh ở đây có được không?",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n4-3",
        word: "仕事",
        reading: "しごと",
        romaji: "shigoto",
        hanViet: "SĨ SỰ",
        meaning: "Công việc",
        mnemonic: "SĨ (shi) + SỰ (koto -> goto).",
        relatedWords: ["会社 (công ty)"],
        example: { ja: "仕事が終わりました。", reading: "しごとがおわりました。", vi: "Công việc đã xong." },
      },
    ],
    kanjiLiterals: ["仕", "事"],
    relatedPracticeModes: [{ label: "Điền khuyết N4", href: "/practice?mode=grammar-cloze&level=N4" }],
    exercises: [
      {
        id: "ex-n4-1-2a",
        prompt: "Chọn mẫu đúng để nói 'Không được hút thuốc ở đây':",
        options: ["ここでたばこを吸ってはいけません。", "ここでたばこを吸ってもいいです。", "ここでたばこを吸ってください。", "ここでたばこを吸うことです。"],
        answerIndex: 0,
        explanation: "Vてはいけません diễn tả sự cấm đoán.",
      },
    ],
  },
  {
    id: "n4-2-1",
    level: "N4",
    stageIndex: 2,
    stageTitle: LEVEL_OVERVIEWS.N4.stages[1].title,
    order: 3,
    title: "Bài 3: Năng lực với ～ことができる & Thể khả năng",
    titleJa: "可能表現「〜ことができる」",
    durationMinutes: 18,
    isSample: false,
    summary: "Diễn đạt bạn có thể làm việc gì, biết nói ngoại ngữ hoặc sử dụng công cụ.",
    grammarLectures: [
      {
        id: "g-n4-2-1a",
        pattern: "Vる + ことができる",
        formula: "Động từ thể từ điển + ことができます",
        meaning: "Có thể làm...",
        explanation: "Khi dùng thể khả năng trực tiếp (話せる, 書ける), trợ từ tân ngữ を thường đổi thành が.",
        examples: [
          {
            ja: "簡単な日本語を読むことができます。",
            reading: "かんたんなにほんごをよむことができます。",
            romaji: "Kantan na nihongo o yomu koto ga dekimasu.",
            vi: "Tôi có thể đọc tiếng Nhật đơn giản.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n4-4",
        word: "勉強",
        reading: "べんきょう",
        romaji: "benkyō",
        hanViet: "MIỄN CƯỠNG",
        meaning: "Học tập",
        mnemonic: "MIỄN (ben) + CƯỠNG (kyō) — cố gắng rèn luyện.",
        relatedWords: ["復習 (ôn tập)"],
        example: { ja: "毎日勉強できます。", reading: "まいにちべんきょうできます。", vi: "Tôi có thể học mỗi ngày." },
      },
    ],
    kanjiLiterals: ["勉"],
    relatedPracticeModes: [{ label: "Sắp xếp câu N4", href: "/practice?mode=sentence-builder&level=N4" }],
    exercises: [
      {
        id: "ex-n4-2-1a",
        prompt: "Điền vào chỗ trống: ひらがなを書く（　）ができます。",
        options: ["こと", "もの", "とき", "よう"],
        answerIndex: 0,
        explanation: "Danh từ hóa động từ bằng こと để đi với ができます.",
      },
    ],
  },
  {
    id: "n4-2-2",
    level: "N4",
    stageIndex: 2,
    stageTitle: LEVEL_OVERVIEWS.N4.stages[1].title,
    order: 4,
    title: "Bài 4: Kinh nghiệm ～たことがある & Liệt kê ～たり～たり",
    titleJa: "経験「〜たことがある」",
    durationMinutes: 17,
    isSample: false,
    summary: "Kể về những trải nghiệm từng có trong đời và liệt kê nhiều hoạt động.",
    grammarLectures: [
      {
        id: "g-n4-2-2a",
        pattern: "Vた + ことがある",
        formula: "Động từ thể た + ことがあります",
        meaning: "Đã từng làm...",
        explanation: "Khác với もう〜ました (vừa mới làm gần đây), ～たことがある nhấn mạnh trải nghiệm tích lũy trong quá khứ.",
        examples: [
          {
            ja: "日本へ行ったことがあります。",
            reading: "にほんへいったことがあります。",
            romaji: "Nihon e itta koto ga arimasu.",
            vi: "Tôi đã từng đi Nhật Bản.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n4-5",
        word: "経験",
        reading: "けいけん",
        romaji: "keiken",
        hanViet: "KINH NGHIỆM",
        meaning: "Kinh nghiệm",
        mnemonic: "KINH (kei) + NGHIỆM (ken).",
        relatedWords: ["試験 (kỳ thi)"],
        example: { ja: "いい経験になりました。", reading: "いいけいけんになりました。", vi: "Đó đã trở thành một trải nghiệm tốt." },
      },
    ],
    kanjiLiterals: ["経", "験"],
    relatedPracticeModes: [{ label: "Nghe chép chính tả N4", href: "/practice?mode=dictation&level=N4" }],
    exercises: [
      {
        id: "ex-n4-2-2a",
        prompt: "Để nói 'Tôi chưa từng ăn món này', chọn câu đúng:",
        options: [
          "この料理を食べたことがありません。",
          "この料理を食べることがありません。",
          "この料理を食べています。",
          "この料理を食べたいです。",
        ],
        answerIndex: 0,
        explanation: "Dùng thể た + ことがありません.",
      },
    ],
  },
  {
    id: "n4-3-1",
    level: "N4",
    stageIndex: 3,
    stageTitle: LEVEL_OVERVIEWS.N4.stages[2].title,
    order: 5,
    title: "Bài 5: Cho và nhận あげる・もらう・くれる",
    titleJa: "授受表現「あげる・もらう・くれる」",
    durationMinutes: 20,
    isSample: false,
    summary: "Phân biệt chính xác chiều cho và nhận trong giao tiếp tiếng Nhật.",
    grammarLectures: [
      {
        id: "g-n4-3-1a",
        pattern: "あげる vs くれる vs もらう",
        formula: "Người nhận に + あげる / Người cho から・に + もらう / (Ai đó) が + くれる",
        meaning: "Tặng cho / Nhận được / Ai đó tặng cho mình",
        explanation: "Khi người khác tặng cho BẠN (hoặc gia đình bạn), luôn dùng くれる thay vì あげる.",
        examples: [
          {
            ja: "友達が誕生日にプレゼントをくれました。",
            reading: "ともだちがたんじょうびにプレゼントをくれました。",
            romaji: "Tomodachi ga tanjōbi ni purezento o kuremashita.",
            vi: "Bạn tôi đã tặng quà cho tôi vào dịp sinh nhật.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n4-6",
        word: "誕生日",
        reading: "たんじょうび",
        romaji: "tanjōbi",
        hanViet: "ĐẢN SINH NHẬT",
        meaning: "Ngày sinh nhật",
        mnemonic: "ĐẢN SINH (ra đời) + NHẬT (ngày).",
        relatedWords: ["毎日 (mỗi ngày)"],
        example: { ja: "明日は母の誕生日です。", reading: "あしたはははのたんじょうびです。", vi: "Ngày mai là sinh nhật mẹ tôi." },
      },
    ],
    kanjiLiterals: ["生", "日"],
    relatedPracticeModes: [{ label: "Nhận diện Hán tự N4", href: "/practice?mode=kanji-recognition&level=N4" }],
    exercises: [
      {
        id: "ex-n4-3-1a",
        prompt: "Thầy giáo cho tôi quyển sách: 先生は私に本を（　）。",
        options: ["くれました", "あげました", "もらいました", "しました"],
        answerIndex: 0,
        explanation: "Chủ ngữ là thầy giáo và người nhận là tôi (私) nên dùng くれました.",
      },
    ],
  },
  {
    id: "n4-3-2",
    level: "N4",
    stageIndex: 3,
    stageTitle: LEVEL_OVERVIEWS.N4.stages[2].title,
    order: 6,
    title: "Bài 6: Dự định ～つもりです & Điều kiện ～たら",
    titleJa: "意志「〜つもり」と条件「〜たら」",
    durationMinutes: 18,
    isSample: false,
    summary: "Nói về kế hoạch tương lai và đặt câu điều kiện tự nhiên.",
    grammarLectures: [
      {
        id: "g-n4-3-2a",
        pattern: "Vる / Vない + つもりです",
        formula: "Động từ thể từ điển / ない + つもりです",
        meaning: "Dự định làm / dự định không làm...",
        explanation: "Thể hiện ý định cá nhân đã cân nhắc từ trước.",
        examples: [
          {
            ja: "来年、日本へ留学するつもりです。",
            reading: "らいねん、にほんへりゅうがくするつもりです。",
            romaji: "Rainen, Nihon e ryūgaku suru tsumori desu.",
            vi: "Năm sau tôi dự định đi du học Nhật Bản.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n4-7",
        word: "試験",
        reading: "しけん",
        romaji: "shiken",
        hanViet: "THÍ NGHIỆM",
        meaning: "Kỳ thi, bài kiểm tra",
        mnemonic: "THÍ (shi) + NGHIỆM (ken) = kỳ thi kiểm tra năng lực.",
        relatedWords: ["経験 (kinh nghiệm)"],
        example: { ja: "N4の試験を受けるつもりです。", reading: "エヌよんのしけんをうけるつもりです。", vi: "Tôi dự định thi N4." },
      },
    ],
    kanjiLiterals: ["験"],
    relatedPracticeModes: [{ label: "Shadowing N4", href: "/practice?mode=shadowing&level=N4" }],
    exercises: [
      {
        id: "ex-n4-3-2a",
        prompt: "Chọn cấu trúc đúng: N4に合格（　）、N3を勉強します。",
        options: ["したら", "して", "するから", "したつもり"],
        answerIndex: 0,
        explanation: "Vたら diễn tả điều kiện 'nếu/sau khi đỗ N4 thì...'.",
      },
    ],
  },

  // ================= N3 =================
  {
    id: "n3-1-1",
    level: "N3",
    stageIndex: 1,
    stageTitle: LEVEL_OVERVIEWS.N3.stages[0].title,
    order: 1,
    title: "Bài 1: Thói quen chủ động ～ようにする & Biến đổi ～ようになる",
    titleJa: "習慣「〜ようにする」と変化「〜ようになる」",
    durationMinutes: 20,
    isSample: true,
    summary:
      "Phân biệt mẫu câu diễn tả sự nỗ lực tạo thói quen với sự thay đổi năng lực/trạng thái tự nhiên ở trình độ trung cấp N3.",
    grammarLectures: [
      {
        id: "g-n3-1-1a",
        pattern: "Vる / Vない + ようにする",
        formula: "Động từ thể từ điển / ない + ようにしています",
        meaning: "Cố gắng làm / tập thói quen làm (hoặc tránh làm) gì đó",
        explanation:
          "ようにする nhấn mạnh ý chí chủ động của người nói. Khi chia thành ようにしています thì diễn tả thói quen đang duy trì hằng ngày.",
        commonMistake:
          "Hay nhầm với ～ことにする (quyết định dứt khoát một lần). ～ようにする nhấn mạnh quá trình rèn thói quen.",
        examples: [
          {
            ja: "健康のために、毎日歩くようにしています。",
            reading: "けんこうのために、まいにちあるくようにしています。",
            romaji: "Kenkō no tame ni, mainichi aruku yō ni shite imasu.",
            vi: "Vì sức khỏe, tôi cố gắng đi bộ mỗi ngày.",
          },
        ],
      },
      {
        id: "g-n3-1-1b",
        pattern: "Vる / Vない + ようになる",
        formula: "Động từ thể khả năng / từ điển + ようになりました",
        meaning: "Đã trở nên có thể / bắt đầu...",
        explanation:
          "Diễn tả sự chuyển biến từ chưa làm được sang làm được (ví dụ sau quá trình luyện tập tiếng Nhật).",
        examples: [
          {
            ja: "日本語のニュースが少し読めるようになりました。",
            reading: "にほんごのニュースがすこしよめるようになりました。",
            romaji: "Nihongo no nyūsu ga sukoshi yomeru yō ni narimashita.",
            vi: "Tôi đã có thể đọc được một chút tin tức tiếng Nhật rồi.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n3-1",
        word: "調査",
        reading: "ちょうさ",
        romaji: "chōsa",
        hanViet: "ĐIỀU TRA",
        meaning: "Điều tra, khảo sát",
        mnemonic: "ĐIỀU (chō) + TRA (sa) -> ghép âm Hán-Việt trực tiếp.",
        relatedWords: ["調べる (tra cứu)", "検査 (kiểm tra)"],
        example: {
          ja: "原因を詳しく調査しています。",
          reading: "げんいんをくわしくちょうさしています。",
          vi: "Đang điều tra kỹ nguyên nhân.",
        },
      },
      {
        id: "v-n3-2",
        word: "予定",
        reading: "よてい",
        romaji: "yotei",
        hanViet: "DỰ ĐỊNH",
        meaning: "Kế hoạch, lịch trình dự kiến",
        mnemonic: "DỰ (yo) + ĐỊNH (tei) = điều định sẵn trước.",
        relatedWords: ["変更 (thay đổi)", "連絡 (liên lạc)"],
        example: {
          ja: "予定を変更する場合は早めに連絡します。",
          reading: "よていをへんこうするばあいははやめにれんらくします。",
          vi: "Nếu thay đổi lịch trình tôi sẽ liên lạc sớm.",
        },
      },
    ],
    kanjiLiterals: ["調", "査", "予", "変", "連"],
    relatedPracticeModes: [
      { label: "Rèn đọc N3 có giờ", href: "/practice?mode=timed-reading&level=N3" },
      { label: "Trắc nghiệm ngữ pháp N3", href: "/practice?mode=grammar-quiz&level=N3" },
    ],
    exercises: [
      {
        id: "ex-n3-1-1a",
        prompt: "Chọn câu đúng với nghĩa 'Tôi cố gắng ngủ sớm mỗi tối':",
        options: [
          "毎晩早く寝るようにしています。",
          "毎晩早く寝るようになります。",
          "毎晩早く寝たことがあります。",
          "毎晩早く寝てはいけません。",
        ],
        answerIndex: 0,
        explanation: "Chủ động rèn thói quen hằng ngày dùng ～ようにしています.",
      },
      {
        id: "ex-n3-1-1b",
        prompt: "Diễn tả kết quả 'Sau 6 tháng học, tôi đã đọc được Hán tự':",
        options: [
          "漢字が読めるようになりました。",
          "漢字が読めるようにしました。",
          "漢字を読んではいけません。",
          "漢字を読むつもりです。",
        ],
        answerIndex: 0,
        explanation: "Sự thay đổi năng lực từ không sang có dùng ～ようになりました.",
      },
    ],
  },
  {
    id: "n3-1-2",
    level: "N3",
    stageIndex: 1,
    stageTitle: LEVEL_OVERVIEWS.N3.stages[0].title,
    order: 2,
    title: "Bài 2: Diễn tả nguyên nhân trang trọng ～ため(に) & ～おかげで",
    titleJa: "原因・理由「〜ため」「〜おかげで」",
    durationMinutes: 18,
    isSample: false,
    summary: "Phân biệt lý do tích cực (おかげで), tiêu cực (せいで) và lý do khách quan (ため).",
    grammarLectures: [
      {
        id: "g-n3-1-2a",
        pattern: "～おかげで vs ～せいで",
        formula: "Thể thông thường + おかげで (nhờ có) / せいで (tại vì)",
        meaning: "Nhờ có... (kết quả tốt) / Tại vì... (kết quả xấu)",
        explanation: "Không dùng おかげで cho sự cố tiêu cực như trễ tàu hay hỏng máy.",
        examples: [
          {
            ja: "先生のおかげで、日本語が上達しました。",
            reading: "せんせいのおかげで、にほんごがじょうたつしました。",
            romaji: "Sensei no okage de, Nihongo ga jōtatsu shimashita.",
            vi: "Nhờ có thầy cô mà tiếng Nhật của tôi đã tiến bộ.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n3-3",
        word: "予算",
        reading: "よさん",
        romaji: "yosan",
        hanViet: "DỰ TOÁN",
        meaning: "Ngân sách",
        mnemonic: "DỰ (yo) + TOÁN (san).",
        relatedWords: ["予定 (dự định)"],
        example: { ja: "予算内で計画を進めます。", reading: "よさんないでけいかくをすすめます。", vi: "Triển khai kế hoạch trong phạm vi ngân sách." },
      },
    ],
    kanjiLiterals: ["予", "算"],
    relatedPracticeModes: [{ label: "Điền khuyết N3", href: "/practice?mode=grammar-cloze&level=N3" }],
    exercises: [
      {
        id: "ex-n3-1-2a",
        prompt: "Do tàu trễ nên tôi đến muộn: 電車の遅延の（　）遅刻した。",
        options: ["せいで", "おかげで", "ように", "ながら"],
        answerIndex: 0,
        explanation: "Kết quả xấu (đến muộn) dùng ～せいで.",
      },
    ],
  },
  {
    id: "n3-2-1",
    level: "N3",
    stageIndex: 2,
    stageTitle: LEVEL_OVERVIEWS.N3.stages[1].title,
    order: 3,
    title: "Bài 3: Thể bị động ～られる trong tin tức & công việc",
    titleJa: "受身形「〜られる」",
    durationMinutes: 20,
    isSample: false,
    summary: "Đọc hiểu câu bị động phổ biến trong thông báo, bài báo và giao tiếp công sở.",
    grammarLectures: [
      {
        id: "g-n3-2-1a",
        pattern: "Chủ thể bị tác động は/が + Người tác động に + Vられる",
        formula: "Nhóm I: u -> aれる | Nhóm II: る -> られる | する -> される | 来る -> こられる",
        meaning: "Được / Bị làm gì đó",
        explanation: "Trong báo chí Nhật Bản, thể bị động thường dùng để giữ sắc thái khách quan (ví dụ: 注目されている = đang được chú ý).",
        examples: [
          {
            ja: "新しい技術がどう使われるか注目されている。",
            reading: "あたらしいぎじゅつがどうつかわれるかちゅうもくされている。",
            romaji: "Atarashii gijutsu ga dō tsukawareru ka chūmoku sarete iru.",
            vi: "Việc công nghệ mới sẽ được sử dụng ra sao đang được chú ý.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n3-4",
        word: "変更",
        reading: "へんこう",
        romaji: "henkō",
        hanViet: "BIẾN CANH",
        meaning: "Thay đổi lịch, kế hoạch",
        mnemonic: "BIẾN (thay đổi) + CANH (đổi mới).",
        relatedWords: ["連絡 (liên lạc)"],
        example: { ja: "日程が変更されました。", reading: "にっていがへんこうされました。", vi: "Lịch trình đã được thay đổi." },
      },
    ],
    kanjiLiterals: ["変"],
    relatedPracticeModes: [{ label: "Đọc bài báo N3", href: "/read" }],
    exercises: [
      {
        id: "ex-n3-2-1a",
        prompt: "Thể bị động của 導入する (áp dụng) là:",
        options: ["導入される", "導入させる", "導入できる", "導入したい"],
        answerIndex: 0,
        explanation: "Động từ nhóm III する đổi thành される ở thể bị động.",
      },
    ],
  },
  {
    id: "n3-2-2",
    level: "N3",
    stageIndex: 2,
    stageTitle: LEVEL_OVERVIEWS.N3.stages[1].title,
    order: 4,
    title: "Bài 4: Thể sai khiến ～させる & Xin phép lịch sự ～させていただく",
    titleJa: "使役形と「〜させていただく」",
    durationMinutes: 19,
    isSample: false,
    summary: "Cách dùng mẫu câu khiêm nhường lịch sự trong email thông báo lịch họp và công việc.",
    grammarLectures: [
      {
        id: "g-n3-2-2a",
        pattern: "V(sai khiến)て + いただきます",
        formula: "Động từ thể sai khiến て + いただきます",
        meaning: "Xin phép được làm... (cách nói rất lịch sự trong công việc)",
        explanation: "Thường gặp trong email Nhật Bản: 変更させていただきます (Tôi xin phép được thay đổi...).",
        examples: [
          {
            ja: "会議の時間を十五時に変更させていただきます。",
            reading: "かいぎのじかんをじゅうごじにへんこうさせていただきます。",
            romaji: "Kaigi no jikan o jūgo-ji ni henkō sasete itadakimasu.",
            vi: "Tôi xin phép được đổi giờ họp sang 15 giờ.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n3-5",
        word: "連絡",
        reading: "れんらく",
        romaji: "renraku",
        hanViet: "LIÊN LẠC",
        meaning: "Liên lạc, báo tin",
        mnemonic: "LIÊN LẠC -> renraku.",
        relatedWords: ["予定 (dự định)"],
        example: { ja: "明日までにご連絡ください。", reading: "あしたまでにごれんらくください。", vi: "Vui lòng liên lạc trước ngày mai." },
      },
    ],
    kanjiLiterals: ["連"],
    relatedPracticeModes: [{ label: "Hội thoại N3", href: "/speak" }],
    exercises: [
      {
        id: "ex-n3-2-2a",
        prompt: "Trong email công việc, cách nói 'Tôi xin phép được giải thích' là:",
        options: [
          "説明させていただきます。",
          "説明させます。",
          "説明してください。",
          "説明してしまいます。",
        ],
        answerIndex: 0,
        explanation: "～させていただきます là mẫu lịch sự chuẩn mực trong email kinh doanh.",
      },
    ],
  },
  {
    id: "n3-3-1",
    level: "N3",
    stageIndex: 3,
    stageTitle: LEVEL_OVERVIEWS.N3.stages[2].title,
    order: 5,
    title: "Bài 5: Liên kết lập luận ～一方(で)・～にもかかわらず",
    titleJa: "逆接と対比「〜一方で・〜にとって」",
    durationMinutes: 20,
    isSample: false,
    summary: "Đọc hiểu quan điểm đối lập của tác giả trong văn bản trung văn JLPT N3.",
    grammarLectures: [
      {
        id: "g-n3-3-1a",
        pattern: "A の一方で、B / ～にとって",
        formula: "Thể thông thường + 一方で / Danh từ + にとって",
        meaning: "Mặt này thì A, mặt khác thì B / Đối với ai đó",
        explanation: "Khi làm bài đọc N3, chú ý từ nối しかし・一方・つまり để tìm câu chốt ý của tác giả.",
        examples: [
          {
            ja: "スマホは便利な一方で、目が疲れやすい。",
            reading: "スマホはべんりないっぽうで、めがつかれやすい。",
            romaji: "Sumaho wa benri na ippō de, me ga tsukare yasui.",
            vi: "Điện thoại thông minh tiện lợi, nhưng mặt khác lại dễ gây mỏi mắt.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n3-6",
        word: "関連",
        reading: "かんれん",
        romaji: "kanren",
        hanViet: "QUAN LIÊN",
        meaning: "Liên quan",
        mnemonic: "QUAN (kan) + LIÊN (ren).",
        relatedWords: ["連絡 (liên lạc)"],
        example: { ja: "関連する資料を読みます。", reading: "かんれんするしりょうをよみます。", vi: "Tôi đọc các tài liệu liên quan." },
      },
    ],
    kanjiLiterals: ["連"],
    relatedPracticeModes: [{ label: "Luyện đọc N3 tính giờ", href: "/read" }],
    exercises: [
      {
        id: "ex-n3-3-1a",
        prompt: "Từ nối nào báo hiệu tác giả sắp nêu ý đối lập hoặc trọng tâm?",
        options: ["しかし / 一方で", "たとえば", "そして", "まず"],
        answerIndex: 0,
        explanation: "しかし (tuy nhiên) và 一方で (mặt khác) thường dẫn tới luận điểm chính.",
      },
    ],
  },
  {
    id: "n3-3-2",
    level: "N3",
    stageIndex: 3,
    stageTitle: LEVEL_OVERVIEWS.N3.stages[2].title,
    order: 6,
    title: "Bài 6: Chiến lược đọc hiểu JLPT N3 theo thời gian",
    titleJa: "N3読解の攻略と時間配分",
    durationMinutes: 22,
    isSample: false,
    summary: "Phân bổ thời gian đọc Đoản văn, Trung văn, Trường văn và Tìm kiếm thông tin.",
    grammarLectures: [
      {
        id: "g-n3-3-2a",
        pattern: "Đọc câu hỏi trước + Tìm từ khóa đối chiếu",
        formula: "Xác định đối tượng hỏi -> Quét điều kiện loại trừ -> Đối chiếu chi tiết",
        meaning: "Tăng tốc độ đọc hiểu lên chuẩn N3",
        explanation: "Với bài tìm kiếm thông tin (Mondai 7), kiểm tra kỹ điều kiện thời gian, độ tuổi, ngày nghỉ và ngoại lệ.",
        examples: [
          {
            ja: "作業終了後、一分程度水を流してから飲用してください。",
            reading: "さぎょうしゅうりょうご、いっぷんていどみずをながしてからいんようしてください。",
            romaji: "Sagyō shūryō-go, ippun teido mizu o nagashite kara in'yō shite kudasai.",
            vi: "Sau khi xong việc, hãy xả nước khoảng 1 phút rồi mới dùng để uống.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n3-7",
        word: "点検",
        reading: "てんけん",
        romaji: "tenken",
        hanViet: "ĐIỂM KIỂM",
        meaning: "Kiểm tra, bảo trì định kỳ",
        mnemonic: "ĐIỂM (chấm điểm) + KIỂM (kiểm tra).",
        relatedWords: ["調査 (điều tra)"],
        example: { ja: "来週、水道管の点検があります。", reading: "らいしゅう、すいどうかんのてんけんがあります。", vi: "Tuần tới có lịch kiểm tra ống nước." },
      },
    ],
    kanjiLiterals: ["調", "査"],
    relatedPracticeModes: [{ label: "Làm bài đọc N3 có giờ", href: "/practice?mode=timed-reading&level=N3" }],
    exercises: [
      {
        id: "ex-n3-3-2a",
        prompt: "Khi làm bài Tìm kiếm thông tin (Mondai 7), bước đầu tiên hiệu quả nhất là:",
        options: [
          "Đọc câu hỏi và gạch chân các điều kiện của nhân vật trước",
          "Đọc thuộc lòng toàn bộ bảng biểu từ đầu đến cuối",
          "Dịch từng chữ sang tiếng Việt rồi mới đọc câu hỏi",
          "Chọn đáp án dài nhất",
        ],
        answerIndex: 0,
        explanation: "Xác định điều kiện nhân vật trước giúp lọc thông tin trong bảng nhanh và chính xác hơn.",
      },
    ],
  },

  // ================= N2 =================
  {
    id: "n2-1-1",
    level: "N2",
    stageIndex: 1,
    stageTitle: LEVEL_OVERVIEWS.N2.stages[0].title,
    order: 1,
    title: "Bài 1: Văn viết trang trọng ～にあたって・～において",
    titleJa: "ビジネス・報道表現「〜にあたって・〜において」",
    durationMinutes: 20,
    isSample: true,
    summary:
      "Nắm các cấu trúc mở đầu trang trọng thường gặp trong thông cáo báo chí, văn bản hợp đồng và phát biểu doanh nghiệp.",
    grammarLectures: [
      {
        id: "g-n2-1-1a",
        pattern: "N / Vる + にあたって",
        formula: "Danh từ / Động từ thể từ điển + にあたって（にあたり）",
        meaning: "Nhân dịp / Trước khi bước vào một sự kiện, dự án quan trọng",
        explanation:
          "Mang sắc thái trang trọng, hướng tới tương lai. Không dùng cho thói quen nhỏ hằng ngày.",
        examples: [
          {
            ja: "新しい制度を導入するにあたって、社員に説明した。",
            reading: "あたらしいせいどをどうにゅうするにあたって、しゃいんにせつめいした。",
            romaji: "Atarashii seido o dōnyū suru ni atatte, shain ni setsumei shita.",
            vi: "Trước khi áp dụng chế độ mới, công ty đã giải thích cho nhân viên.",
          },
        ],
      },
      {
        id: "g-n2-1-1b",
        pattern: "N + において / における",
        formula: "Danh từ (địa điểm, thời đại, lĩnh vực) + において",
        meaning: "Tại / Trong phạm vi / Ở thời kỳ...",
        explanation: "Là dạng văn viết trang trọng của trợ từ で.",
        examples: [
          {
            ja: "現代社会において、データの管理は極めて重要だ。",
            reading: "げんだいしゃかいにおいて、データのかんりはきわめてじゅうようだ。",
            romaji: "Gendai shakai ni oite, dēta no kanri wa kiwamete jūyō da.",
            vi: "Trong xã hội hiện đại, việc quản lý dữ liệu cực kỳ quan trọng.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n2-1",
        word: "導入",
        reading: "どうにゅう",
        romaji: "dōnyū",
        hanViet: "ĐẠO NHẬP",
        meaning: "Đưa vào áp dụng, triển khai",
        mnemonic: "ĐẠO (dẫn) + NHẬP (đưa vào).",
        relatedWords: ["復元 (khôi phục)", "雇用 (tuyển dụng)"],
        example: {
          ja: "自動翻訳システムを導入しました。",
          reading: "じどうほんやくシステムをどうにゅうしました。",
          vi: "Đã đưa hệ thống dịch tự động vào sử dụng.",
        },
      },
      {
        id: "v-n2-2",
        word: "復元",
        reading: "ふくげん",
        romaji: "fukugen",
        hanViet: "PHỤC NGUYÊN",
        meaning: "Khôi phục nguyên trạng",
        mnemonic: "PHỤC (trở lại) + NGUYÊN (ban đầu).",
        relatedWords: ["証拠 (bằng chứng)"],
        example: {
          ja: "消された記録を復元する。",
          reading: "けされたきろくをふくげんする。",
          vi: "Khôi phục hồ sơ đã bị xóa.",
        },
      },
    ],
    kanjiLiterals: ["復", "元", "導", "証"],
    relatedPracticeModes: [
      { label: "Flashcard N2", href: "/practice?mode=vocab-flashcard&level=N2" },
      { label: "Ngữ pháp N2", href: "/practice?mode=grammar-quiz&level=N2" },
    ],
    exercises: [
      {
        id: "ex-n2-1-1a",
        prompt: "Chọn cấu trúc phù hợp: 新事業を開始する（　）、全社員で目標を共有した。",
        options: ["にあたって", "において", "を問わず", "をめぐって"],
        answerIndex: 0,
        explanation: "Đứng trước một cột mốc/dự án mới dùng Vる + にあたって.",
      },
    ],
  },
  {
    id: "n2-1-2",
    level: "N2",
    stageIndex: 1,
    stageTitle: LEVEL_OVERVIEWS.N2.stages[0].title,
    order: 2,
    title: "Bài 2: Quan hệ nguyên nhân & Hệ quả ～に伴って・～に応じて",
    titleJa: "変化と対応「〜に伴って・〜に応じて」",
    durationMinutes: 18,
    isSample: false,
    summary: "Diễn đạt sự biến đổi song hành và cách ứng biến theo từng hoàn cảnh.",
    grammarLectures: [
      {
        id: "g-n2-1-2a",
        pattern: "N / Vる + に伴って",
        formula: "Danh từ / Động từ + に伴って",
        meaning: "Cùng với sự thay đổi của A thì B cũng thay đổi theo",
        explanation: "Rất phổ biến trong bài đọc xã hội, dân số, công nghệ.",
        examples: [
          {
            ja: "技術の発展に伴って、働き方も変わってきた。",
            reading: "ぎじゅつのはってんにともなって、はたらきかたもかわってきた。",
            romaji: "Gijutsu no hatten ni tomonatte, hatarakikata mo kawatte kita.",
            vi: "Cùng với sự phát triển của công nghệ, cách thức làm việc cũng đã thay đổi.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n2-3",
        word: "雇用",
        reading: "こよう",
        romaji: "koyō",
        hanViet: "CỐ DỤNG",
        meaning: "Tuyển dụng, thuê lao động",
        mnemonic: "CỐ (thuê) + DỤNG (dùng).",
        relatedWords: ["雇用契約書 (hợp đồng lao động)"],
        example: { ja: "地域の雇用を守る。", reading: "ちいきのこようをまもる。", vi: "Bảo vệ việc làm tại địa phương." },
      },
    ],
    kanjiLiterals: ["雇", "契"],
    relatedPracticeModes: [{ label: "Điền khuyết N2", href: "/practice?mode=grammar-cloze&level=N2" }],
    exercises: [
      {
        id: "ex-n2-1-2a",
        prompt: "Hoàn thành câu: 少子高齢化（　）、人手不足が深刻になっている。",
        options: ["に伴って", "にあたって", "に反して", "にもかかわらず"],
        answerIndex: 0,
        explanation: "Hai hiện tượng biến đổi song hành dùng ～に伴って.",
      },
    ],
  },
  {
    id: "n2-2-1",
    level: "N2",
    stageIndex: 2,
    stageTitle: LEVEL_OVERVIEWS.N2.stages[1].title,
    order: 3,
    title: "Bài 3: Nhượng bộ & Trách nhiệm ～にもかかわらず・～わけにはいかない",
    titleJa: "逆接と義務「〜にもかかわらず・〜わけにはいかない」",
    durationMinutes: 20,
    isSample: false,
    summary: "Diễn đạt kết quả trái ngược với kỳ vọng và giới hạn đạo đức/trách nhiệm.",
    grammarLectures: [
      {
        id: "g-n2-2-1a",
        pattern: "Vる / Vない + わけにはいかない",
        formula: "Động từ + わけにはいかない",
        meaning: "Không thể làm thế được (vì trách nhiệm/lẽ thường)",
        explanation: "Phân biệt với ～わけではない (không hẳn là).",
        examples: [
          {
            ja: "重要な証拠が見つかったので、調査をやめるわけにはいかない。",
            reading: "じゅうようなしょうこがみつかったので、ちょうさをやめるわけにはいかない。",
            romaji: "Jūyō na shōko ga mitsukatta node, chōsa o yameru wake ni wa ikanai.",
            vi: "Vì đã tìm thấy bằng chứng quan trọng nên không thể ngừng điều tra được.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n2-4",
        word: "証拠",
        reading: "しょうこ",
        romaji: "shōko",
        hanViet: "CHỨNG CỨ",
        meaning: "Bằng chứng, chứng cứ",
        mnemonic: "CHỨNG (shō) + CỨ (ko).",
        relatedWords: ["復元 (khôi phục)"],
        example: { ja: "データも証拠になる。", reading: "データもしょうこになる。", vi: "Dữ liệu cũng trở thành bằng chứng." },
      },
    ],
    kanjiLiterals: ["証"],
    relatedPracticeModes: [{ label: "Sắp xếp câu N2", href: "/practice?mode=sentence-builder&level=N2" }],
    exercises: [
      {
        id: "ex-n2-2-1a",
        prompt: "Chọn mẫu đúng: 締切が明日なので、今日寝る（　）。",
        options: ["わけにはいかない", "わけではない", "はずがない", "にちがいない"],
        answerIndex: 0,
        explanation: "Áp lực trách nhiệm khiến bản thân không thể nghỉ dùng ～わけにはいかない.",
      },
    ],
  },
  {
    id: "n2-2-2",
    level: "N2",
    stageIndex: 2,
    stageTitle: LEVEL_OVERVIEWS.N2.stages[1].title,
    order: 4,
    title: "Bài 4: Khẳng định chắc chắn ～に違いない & Đánh giá ～恐れがある",
    titleJa: "推量と懸念「〜に違いない・〜恐れがある」",
    durationMinutes: 18,
    isSample: false,
    summary: "Đọc hiểu nhận định và cảnh báo rủi ro trong văn bản tin tức.",
    grammarLectures: [
      {
        id: "g-n2-2-2a",
        pattern: "Nの / Vる + 恐れがある",
        formula: "Động từ thể từ điển / Danh từ の + 恐れがある",
        meaning: "Có nguy cơ, e rằng sẽ xảy ra điều xấu",
        explanation: "Luôn đi với sự việc tiêu cực (tai nạn, rò rỉ dữ liệu, chậm trễ).",
        examples: [
          {
            ja: "契約書がない場合、トラブルになる恐れがある。",
            reading: "けいやくしょがないばあい、トラブルになるおそれがある。",
            romaji: "Keiyakusho ga nai baai, toraburu ni naru osore ga aru.",
            vi: "Trường hợp không có hợp đồng, có nguy cơ phát sinh rắc rối.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n2-5",
        word: "契約",
        reading: "けいやく",
        romaji: "keiyaku",
        hanViet: "KHẾ ƯỚC",
        meaning: "Hợp đồng, giao kèo",
        mnemonic: "KHẾ (kei) + ƯỚC (yaku).",
        relatedWords: ["雇用 (thuê lao động)"],
        example: { ja: "契約内容を確認する。", reading: "けいやくないようをかくにんする。", vi: "Kiểm tra nội dung hợp đồng." },
      },
    ],
    kanjiLiterals: ["契"],
    relatedPracticeModes: [{ label: "Đọc tin tức N2", href: "/read" }],
    exercises: [
      {
        id: "ex-n2-2-2a",
        prompt: "Mẫu ～恐れがある dùng trong ngữ cảnh nào?",
        options: [
          "Cảnh báo nguy cơ xảy ra sự cố tiêu cực",
          "Chúc mừng thành công",
          "Kể thói quen ăn uống",
          "Rủ rê bạn bè",
        ],
        answerIndex: 0,
        explanation: "恐れがある diễn tả mối lo ngại về nguy cơ xấu.",
      },
    ],
  },
  {
    id: "n2-3-1",
    level: "N2",
    stageIndex: 3,
    stageTitle: LEVEL_OVERVIEWS.N2.stages[2].title,
    order: 5,
    title: "Bài 5: Kính ngữ công sở & Trao đổi với khách hàng",
    titleJa: "ビジネス敬語の実践",
    durationMinutes: 20,
    isSample: false,
    summary: "Phân biệt Tôn kính ngữ (Sonkeigo) và Khiêm nhường ngữ (Kenjōgo) trong doanh nghiệp Nhật.",
    grammarLectures: [
      {
        id: "g-n2-3-1a",
        pattern: "お + Vます + になる vs お + Vます + する",
        formula: "お〜になる (nâng hành động đối phương) / お〜する (hạ hành động bản thân)",
        meaning: "Ngài làm... / Tôi xin phép làm...",
        explanation: "Không dùng tôn kính ngữ cho chính bản thân mình hoặc công ty mình khi nói với khách hàng.",
        examples: [
          {
            ja: "資料はお読みになりましたか。明日の朝お送りいたします。",
            reading: "しりょうはおよみになりましたか。あしたのあさおおくりいたします。",
            romaji: "Shiryō wa o-yomi ni narimashita ka. Ashita no asa o-okuri itashimasu.",
            vi: "Anh/chị đã xem tài liệu chưa ạ? Sáng mai tôi xin phép gửi lại.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n2-6",
        word: "確認",
        reading: "かくにん",
        romaji: "kakunin",
        hanViet: "XÁC NHẬN",
        meaning: "Xác nhận, kiểm tra lại",
        mnemonic: "XÁC (kaku) + NHẬN (nin).",
        relatedWords: ["調査 (điều tra)"],
        example: { ja: "ご確認のほどよろしくお願いいたします。", reading: "ごかくにんのほどよろしくおねがいいたします。", vi: "Kính mong anh/chị xác nhận giúp." },
      },
    ],
    kanjiLiterals: ["証"],
    relatedPracticeModes: [{ label: "Shadowing công sở N2", href: "/practice?mode=shadowing&level=N2" }],
    exercises: [
      {
        id: "ex-n2-3-1a",
        prompt: "Khi nói với khách hàng rằng 'Tôi đã xem email của anh/chị', chọn câu đúng:",
        options: [
          "メールを拝見いたしました。",
          "メールをご覧になりました。",
          "メールをお読みになりました。",
          "メールを見てやった。",
        ],
        answerIndex: 0,
        explanation: "拝見する là khiêm nhường ngữ của 見る dùng cho hành động của bản thân.",
      },
    ],
  },
  {
    id: "n2-3-2",
    level: "N2",
    stageIndex: 3,
    stageTitle: LEVEL_OVERVIEWS.N2.stages[2].title,
    order: 6,
    title: "Bài 6: Đọc sâu xã luận & Tổng hợp luận điểm",
    titleJa: "N2長文読解：筆者の主張を捉える",
    durationMinutes: 22,
    isSample: false,
    summary: "Kỹ thuật nhận diện câu chủ đề, lập luận phản biện và kết luận của tác giả ở cấp độ N2.",
    grammarLectures: [
      {
        id: "g-n2-3-2a",
        pattern: "～というわけではない / ～にほかならない",
        formula: "Câu + わけではない (không hẳn là) / Danh từ + にほかならない (chính là vì)",
        meaning: "Tránh hiểu nhầm tuyệt đối và nhấn mạnh nguyên nhân cốt lõi",
        explanation: "Tác giả N2 thường phủ định một phần ở đoạn giữa rồi chốt khẳng định ở cuối đoạn.",
        examples: [
          {
            ja: "便利さがすべて悪いわけではないが、使い方を考える必要がある。",
            reading: "べんりさがすべてわるいわけではないが、つかいかたをかんがえるひつようがある。",
            romaji: "Benrisa ga subete warui wake dewa nai ga, tsukaikata o kangaeru hitsuyō ga aru.",
            vi: "Không hẳn mọi sự tiện lợi đều xấu, nhưng cần suy nghĩ cách sử dụng.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n2-7",
        word: "背景",
        reading: "はいけい",
        romaji: "haikei",
        hanViet: "BỐI CẢNH",
        meaning: "Bối cảnh, nguyên nhân sâu xa",
        mnemonic: "BỐI (hai) + CẢNH (kei).",
        relatedWords: ["導入 (đưa vào)"],
        example: { ja: "問題の背景を探る。", reading: "もんだいのはいけいをさぐる。", vi: "Tìm hiểu bối cảnh vấn đề." },
      },
    ],
    kanjiLiterals: ["復", "元"],
    relatedPracticeModes: [{ label: "Đọc hiểu có giờ N2", href: "/practice?mode=timed-reading&level=N2" }],
    exercises: [
      {
        id: "ex-n2-3-2a",
        prompt: "Cấu trúc ～わけではない diễn tả ý gì?",
        options: [
          "Phủ định một phần ('không hẳn là...')",
          "Khẳng định bắt buộc phải làm",
          "Mệnh lệnh trực tiếp",
          "Xin phép cấp trên",
        ],
        answerIndex: 0,
        explanation: "わけではない làm mềm khẳng định, tránh cực đoan.",
      },
    ],
  },

  // ================= N1 =================
  {
    id: "n1-1-1",
    level: "N1",
    stageIndex: 1,
    stageTitle: LEVEL_OVERVIEWS.N1.stages[0].title,
    order: 1,
    title: "Bài 1: Văn phong chính luận ～ならではの・～極まりない",
    titleJa: "N1文章表現「〜ならではの・〜極まりない」",
    durationMinutes: 22,
    isSample: true,
    summary:
      "Làm chủ sắc thái diễn đạt đặc sắc và mức độ cực điểm trong bài viết phê bình, tiểu luận và báo chí N1.",
    grammarLectures: [
      {
        id: "g-n1-1-1a",
        pattern: "N + ならではの + N",
        formula: "Danh từ + ならではの + Danh từ",
        meaning: "Chỉ riêng... mới có (mang nghĩa khen ngợi nét độc đáo)",
        explanation:
          "Luôn đi với ý nghĩa tích cực, ca ngợi giá trị riêng biệt của một cá nhân, vùng đất hay thương hiệu.",
        examples: [
          {
            ja: "手仕事ならではの温かみが感じられる作品だ。",
            reading: "てしごとならではのあたたかみがかんじられるさくひんだ。",
            romaji: "Teshigoto nara dewa no atatakami ga kanjirareru sakuhin da.",
            vi: "Đây là tác phẩm toát lên sự ấm áp chỉ riêng đồ thủ công mới có.",
          },
        ],
      },
      {
        id: "g-n1-1-1b",
        pattern: "Tính từ な + 極まりない",
        formula: "Tính từ な (bỏ な) + 極まりない / 極まる",
        meaning: "Vô cùng, hết sức, tột độ",
        explanation: "Thường nhấn mạnh cảm xúc mạnh hoặc đánh giá gay gắt (失礼極まりない, 遺憾極まりない).",
        examples: [
          {
            ja: "事前連絡なしの欠席は、無責任極まりない行為だ。",
            reading: "じぜんれんらくなしのけっせきは、むせきにんきわまりないこういだ。",
            romaji: "Jizen renraku nashi no kesseki wa, musekinin kiwamarinai kōi da.",
            vi: "Việc vắng mặt không báo trước là hành vi vô trách nhiệm hết sức.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n1-1",
        word: "顕著",
        reading: "けんちょ",
        romaji: "kencho",
        hanViet: "HIỂN TRỨ",
        meaning: "Rõ rệt, nổi bật",
        mnemonic: "HIỂN (hiện rõ) + TRỨ (rõ rệt).",
        relatedWords: ["曖昧 (mơ hồ)"],
        example: {
          ja: "地域による格差が顕著に表れている。",
          reading: "ちいきによるかくさがけんちょにあらわれている。",
          vi: "Sự chênh lệch theo vùng miền thể hiện rõ rệt.",
        },
      },
      {
        id: "v-n1-2",
        word: "曖昧",
        reading: "あいまい",
        romaji: "aimai",
        hanViet: "ÁI MUỘI",
        meaning: "Mơ hồ, mập mờ",
        mnemonic: "ÁI MUỘI -> ai mai (không rõ ràng).",
        relatedWords: ["推進 (thúc đẩy)"],
        example: {
          ja: "曖昧な態度では信頼を得られない。",
          reading: "あいまいなたいどではしんらいをえられない。",
          vi: "Thái độ mập mờ thì không thể nhận được sự tin tưởng.",
        },
      },
    ],
    kanjiLiterals: ["顕", "著", "曖", "昧", "繊", "推"],
    relatedPracticeModes: [
      { label: "Flashcard N1", href: "/practice?mode=vocab-flashcard&level=N1" },
      { label: "Ngữ pháp N1", href: "/practice?mode=grammar-quiz&level=N1" },
    ],
    exercises: [
      {
        id: "ex-n1-1-1a",
        prompt: "Chọn câu đúng với sắc thái của ～ならではの:",
        options: [
          "ベテラン職人ならではの繊細な技術だ。",
          "新人ならではの重大なミスを責めた。",
          "この店は狭いならではの不便さがある。",
          "台風ならではの被害が出た。",
        ],
        answerIndex: 0,
        explanation: "～ならではの chỉ dùng cho nét đặc sắc tích cực đáng trân trọng.",
      },
    ],
  },
  {
    id: "n1-1-2",
    level: "N1",
    stageIndex: 1,
    stageTitle: LEVEL_OVERVIEWS.N1.stages[0].title,
    order: 2,
    title: "Bài 2: Cực điểm & Nhấn mạnh ～に至る・～をもって",
    titleJa: "到達と手段「〜に至る・〜をもって」",
    durationMinutes: 20,
    isSample: false,
    summary: "Cách dùng các mẫu văn viết trang trọng trong thông cáo và văn bản pháp quy.",
    grammarLectures: [
      {
        id: "g-n1-1-2a",
        pattern: "N / Vる + に至る / に至って",
        formula: "Động từ thể từ điển / Danh từ + に至る",
        meaning: "Đi đến kết cục / Đến bước ngoặt...",
        explanation: "Diễn tả kết quả sau một quá trình dài tích tụ.",
        examples: [
          {
            ja: "長年の研究の末、ついに実用化に至った。",
            reading: "ながねんのけんきゅうのすえ、ついにじつようかにいたった。",
            romaji: "Naganen no kenkyū no sue, tsui ni jitsuyōka ni itatta.",
            vi: "Sau nhiều năm nghiên cứu, cuối cùng đã đi đến giai đoạn ứng dụng thực tế.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n1-3",
        word: "推進",
        reading: "すいしん",
        romaji: "suishin",
        hanViet: "SUY TIẾN",
        meaning: "Thúc đẩy",
        mnemonic: "SUY (đẩy) + TIẾN (tiến lên).",
        relatedWords: ["顕著 (rõ rệt)"],
        example: { ja: "改革を推進する。", reading: "かいかくをすいしんする。", vi: "Thúc đẩy cải cách." },
      },
    ],
    kanjiLiterals: ["推"],
    relatedPracticeModes: [{ label: "Điền khuyết N1", href: "/practice?mode=grammar-cloze&level=N1" }],
    exercises: [
      {
        id: "ex-n1-1-2a",
        prompt: "Chọn cấu trúc đúng cho thông báo trang trọng 'Xin thông báo bằng văn bản': 文書（　）お知らせいたします。",
        options: ["をもって", "にあたって", "ならではの", "かぎりに"],
        answerIndex: 0,
        explanation: "Danh từ + をもって chỉ phương tiện/mốc trang trọng.",
      },
    ],
  },
  {
    id: "n1-2-1",
    level: "N1",
    stageIndex: 2,
    stageTitle: LEVEL_OVERVIEWS.N1.stages[1].title,
    order: 3,
    title: "Bài 3: Bất khả kháng ～を余儀なくされる & Giả định ～としたところで",
    titleJa: "不可抗力「〜を余儀なくされる」と逆接仮定",
    durationMinutes: 22,
    isSample: false,
    summary: "Hiểu sắc thái bắt buộc trong hoàn cảnh bất khả kháng và nhượng bộ giả định.",
    grammarLectures: [
      {
        id: "g-n1-2-1a",
        pattern: "N + を余儀なくされる",
        formula: "Danh từ + を余儀なくされる",
        meaning: "Buộc phải... (dù không mong muốn)",
        explanation: "Hay đi với 中止 (hủy), 変更 (thay đổi), 撤退 (rút lui).",
        examples: [
          {
            ja: "資金不足により、計画の見直しを余儀なくされた。",
            reading: "しきんぶそくにより、けいかくのみなおしをよぎなくされた。",
            romaji: "Shikin busoku ni yori, keikaku no minaoshi o yoginaku sareta.",
            vi: "Do thiếu ngân sách nên buộc phải xem xét lại kế hoạch.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n1-4",
        word: "見直し",
        reading: "みなおし",
        romaji: "minaoshi",
        hanViet: "KIẾN TRỰC",
        meaning: "Sự rà soát, xem xét điều chỉnh lại",
        mnemonic: "Nhìn (見) lại (直し).",
        relatedWords: ["推進 (thúc đẩy)"],
        example: { ja: "制度の見直しが必要だ。", reading: "せいどのみなおしがひつようだ。", vi: "Cần xem xét điều chỉnh lại chế độ." },
      },
    ],
    kanjiLiterals: ["顕", "著"],
    relatedPracticeModes: [{ label: "Sắp xếp câu N1", href: "/practice?mode=sentence-builder&level=N1" }],
    exercises: [
      {
        id: "ex-n1-2-1a",
        prompt: "Danh từ nào thường kết hợp với ～を余儀なくされる?",
        options: ["中止・変更・延期", "祝福・歓迎・感謝", "散歩・昼寝・読書", "約束・誕生日・映画"],
        answerIndex: 0,
        explanation: "～を余儀なくされる đi với các danh từ chỉ sự cố buộc phải hủy/dời/sửa.",
      },
    ],
  },
  {
    id: "n1-2-2",
    level: "N1",
    stageIndex: 2,
    stageTitle: LEVEL_OVERVIEWS.N1.stages[1].title,
    order: 4,
    title: "Bài 4: Đánh giá dứt khoát ～にほかならない & Không khỏi ～ざるを得ない",
    titleJa: "断定「〜にほかならない」と「〜ざるを得ない」",
    durationMinutes: 20,
    isSample: false,
    summary: "Diễn đạt lập luận khẳng định và hành động bất đắc dĩ ở văn phong cao cấp.",
    grammarLectures: [
      {
        id: "g-n1-2-2a",
        pattern: "Vない(bỏ ない) + ざるを得ない",
        formula: "Động từ thể ない (する -> せ) + ざるを得ない",
        meaning: "Không thể không... / Đành phải...",
        explanation: "Thể hiện sự miễn cưỡng nhưng hợp lý trước hoàn cảnh thực tế.",
        examples: [
          {
            ja: "この結果を見れば、計画の甘さを認めざるを得ない。",
            reading: "このけっかをみれば、けいかくのあまさをみとめざるをえない。",
            romaji: "Kono kekka o mireba, keikaku no amasa o mitomezaru o enai.",
            vi: "Nhìn kết quả này thì không thể không thừa nhận sự sơ hở của kế hoạch.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n1-5",
        word: "認識",
        reading: "にんしき",
        romaji: "ninshiki",
        hanViet: "NHẬN THỨC",
        meaning: "Nhận thức, sự nhìn nhận",
        mnemonic: "NHẬN (nin) + THỨC (shiki).",
        relatedWords: ["曖昧 (mơ hồ)"],
        example: { ja: "共通の認識を持つ。", reading: "きょうつうのにんしきをもつ。", vi: "Có nhận thức chung." },
      },
    ],
    kanjiLiterals: ["曖", "昧"],
    relatedPracticeModes: [{ label: "Nghe hiểu N1", href: "/practice?mode=listening-quiz&level=N1" }],
    exercises: [
      {
        id: "ex-n1-2-2a",
        prompt: "Dạng đúng của する khi ghép với ざるを得ない là:",
        options: ["せざるを得ない", "しざるを得ない", "すざるを得ない", "さざるを得ない"],
        answerIndex: 0,
        explanation: "Ngoại lệ quan trọng: する + ざるを得ない -> せざるを得ない.",
      },
    ],
  },
  {
    id: "n1-3-1",
    level: "N1",
    stageIndex: 3,
    stageTitle: LEVEL_OVERVIEWS.N1.stages[2].title,
    order: 5,
    title: "Bài 5: Sắc thái tu từ & Hàm ý trong văn bản N1",
    titleJa: "N1評論読解：比喩と筆者の問題意識",
    durationMinutes: 22,
    isSample: false,
    summary: "Phân tích ẩn dụ, câu hỏi tu từ và thái độ ngầm định của tác giả.",
    grammarLectures: [
      {
        id: "g-n1-3-1a",
        pattern: "～といっても過言ではない / ～とは言い難い",
        formula: "Câu + といっても過言ではない / Động từ thể ます + 難い",
        meaning: "Nói như vậy cũng không quá lời / Khó có thể nói là...",
        explanation: "Chú ý câu phủ định kép (～ないわけではない, ～とは限らない) thường là bẫy chọn đáp án N1.",
        examples: [
          {
            ja: "言葉の選び方一つで印象が変わるといっても過言ではない。",
            reading: "ことばのえらびかたひとつでいんしょうがかわるといってもかごんではない。",
            romaji: "Kotoba no erabikata hitotsu de inshō ga kawaru to itte mo kagon dewa nai.",
            vi: "Nói rằng chỉ một cách chọn từ cũng làm thay đổi ấn tượng thì không hề quá lời.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n1-6",
        word: "本質",
        reading: "ほんしつ",
        romaji: "honshitsu",
        hanViet: "BẢN CHẤT",
        meaning: "Bản chất cốt lõi",
        mnemonic: "BẢN (hon) + CHẤT (shitsu).",
        relatedWords: ["顕著 (rõ rệt)"],
        example: { ja: "議論の本質を見極める。", reading: "ぎろんのほんしつをみきわめる。", vi: "Nhìn thấu bản chất cuộc tranh luận." },
      },
    ],
    kanjiLiterals: ["本", "繊"],
    relatedPracticeModes: [{ label: "Đọc hiểu N1 có giờ", href: "/practice?mode=timed-reading&level=N1" }],
    exercises: [
      {
        id: "ex-n1-3-1a",
        prompt: "Cụm ～とは言い難い mang ý nghĩa gần nhất với:",
        options: ["Khó mà khẳng định được là...", "Chắc chắn là đúng", "Hoàn toàn đồng ý", "Bắt buộc phải thực hiện"],
        answerIndex: 0,
        explanation: "～難い (がたい) biểu thị việc khó thực hiện hoặc khó kết luận.",
      },
    ],
  },
  {
    id: "n1-3-2",
    level: "N1",
    stageIndex: 3,
    stageTitle: LEVEL_OVERVIEWS.N1.stages[2].title,
    order: 6,
    title: "Bài 6: Đối chiếu quan điểm A & B ở phần cuối đọc hiểu N1",
    titleJa: "N1統合理解：二つの文章の比較",
    durationMinutes: 25,
    isSample: false,
    summary: "Tổng hợp điểm chung và điểm khác biệt giữa hai tác giả khi bàn về cùng một chủ đề.",
    grammarLectures: [
      {
        id: "g-n1-3-2a",
        pattern: "So sánh quan điểm A và B",
        formula: "Lập trường A (ưu tiên yếu tố X) vs Lập trường B (cảnh báo mặt trái Y)",
        meaning: "Tìm điểm giao nhau và điểm bất đồng giữa hai văn bản",
        explanation: "Lập bảng 2 cột khi đọc để tránh nhầm lẫn ý kiến của tác giả A sang tác giả B.",
        examples: [
          {
            ja: "両者とも効率化を認めつつ、対話の減少を懸念している。",
            reading: "りょうしゃともこうりつかをみとめつつ、たいわのげんしょうをけねんしている。",
            romaji: "Ryōsha tomo kōritsuka o mitometsutsu, taiwa no genshō o kenen shite iru.",
            vi: "Cả hai tác giả đều công nhận tính hiệu quả nhưng cùng lo ngại việc giảm đối thoại.",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "v-n1-7",
        word: "懸念",
        reading: "けねん",
        romaji: "kenen",
        hanViet: "HUYỀN NIỆM",
        meaning: "Mối lo ngại, quan ngại",
        mnemonic: "HUYỀN (treo lơ lửng) + NIỆM (suy nghĩ) = nỗi lo canh cánh.",
        relatedWords: ["推進 (thúc đẩy)"],
        example: { ja: "悪影響を懸念する声がある。", reading: "あくえいきょうをけねんするこえがある。", vi: "Có ý kiến lo ngại về tác động xấu." },
      },
    ],
    kanjiLiterals: ["推", "顕"],
    relatedPracticeModes: [{ label: "Shadowing N1", href: "/practice?mode=shadowing&level=N1" }],
    exercises: [
      {
        id: "ex-n1-3-2a",
        prompt: "Khi gặp bài so sánh văn bản A và B trong N1, lỗi sai phổ biến nhất là:",
        options: [
          "Lẫn lộn điều chỉ có trong văn bản A thành điểm chung của cả hai",
          "Đọc kỹ câu hỏi trước",
          "Gạch chân từ khóa đối lập",
          "Tóm tắt ý chính từng đoạn",
        ],
        answerIndex: 0,
        explanation: "Luôn kiểm tra xem chi tiết đó có xuất hiện ở cả A và B hay chỉ ở một văn bản.",
      },
    ],
  },
];

export function getLessonById(lessonId: string): CurriculumLesson | undefined {
  return CURRICULUM_LESSONS.find((lesson) => lesson.id === lessonId);
}

export function getLessonsByLevel(level: JlptLevel): CurriculumLesson[] {
  return CURRICULUM_LESSONS.filter((lesson) => lesson.level === level);
}

export function getSampleLessonByLevel(level: JlptLevel): CurriculumLesson | undefined {
  return CURRICULUM_LESSONS.find(
    (lesson) => lesson.level === level && lesson.isSample,
  );
}
