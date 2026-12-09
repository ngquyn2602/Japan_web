import newsSeed from "../../../../packages/content/news.json";
import type { JlptLevel } from "@/types";
import type { ArticleParagraph, ArticleVocabulary, NewsArticle } from "@/types/article";

export interface ReadingQuizQuestion {
  id: string;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface ReadingArticleVocabulary extends ArticleVocabulary {
  hanViet?: string;
  relatedWords?: string[];
}

export interface ReadingArticle {
  id: string;
  title: string;
  titleReading: string;
  category: string;
  topic: string;
  level: JlptLevel;
  readMinutes: number;
  displayDate: string;
  sourceName: string;
  sourceUrl: string;
  license: string;
  summary: string;
  heroKicker: string;
  heroCaption: string;
  timedLimitSeconds?: number;
  n3Stage?: "short" | "medium" | "long" | "info";
  n3DifficultyOrder?: number;
  paragraphs: ArticleParagraph[];
  vocabulary: ReadingArticleVocabulary[];
  questions: ReadingQuizQuestion[];
}

const seedNews = newsSeed as unknown as NewsArticle[];

function convertSeedArticle(article: NewsArticle): ReadingArticle {
  return {
    id: article.id,
    title: article.title,
    titleReading: article.titleReading,
    category: article.category,
    topic: article.category,
    level: (["N5", "N4", "N3", "N2", "N1"].includes(article.level)
      ? article.level
      : "N3") as JlptLevel,
    readMinutes: article.readMinutes,
    displayDate: article.displayDate,
    sourceName: article.sourceName,
    sourceUrl: article.sourceUrl,
    license: "Tham khảo trích dẫn giáo dục (ghi nguồn Todaii Japanese)",
    summary: article.summary,
    heroKicker: article.heroKicker,
    heroCaption: article.heroCaption,
    paragraphs: article.paragraphs,
    vocabulary: article.vocabulary,
    questions: [
      {
        id: `${article.id}-q1`,
        question: article.quiz.question,
        options: article.quiz.options,
        answerIndex: article.quiz.answerIndex ?? 0,
        explanation:
          article.quiz.explanation ??
          "Đọc kỹ đoạn đầu để xác định mục đích công nghệ mới.",
      },
    ],
  };
}

export const STATIC_READING_ARTICLES: ReadingArticle[] = [
  ...seedNews.map(convertSeedArticle),
  // N5
  {
    id: "read-n5-morning",
    title: "私の毎朝の習慣",
    titleReading: "わたしのまいあさのしゅうかん",
    category: "Đời sống",
    topic: "Sinh hoạt hằng ngày",
    level: "N5",
    readMinutes: 2,
    displayDate: "Bài đọc Kotoba N5",
    sourceName: "Kotoba Original",
    sourceUrl: "",
    license: "Nội dung gốc thuộc Kotoba (CC BY 4.0 cho học viên)",
    summary: "Đoạn văn ngắn N5 kể về thói quen buổi sáng uống cà phê, đọc từ mới và đi tàu điện đến trường.",
    heroKicker: "N5 · SINH HOẠT HẰNG NGÀY",
    heroCaption: "Làm quen cấu trúc câu đơn giản với giờ giấc và phương tiện.",
    paragraphs: [
      {
        tokens: [
          { text: "私", reading: "わたし", vocabularyId: "n5-watashi" },
          { text: "は" },
          { text: "毎日", reading: "まいにち", vocabularyId: "n5-mainichi" },
          { text: "、朝六時半に起きます。顔を洗ってから、パンとコーヒーを食べたり飲んだりします。" },
        ],
        romaji: "Watashi wa mainichi, asa roku-ji han ni okimasu. Kao o aratte kara, pan to kōhī o tabetari nondari shimasu.",
        translation: "Mỗi ngày tôi thức dậy lúc 6 giờ rưỡi sáng. Sau khi rửa mặt, tôi ăn bánh mì và uống cà phê.",
      },
      {
        tokens: [
          { text: "七時半に家を出て、電車で" },
          { text: "駅", reading: "えき", vocabularyId: "n5-eki" },
          { text: "まで行きます。電車の" },
          { text: "時間", reading: "じかん", vocabularyId: "n5-jikan" },
          { text: "に" },
          { text: "日本語", reading: "にほんご", vocabularyId: "n5-nihongo" },
          { text: "の単語を十個覚えます。" },
        ],
        romaji: "Shichi-ji han ni ie o dete, densha de eki made ikimasu. Densha no jikan ni nihongo no tango o jukko oboemasu.",
        translation: "7 giờ rưỡi tôi ra khỏi nhà và đi tàu điện tới nhà ga. Trong thời gian đi tàu, tôi nhớ 10 từ vựng tiếng Nhật.",
      },
    ],
    vocabulary: [
      {
        id: "n5-watashi",
        word: "私",
        reading: "わたし",
        romaji: "watashi",
        hanViet: "TƯ",
        meaning: "Tôi",
        partOfSpeech: "Đại từ",
        level: "N5",
        example: "私はベトナムから来ました。",
        exampleTranslation: "Tôi đến từ Việt Nam.",
        relatedWords: ["私たち (chúng tôi)"],
      },
      {
        id: "n5-mainichi",
        word: "毎日",
        reading: "まいにち",
        romaji: "mainichi",
        hanViet: "MỖI NHẬT",
        meaning: "Mỗi ngày",
        partOfSpeech: "Danh từ · Phó từ",
        level: "N5",
        example: "毎日漢字を書きます。",
        exampleTranslation: "Mỗi ngày tôi đều viết Hán tự.",
        relatedWords: ["毎朝 (mỗi sáng)", "毎週 (mỗi tuần)"],
      },
      {
        id: "n5-eki",
        word: "駅",
        reading: "えき",
        romaji: "eki",
        hanViet: "DỊCH",
        meaning: "Nhà ga",
        partOfSpeech: "Danh từ",
        level: "N5",
        example: "駅で友達に会いました。",
        exampleTranslation: "Tôi đã gặp bạn ở nhà ga.",
        relatedWords: ["電車 (tàu điện)", "駅前 (trước ga)"],
      },
      {
        id: "n5-jikan",
        word: "時間",
        reading: "じかん",
        romaji: "jikan",
        hanViet: "THỜI GIAN",
        meaning: "Thời gian",
        partOfSpeech: "Danh từ",
        level: "N5",
        example: "自由な時間があります。",
        exampleTranslation: "Tôi có thời gian rảnh.",
        relatedWords: ["時計 (đồng hồ)"],
      },
      {
        id: "n5-nihongo",
        word: "日本語",
        reading: "にほんご",
        romaji: "nihongo",
        hanViet: "NHẬT BẢN NGỮ",
        meaning: "Tiếng Nhật",
        partOfSpeech: "Danh từ",
        level: "N5",
        example: "日本語の先生は親切です。",
        exampleTranslation: "Giáo viên tiếng Nhật rất tốt bụng.",
        relatedWords: ["英語 (tiếng Anh)", "ベトナム語 (tiếng Việt)"],
      },
    ],
    questions: [
      {
        id: "read-n5-q1",
        question: "Người viết làm gì trong thời gian ngồi tàu điện?",
        options: [
          "Nhớ 10 từ vựng tiếng Nhật",
          "Uống cà phê và ăn sáng",
          "Gặp gỡ bạn học ở công viên",
          "Ngủ bù 30 phút",
        ],
        answerIndex: 0,
        explanation: "Câu cuối viết: 電車の時間に日本語の単語を十個覚えます (Trong lúc đi tàu điện tôi nhớ 10 từ vựng tiếng Nhật).",
      },
    ],
  },
  // N4
  {
    id: "read-n4-library",
    title: "町の図書館の便利なサービス",
    titleReading: "まちのとしょかんのべんりなサービス",
    category: "Văn hóa",
    topic: "Cộng đồng & Đời sống",
    level: "N4",
    readMinutes: 3,
    displayDate: "Bài đọc Kotoba N4",
    sourceName: "Kotoba Original",
    sourceUrl: "",
    license: "Nội dung gốc thuộc Kotoba",
    summary: "Khám phá cách đặt trước sách trực tuyến và mượn tối đa 10 quyển tại thư viện địa phương.",
    heroKicker: "N4 · ĐỜI SỐNG TẠI NHẬT",
    heroCaption: "Luyện cấu trúc ～ことができる và ～てみる.",
    paragraphs: [
      {
        tokens: [
          { text: "先週、家の近くの図書館へ行ってみました。登録カードを無料で作ることができて、一度に十冊まで本を借りられます。" },
        ],
        romaji: "Senshū, ie no chikaku no toshokan e itte mimashita. Tōroku kādo o muryō de tsukuru koto ga dekite, ichido ni jissatsu made hon o kariraremasu.",
        translation: "Tuần trước tôi đã thử đi đến thư viện gần nhà. Tôi có thể làm thẻ miễn phí và mượn tối đa 10 quyển sách mỗi lần.",
      },
      {
        tokens: [
          { text: "借りたい本が見つからないときは、インターネットで" },
          { text: "予約", reading: "よやく", vocabularyId: "n4-yoyaku" },
          { text: "する" },
          { text: "予定", reading: "よてい", vocabularyId: "n4-yotei" },
          { text: "です。静かな部屋で" },
          { text: "勉強", reading: "べんきょう", vocabularyId: "n4-benkyo" },
          { text: "できるので、週末によく利用しています。" },
        ],
        romaji: "Karitai hon ga mitsukaranai toki wa, intānetto de yoyaku suru yotei desu. Shizuka na heya de benkyō dekiru node, shūmatsu ni yoku riyō shite imasu.",
        translation: "Khi không tìm thấy sách muốn mượn, tôi dự định đặt trước trên mạng. Vì có thể học trong phòng yên tĩnh nên cuối tuần tôi hay sử dụng nơi này.",
      },
    ],
    vocabulary: [
      {
        id: "n4-yoyaku",
        word: "予約",
        reading: "よやく",
        romaji: "yoyaku",
        hanViet: "DỰ ƯỚC",
        meaning: "Đặt trước (vé, sách, bàn ăn)",
        partOfSpeech: "Danh từ · Động từ する",
        level: "N4",
        example: "ホテルを予約しました。",
        exampleTranslation: "Tôi đã đặt trước khách sạn.",
        relatedWords: ["約束 (lời hứa)"],
      },
      {
        id: "n4-yotei",
        word: "予定",
        reading: "よてい",
        romaji: "yotei",
        hanViet: "DỰ ĐỊNH",
        meaning: "Dự định, kế hoạch",
        partOfSpeech: "Danh từ",
        level: "N4",
        example: "土曜日の予定はありますか。",
        exampleTranslation: "Thứ Bảy bạn có dự định gì không?",
        relatedWords: ["計画 (kế hoạch)"],
      },
      {
        id: "n4-benkyo",
        word: "勉強",
        reading: "べんきょう",
        romaji: "benkyō",
        hanViet: "MIỄN CƯỠNG",
        meaning: "Học tập",
        partOfSpeech: "Danh từ · Động từ する",
        level: "N4",
        example: "図書館で勉強すると集中できます。",
        exampleTranslation: "Học ở thư viện giúp tôi tập trung được.",
        relatedWords: ["復習 (ôn tập)", "予習 (chuẩn bị bài)"],
      },
    ],
    questions: [
      {
        id: "read-n4-q1",
        question: "Mỗi lần có thể mượn tối đa bao nhiêu quyển sách ở thư viện?",
        options: ["10 quyển", "5 quyển", "2 quyển", "Không giới hạn"],
        answerIndex: 0,
        explanation: "Đoạn 1 nêu rõ: 一度に十冊まで本を借りられます (có thể mượn tới 10 quyển mỗi lần).",
      },
    ],
  },
  // N3 Timed Progression Stage 1 (Short)
  {
    id: "n3-timed-1-email",
    title: "Luyện N3 #1 (Ngắn): Email đổi lịch họp phòng Kinh doanh",
    titleReading: "らいしゅうのきかくかいぎのにっていへんこうについて",
    category: "Công việc",
    topic: "Rèn đọc N3 có giờ",
    level: "N3",
    readMinutes: 3,
    timedLimitSeconds: 180,
    n3Stage: "short",
    n3DifficultyOrder: 1,
    displayDate: "Bài rèn N3 · Mức 1/4",
    sourceName: "Kotoba JLPT N3 Practice",
    sourceUrl: "",
    license: "Chuyển thể từ bộ luyện tập mô phỏng N3 nội bộ Kotoba",
    summary: "Bài đọc ngắn theo chuẩn Mondai 4 JLPT N3 (giới hạn 3 phút): đọc email thay đổi lịch họp và xác định việc cần làm trước.",
    heroKicker: "RÈN ĐỌC LÊN N3 · MỨC 1 (ĐOẢN VĂN · 3 PHÚT)",
    heroCaption: "Tập đọc nhanh thông báo công việc trong thời gian giới hạn.",
    paragraphs: [
      {
        tokens: [
          { text: "お疲れ様です。企画部の高橋です。来週月曜日に" },
          { text: "予定", reading: "よてい", vocabularyId: "n3-yotei" },
          { text: "していた「新商品企画会議」ですが、部長の出張日程が" },
          { text: "変更", reading: "へんこう", vocabularyId: "n3-henko" },
          { text: "になったため、水曜日の15時からに変更させていただきます。場所は第2会議室のままです。" },
        ],
        romaji: "Otsukaresama desu. Kikakubu no Takahashi desu. Raishū getsuyōbi ni yotei shite ita 'Shin-shōhin kikaku kaigi' desu ga, buchō no shutchō nittei ga henkō ni natta tame, suiyōbi no jūgo-ji kara ni henkō sasete itadakimasu. Basho wa dai-ni kaigishitsu no mama desu.",
        translation: "Chào mọi người, tôi là Takahashi ở phòng Kế hoạch. Cuộc họp 'Kế hoạch sản phẩm mới' dự kiến vào thứ Hai tuần sau xin phép được đổi sang 15 giờ thứ Tư do lịch công tác của trưởng phòng thay đổi. Địa điểm vẫn là phòng họp số 2.",
      },
      {
        tokens: [
          { text: "なお、会議資料は前日までにメールで共有しますので、各自事前に目を通しておいてください。日程の都合がつかない方は、明日17時までに高橋までご" },
          { text: "連絡", reading: "れんらく", vocabularyId: "n3-renraku" },
          { text: "をお願いいたします。" },
        ],
        romaji: "Nao, kaigi shiryō wa zenjitsu made ni mēru de kyōyū shimasu node, kakuji jizen ni me o tōshite oite kudasai. Nittei no tsugō ga tsukanai kata wa, ashita jūshichi-ji made ni Takahashi made go-renraku o onegai itashimasu.",
        translation: "Tài liệu họp sẽ được chia sẻ qua email trước một ngày, mọi người vui lòng xem trước. Ai không sắp xếp được lịch hãy liên hệ lại cho Takahashi trước 17 giờ ngày mai.",
      },
    ],
    vocabulary: [
      {
        id: "n3-yotei",
        word: "予定",
        reading: "よてい",
        romaji: "yotei",
        hanViet: "DỰ ĐỊNH",
        meaning: "Dự kiến, lịch trình",
        partOfSpeech: "Danh từ · Động từ する",
        level: "N3",
        example: "来週の予定を確認する。",
        exampleTranslation: "Xác nhận lịch trình tuần sau.",
        relatedWords: ["変更 (thay đổi)"],
      },
      {
        id: "n3-henko",
        word: "変更",
        reading: "へんこう",
        romaji: "henkō",
        hanViet: "BIẾN CANH",
        meaning: "Thay đổi (lịch, kế hoạch)",
        partOfSpeech: "Danh từ · Động từ する",
        level: "N3",
        example: "時間の変更を知らせる。",
        exampleTranslation: "Thông báo việc thay đổi giờ.",
        relatedWords: ["連絡 (liên lạc)"],
      },
      {
        id: "n3-renraku",
        word: "連絡",
        reading: "れんらく",
        romaji: "renraku",
        hanViet: "LIÊN LẠC",
        meaning: "Liên lạc, thông báo",
        partOfSpeech: "Danh từ · Động từ する",
        level: "N3",
        example: "明日までにご連絡ください。",
        exampleTranslation: "Vui lòng liên lạc trước ngày mai.",
        relatedWords: ["報告 (báo cáo)"],
      },
    ],
    questions: [
      {
        id: "n3-t1-q1",
        question: "Theo email của Takahashi, nhân viên phòng Kinh doanh cần làm gì trước tiên nếu không thể tham dự?",
        options: [
          "Liên hệ cho Takahashi trước 17 giờ ngày mai",
          "Đến phòng họp số 2 vào lúc 14 giờ thứ Hai",
          "Tự soạn tài liệu gửi trưởng phòng vào ngày mai",
          "Đặt lại phòng họp khác trong tuần tới",
        ],
        answerIndex: 0,
        explanation: "Email nêu rõ: 日程の都合がつかない方は、明日17時までに高橋までご連絡をお願いいたします.",
      },
    ],
  },
  // N3 Timed Progression Stage 2 (Medium)
  {
    id: "n3-timed-2-powernap",
    title: "Luyện N3 #2 (Trung văn): Giấc ngủ ngắn Power Nap",
    titleReading: "パワーナップと集中力",
    category: "Khoa học",
    topic: "Rèn đọc N3 có giờ",
    level: "N3",
    readMinutes: 5,
    timedLimitSeconds: 300,
    n3Stage: "medium",
    n3DifficultyOrder: 2,
    displayDate: "Bài rèn N3 · Mức 2/4",
    sourceName: "Kotoba JLPT N3 Practice",
    sourceUrl: "",
    license: "Chuyển thể từ bộ luyện tập mô phỏng N3 nội bộ Kotoba",
    summary: "Bài đọc trung bình theo chuẩn Mondai 5 JLPT N3 (giới hạn 5 phút) kèm 2 câu hỏi phân tích nguyên nhân & chi tiết.",
    heroKicker: "RÈN ĐỌC LÊN N3 · MỨC 2 (TRUNG VĂN · 5 PHÚT)",
    heroCaption: "Phân tích nhiều câu hỏi trong một bài đọc trung bình.",
    paragraphs: [
      {
        tokens: [
          { text: "昼食を食べた後、午後2時前後に急に強い眠気に襲われた" },
          { text: "経験", reading: "けいけん", vocabularyId: "n3-keiken" },
          { text: "は誰にでもあるだろう。これは人間の体内時計のリズムによるもので、意志の力だけで抑えるのは難しい。そこで注目されているのが「パワーナップ」と呼ばれる短い昼寝だ。" },
        ],
        romaji: "Chūshoku o tabeta ato, gogo ni-ji zengo ni kyū ni tsuyoi nemuke ni osowareta keiken wa dare ni demo aru darō. Kore wa ningen no tainai-dokei no rizumu ni yoru mono de, ishi no chikara dake de osaeru no wa muzukashii. Soko de chūmoku sarete iru no ga 'pawā nappu' to yobareru mijikai hirune da.",
        translation: "Chắc ai cũng từng có trải nghiệm bỗng nhiên buồn ngủ dữ dội vào khoảng 2 giờ chiều sau bữa trưa. Điều này là do nhịp đồng hồ sinh học của con người và khó kìm lại chỉ bằng ý chí. Vì thế, giấc ngủ trưa ngắn gọi là 'Power Nap' đang được chú ý.",
      },
      {
        tokens: [
          { text: "理想的な" },
          { text: "時間", reading: "じかん", vocabularyId: "n3-jikan" },
          { text: "は15分から20分程度とされている。30分以上眠ると「深い睡眠」に入り、起きた後に頭がぼーっとして集中力が下がるからだ。また、昼寝の直前に温かいコーヒーを飲んでおくと、20〜30分後にカフェインが効き始めてすっきり目覚められる。" },
        ],
        romaji: "Risōteki na jikan wa jūgo-fun kara nijuppun teido to sarete iru. Sanjuppun ijō nemuru to 'fukai suimin' ni hairi, okita ato ni atama ga bōtto shite shūchūryoku ga sagaru kara da. Mata, hirune no chokuzen ni atatakai kōhī o nonde oku to, nijū kara sanjuppun-go ni kafein ga kiki hajimete sukkiri mezamerareru.",
        translation: "Thời lượng lý tưởng là khoảng 15 đến 20 phút. Nếu ngủ trên 30 phút sẽ bước vào giấc ngủ sâu, khi dậy đầu óc mơ màng và giảm tập trung. Ngoài ra, uống một tách cà phê ấm ngay trước khi ngủ trưa giúp caffeine phát huy tác dụng sau 20–30 phút để tỉnh táo đúng lúc dậy.",
      },
    ],
    vocabulary: [
      {
        id: "n3-keiken",
        word: "経験",
        reading: "けいけん",
        romaji: "keiken",
        hanViet: "KINH NGHIỆM",
        meaning: "Kinh nghiệm, trải nghiệm",
        partOfSpeech: "Danh từ · Động từ する",
        level: "N3",
        example: "いい経験になりました。",
        exampleTranslation: "Đó là một trải nghiệm quý giá.",
        relatedWords: ["調査 (khảo sát)"],
      },
      {
        id: "n3-jikan",
        word: "時間",
        reading: "じかん",
        romaji: "jikan",
        hanViet: "THỜI GIAN",
        meaning: "Thời gian",
        partOfSpeech: "Danh từ",
        level: "N3",
        example: "睡眠時間を確保する。",
        exampleTranslation: "Đảm bảo thời gian ngủ.",
        relatedWords: ["予定 (dự kiến)"],
      },
    ],
    questions: [
      {
        id: "n3-t2-q1",
        question: "Vì sao không nên ngủ trưa quá 30 phút?",
        options: [
          "Vì sẽ vào giấc ngủ sâu khiến sau khi dậy bị giảm tập trung",
          "Vì ban đêm chắc chắn sẽ không ngủ được",
          "Vì caffeine mất tác dụng sau 20 phút",
          "Vì đồng nghiệp sẽ đánh giá là lười biếng",
        ],
        answerIndex: 0,
        explanation: "Đoạn 2 giải thích: 30分以上眠ると深い睡眠に入り、起きた後に集中力が下がる (vào giấc ngủ sâu nên dậy xong bị giảm tập trung).",
      },
      {
        id: "n3-t2-q2",
        question: "Uống cà phê ngay trước khi ngủ trưa có tác dụng gì?",
        options: [
          "Caffeine phát huy tác dụng sau 20–30 phút giúp tỉnh táo đúng lúc thức dậy",
          "Giúp rơi vào giấc ngủ sâu nhanh hơn ngay lập tức",
          "Thay thế hoàn toàn bữa ăn trưa",
          "Giúp não làm việc liên tục ngay cả khi đang ngủ",
        ],
        answerIndex: 0,
        explanation: "Đoạn 2 nêu: 20〜30分後にカフェインが効き始めてすっきり目覚められる.",
      },
    ],
  },
  // N3 Timed Progression Stage 3 (Long)
  {
    id: "n3-timed-3-reading-habit",
    title: "Luyện N3 #3 (Trường văn): Giá trị của sách giấy trong kỷ nguyên số",
    titleReading: "紙の本とデジタル時代の読書",
    category: "Văn hóa",
    topic: "Rèn đọc N3 có giờ",
    level: "N3",
    readMinutes: 6,
    timedLimitSeconds: 420,
    n3Stage: "long",
    n3DifficultyOrder: 3,
    displayDate: "Bài rèn N3 · Mức 3/4",
    sourceName: "Kotoba JLPT N3 Practice",
    sourceUrl: "",
    license: "Chuyển thể từ bộ luyện tập mô phỏng N3 nội bộ Kotoba",
    summary: "Bài đọc dài chuẩn Mondai 6 (giới hạn 7 phút): nắm thái độ, đối lập quan điểm và thông điệp cuối cùng của tác giả.",
    heroKicker: "RÈN ĐỌC LÊN N3 · MỨC 3 (TRƯỜNG VĂN · 7 PHÚT)",
    heroCaption: "Theo dõi mạch lập luận dài và phân biệt ý kiến thừa nhận với ý kiến chính.",
    paragraphs: [
      {
        tokens: [
          { text: "最近、スマートフォンで電子書籍を読む人が増えている。確かに、スマホなら何冊もの本を持ち歩けるし、暗い場所でも読めるという便利さがある。しかし、私はやはり紙の本が好きだ。" },
        ],
        romaji: "Saikin, sumātofon de denshi shoseki o yomu hito ga fuete iru. Tashika ni, sumaho nara nansatsu mo no hon o mochiarukeru shi, kurai basho de mo yomeru to iu benrisa ga aru. Shikashi, watashi wa yahari kami no hon ga suki da.",
        translation: "Gần đây người đọc sách điện tử trên smartphone ngày càng nhiều. Đúng là smartphone tiện ở chỗ mang được nhiều sách và đọc được nơi tối. Tuy nhiên, tôi vẫn thích sách giấy hơn.",
      },
      {
        tokens: [
          { text: "紙の本には、ページをめくる感触や紙のにおいがあり、読み進めるうちに「あとこれだけ残っている」と手で実感できる楽しさがある。読書は単に情報を得るためだけのものではなく、その本と過ごす" },
          { text: "時間", reading: "じかん", vocabularyId: "n3-l-jikan" },
          { text: "そのものを味わうことだと私は思っている。" },
        ],
        romaji: "Kami no hon ni wa, pēji o mekuru kanshoku ya kami no nioi ga ari, yomisusumeru uchi ni 'ato kore dake nokotte iru' to te de jikkan dekiru tanoshisa ga aru. Dokusho wa tan ni jōhō o eru tame dake no mono dewa naku, sono hon to sugosu jikan sono mono o ajiwau koto da to watashi wa omotte iru.",
        translation: "Ở sách giấy có cảm giác lật trang, mùi giấy và niềm vui cảm nhận bằng tay độ dày còn lại khi đọc. Tôi cho rằng đọc sách không chỉ để lấy thông tin mà là để thưởng thức chính khoảng thời gian gắn bó với cuốn sách đó.",
      },
    ],
    vocabulary: [
      {
        id: "n3-l-jikan",
        word: "時間",
        reading: "じかん",
        romaji: "jikan",
        hanViet: "THỜI GIAN",
        meaning: "Khoảng thời gian",
        partOfSpeech: "Danh từ",
        level: "N3",
        example: "本と過ごす時間を大切にする。",
        exampleTranslation: "Trân trọng khoảng thời gian bên trang sách.",
        relatedWords: ["読書 (đọc sách)"],
      },
    ],
    questions: [
      {
        id: "n3-t3-q1",
        question: "Theo tác giả, lý do lớn nhất khiến tác giả thích sách giấy là gì?",
        options: [
          "Có thể tận hưởng trải nghiệm lật trang và khoảng thời gian bên cuốn sách",
          "Vì sách điện tử không đọc được ở nơi thiếu ánh sáng",
          "Vì sách giấy giúp tìm kiếm thông tin nhanh hơn điện thoại",
          "Vì mang theo nhiều sách giấy nhẹ hơn smartphone",
        ],
        answerIndex: 0,
        explanation: "Tác giả thừa nhận smartphone tiện nhưng nhấn mạnh sách giấy cho cảm giác lật trang và thưởng thức thời gian đọc sách.",
      },
    ],
  },
  // N3 Timed Progression Stage 4 (Info Search)
  {
    id: "n3-timed-4-notice",
    title: "Luyện N3 #4 (Tra thông tin): Thông báo bảo trì đường ống nước",
    titleReading: "きゅうすいかんせいそうおよびてんけんのおしらせ",
    category: "Thông báo",
    topic: "Rèn đọc N3 có giờ",
    level: "N3",
    readMinutes: 4,
    timedLimitSeconds: 240,
    n3Stage: "info",
    n3DifficultyOrder: 4,
    displayDate: "Bài rèn N3 · Mức 4/4",
    sourceName: "Kotoba JLPT N3 Practice",
    sourceUrl: "",
    license: "Chuyển thể từ bộ luyện tập mô phỏng N3 nội bộ Kotoba",
    summary: "Bài rèn kỹ năng đọc lướt điều kiện & lưu ý thực tế (Mondai 7, giới hạn 4 phút).",
    heroKicker: "RÈN ĐỌC LÊN N3 · MỨC 4 (TÌM THÔNG TIN · 4 PHÚT)",
    heroCaption: "Đọc kỹ các điều khoản lưu ý để không chọn nhầm bẫy phủ định.",
    paragraphs: [
      {
        tokens: [
          { text: "【さくらマンション住民の皆様へ】下記の日程で給水管の清掃・" },
          { text: "点検", reading: "てんけん", vocabularyId: "n3-tenken" },
          { text: "を実施します。11月25日（土）午前10:00〜午後2:00の間は断水となります。" },
        ],
        romaji: "Sakura manshon jūmin no minasama e: Kaki no nittei de kyūsuikan no seisō / tenken o jisshi shimasu. Jūichigatsu nijūgonichi (do) gozen jū-ji kara gogo ni-ji no aida wa dansui to narimasu.",
        translation: "Gửi cư dân chung cư Sakura: Chúng tôi sẽ vệ sinh và kiểm tra đường ống cấp nước vào thứ Bảy 25/11 từ 10:00 đến 14:00. Trong thời gian này sẽ cúp nước.",
      },
      {
        tokens: [
          { text: "注意事項：1. 作業中は蛇口を絶対に開けないでください。2. 作業終了後、最初に使用する際は1分程度水を流してから飲用してください。3. 必要に応じて事前に水をためておいてください。" },
        ],
        romaji: "Chūi jikō: 1. Sagyō-chū wa jaguchi o zettai ni akenaide kudasai. 2. Sagyō shūryō-go, saisho ni shiyō suru sai wa ippun teido mizu o nagashite kara in'yō shite kudasai. 3. Hitsuyō ni ōjite jizen ni mizu o tamete oite kudasai.",
        translation: "Lưu ý: 1. Tuyệt đối không mở vòi trong khi thi công. 2. Sau khi xong, khi dùng lần đầu hãy xả nước khoảng 1 phút rồi mới uống. 3. Nếu cần hãy tích nước trước.",
      },
    ],
    vocabulary: [
      {
        id: "n3-tenken",
        word: "点検",
        reading: "てんけん",
        romaji: "tenken",
        hanViet: "ĐIỂM KIỂM",
        meaning: "Kiểm tra, bảo trì",
        partOfSpeech: "Danh từ · Động từ する",
        level: "N3",
        example: "設備を点検します。",
        exampleTranslation: "Tiến hành kiểm tra thiết bị.",
        relatedWords: ["調査 (điều tra)"],
      },
    ],
    questions: [
      {
        id: "n3-t4-q1",
        question: "Cư dân phải làm gì khi sử dụng nước lần đầu tiên sau khi bảo trì kết thúc?",
        options: [
          "Xả nước chảy khoảng 1 phút rồi mới dùng để uống",
          "Thỉnh thoảng mở vòi kiểm tra trong lúc đang sửa",
          "Ra khỏi căn hộ trước 10 giờ sáng",
          "Gọi ban quản lý đến sửa lại nhà vệ sinh",
        ],
        answerIndex: 0,
        explanation: "Mục 2 ghi rõ: 作業終了後、最初に使用する際は1分程度水を流してから飲用してください.",
      },
    ],
  },
  // N2
  {
    id: "read-n2-workstyle",
    title: "リモートワーク導入に伴う職場の変化",
    titleReading: "リモートワークどうにゅうにともなうしょくばのへんか",
    category: "Kinh tế · Công sở",
    topic: "Công việc tại Nhật",
    level: "N2",
    readMinutes: 5,
    displayDate: "Bài đọc Kotoba N2",
    sourceName: "Kotoba Original",
    sourceUrl: "",
    license: "Nội dung gốc thuộc Kotoba",
    summary: "Phân tích tác động tích cực và thách thức giao tiếp khi doanh nghiệp Nhật áp dụng làm việc từ xa.",
    heroKicker: "N2 · VĂN HÓA CÔNG SỞ",
    heroCaption: "Làm quen văn viết phân tích N2 với ～に伴って và ～にあたって.",
    paragraphs: [
      {
        tokens: [
          { text: "多くの企業がリモートワークを" },
          { text: "導入", reading: "どうにゅう", vocabularyId: "n2-donyu" },
          { text: "するにあたって、通勤時間の削減という大きな利点が生まれた。一方で、雑談の減少により新人が相談しにくくなるという課題も指摘されている。" },
        ],
        romaji: "Ōku no kigyō ga rimōto wāku o dōnyū suru ni atatte, tsūkin jikan no sakugen to iu ōkina riten ga umareta. Ippō de, zatsudan no genshō ni yori shinjin ga sōdan shi nikuku naru to iu kadai mo shiteki sarete iru.",
        translation: "Khi nhiều doanh nghiệp triển khai làm việc từ xa, lợi ích lớn về giảm thời gian đi lại đã xuất hiện. Mặt khác, vấn đề nhân viên mới khó trao đổi hơn do giảm trò chuyện tự nhiên cũng được chỉ ra.",
      },
    ],
    vocabulary: [
      {
        id: "n2-donyu",
        word: "導入",
        reading: "どうにゅう",
        romaji: "dōnyū",
        hanViet: "ĐẠO NHẬP",
        meaning: "Đưa vào áp dụng",
        partOfSpeech: "Danh từ · Động từ する",
        level: "N2",
        example: "新しい仕組みを導入する。",
        exampleTranslation: "Đưa cơ chế mới vào áp dụng.",
        relatedWords: ["雇用 (thuê lao động)", "復元 (khôi phục)"],
      },
    ],
    questions: [
      {
        id: "read-n2-q1",
        question: "Thách thức nào được nêu khi làm việc từ xa?",
        options: [
          "Nhân viên mới khó hỏi han trao đổi hơn do ít trò chuyện tự nhiên",
          "Thời gian đi làm tăng lên đáng kể",
          "Không thể sử dụng email công việc",
          "Mọi doanh nghiệp buộc phải đóng cửa văn phòng",
        ],
        answerIndex: 0,
        explanation: "Câu cuối nêu: 雑談の減少により新人が相談しにくくなるという課題.",
      },
    ],
  },
  // N1
  {
    id: "read-n1-language",
    title: "曖昧な表現の背後にある配慮と限界",
    titleReading: "あいまいなひょうげんのはいごにあるはいりょとげんかい",
    category: "Xã hội · Ngôn ngữ",
    topic: "Phân tích chuyên sâu",
    level: "N1",
    readMinutes: 6,
    displayDate: "Bài đọc Kotoba N1",
    sourceName: "Kotoba Original",
    sourceUrl: "",
    license: "Nội dung gốc thuộc Kotoba",
    summary: "Tiểu luận N1 bàn về ranh giới giữa sự tinh tế tránh va chạm và nguy cơ hiểu lầm trong giao tiếp đa văn hóa.",
    heroKicker: "N1 · TIỂU LUẬN NGÔN NGỮ",
    heroCaption: "Luyện đọc hiểu hàm ý và đánh giá hai mặt vấn đề chuẩn N1.",
    paragraphs: [
      {
        tokens: [
          { text: "日本語における" },
          { text: "曖昧", reading: "あいまい", vocabularyId: "n1-aimai" },
          { text: "な表現は、相手の立場を尊重する繊細な配慮から生まれることも少なくない。しかし、多国籍の現場では意思のずれが" },
          { text: "顕著", reading: "けんちょ", vocabularyId: "n1-kencho" },
          { text: "になりやすく、場面に応じた説明の工夫が求められる。" },
        ],
        romaji: "Nihongo ni okeru aimai na hyōgen wa, aite no tachiba o sonchō suru sensai na hairyo kara umareru koto mo sukunakunai. Shikashi, takokuseki no genba dewa ishi no zure ga kencho ni nari yasuku, bamen ni ōjita setsumei no kufū ga motomerareru.",
        translation: "Cách diễn đạt mơ hồ trong tiếng Nhật không hiếm khi bắt nguồn từ sự tinh tế tôn trọng lập trường đối phương. Tuy nhiên, tại môi trường đa quốc gia, độ lệch ý rất dễ bộc lộ rõ rệt, đòi hỏi sự linh hoạt điều chỉnh cách giải thích tùy tình huống.",
      },
    ],
    vocabulary: [
      {
        id: "n1-aimai",
        word: "曖昧",
        reading: "あいまい",
        romaji: "aimai",
        hanViet: "ÁI MUỘI",
        meaning: "Mơ hồ, không dứt khoát",
        partOfSpeech: "Tính từ な",
        level: "N1",
        example: "曖昧な返事は避けるべきだ。",
        exampleTranslation: "Nên tránh trả lời mập mờ.",
        relatedWords: ["繊細 (tinh tế)"],
      },
      {
        id: "n1-kencho",
        word: "顕著",
        reading: "けんちょ",
        romaji: "kencho",
        hanViet: "HIỂN TRỨ",
        meaning: "Rõ rệt, nổi bật",
        partOfSpeech: "Tính từ な",
        level: "N1",
        example: "差が顕著に表れた。",
        exampleTranslation: "Sự khác biệt hiện ra rõ rệt.",
        relatedWords: ["推進 (thúc đẩy)"],
      },
    ],
    questions: [
      {
        id: "read-n1-q1",
        question: "Quan điểm của tác giả về cách diễn đạt mơ hồ là gì?",
        options: [
          "Dù xuất phát từ sự tế nhị nhưng cần điều chỉnh rõ ràng hơn ở môi trường đa quốc gia",
          "Cần loại bỏ hoàn toàn trong mọi hoàn cảnh giao tiếp tiếng Nhật",
          "Không bao giờ gây ra hiểu nhầm ở công sở",
          "Chỉ người mới học mới dùng cách diễn đạt này",
        ],
        answerIndex: 0,
        explanation: "Tác giả ghi nhận yếu tố tôn trọng đối phương nhưng chỉ ra rủi ro lệch ý ở môi trường đa quốc gia nên cần giải thích phù hợp bối cảnh.",
      },
    ],
  },
];

export function getStaticArticleById(id: string): ReadingArticle | undefined {
  return STATIC_READING_ARTICLES.find((article) => article.id === id);
}
