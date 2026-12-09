import type { JlptLevel } from "@/types";

export interface ListeningSegment {
  id: string;
  speaker: string;
  ja: string;
  reading: string;
  vi: string;
}

export interface ListeningQuestion {
  id: string;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
  relevantSegmentId: string;
}

export interface ListeningTrack {
  id: string;
  level: JlptLevel;
  title: string;
  topic: string;
  durationLabel: string;
  audioUrl?: string;
  segments: ListeningSegment[];
  questions: ListeningQuestion[];
}

export const LISTENING_TRACKS: ListeningTrack[] = [
  {
    id: "listen-n5-1",
    level: "N5",
    title: "Đặt giờ hẹn gặp ở nhà ga",
    topic: "Giao tiếp hằng ngày",
    durationLabel: "1 phút",
    segments: [
      {
        id: "seg-n5-1",
        speaker: "Lan",
        ja: "もしもし、田中さん。明日、何時に駅で会いますか。",
        reading: "もしもし、たなかさん。あした、なんじにえきであいますか。",
        vi: "Alo anh Tanaka à. Ngày mai mấy giờ mình gặp nhau ở nhà ga vậy?",
      },
      {
        id: "seg-n5-2",
        speaker: "Tanaka",
        ja: "九時はどうですか。東口の前で待ちましょう。",
        reading: "くじはどうですか。ひがしぐちのまえでまちましょう。",
        vi: "9 giờ thì sao? Chúng ta đợi ở trước cửa Đông nhé.",
      },
      {
        id: "seg-n5-3",
        speaker: "Lan",
        ja: "はい、分かりました。九時に東口へ行きます。",
        reading: "はい、わかりました。くじにひがしぐちへいきます。",
        vi: "Vâng, tôi hiểu rồi. 9 giờ tôi sẽ đến cửa Đông.",
      },
    ],
    questions: [
      {
        id: "lq-n5-a",
        question: "Hai người hẹn gặp nhau lúc mấy giờ và ở đâu?",
        options: [
          "9 giờ ở trước cửa Đông nhà ga",
          "8 giờ ở cửa Tây nhà ga",
          "9 giờ 30 ở trước trường học",
          "10 giờ ở cửa Nam",
        ],
        answerIndex: 0,
        explanation: "Tanaka đề nghị: 九時はどうですか。東口の前で待ちましょう (9 giờ, trước cửa Đông).",
        relevantSegmentId: "seg-n5-2",
      },
    ],
  },
  {
    id: "listen-n4-1",
    level: "N4",
    title: "Hỏi đường tới thư viện thành phố",
    topic: "Đời sống tại Nhật",
    durationLabel: "1.5 phút",
    segments: [
      {
        id: "seg-n4-1",
        speaker: "Minh",
        ja: "すみません、市民図書館へはどう行けばいいですか。",
        reading: "すみません、しみんとしょかんへはどういけばいいですか。",
        vi: "Xin lỗi, tôi đi đến thư viện thành phố thế nào ạ?",
      },
      {
        id: "seg-n4-2",
        speaker: "Người dân",
        ja: "この道をまっすぐ行って、二つ目の信号を右に曲がってください。",
        reading: "このみちをまっすぐいって、ふたつめのしんごうをみぎにまがってください。",
        vi: "Bạn đi thẳng đường này, đến đèn giao thông thứ hai thì rẽ phải nhé.",
      },
      {
        id: "seg-n4-3",
        speaker: "Người dân",
        ja: "郵便局の隣に白い建物があります。それが図書館ですよ。",
        reading: "ゆうびんきょくのとなりにしろいたてものがあります。それがとしょかんですよ。",
        vi: "Bên cạnh bưu điện có tòa nhà màu trắng. Đó chính là thư viện đấy.",
      },
    ],
    questions: [
      {
        id: "lq-n4-a",
        question: "Người hỏi cần rẽ phải ở đâu?",
        options: [
          "Ở đèn giao thông thứ hai",
          "Ở đèn giao thông thứ nhất",
          "Ngay sau khi qua bưu điện",
          "Ở ngã tư cuối đường bên trái",
        ],
        answerIndex: 0,
        explanation: "Câu 2 nói rõ: 二つ目の信号を右に曲がってください (rẽ phải ở đèn tín hiệu thứ hai).",
        relevantSegmentId: "seg-n4-2",
      },
      {
        id: "lq-n4-b",
        question: "Thư viện nằm cạnh địa điểm nào?",
        options: ["Bưu điện", "Siêu thị", "Nhà ga", "Ngân hàng"],
        answerIndex: 0,
        explanation: "Câu 3 nói: 郵便局の隣に白い建物があります (bên cạnh bưu điện là tòa nhà trắng).",
        relevantSegmentId: "seg-n4-3",
      },
    ],
  },
  {
    id: "listen-n3-1",
    level: "N3",
    title: "Thông báo đổi phòng họp & chuẩn bị tài liệu",
    topic: "Công việc văn phòng",
    durationLabel: "2 phút",
    segments: [
      {
        id: "seg-n3-1",
        speaker: "Trưởng nhóm",
        ja: "今日の午後の打ち合わせですが、第三会議室が使えなくなりました。",
        reading: "きょうのごごのうちあわせですが、だいさんかいぎしつがつかえなくなりました。",
        vi: "Về buổi trao đổi chiều nay, phòng họp số 3 hiện không dùng được nữa.",
      },
      {
        id: "seg-n3-2",
        speaker: "Trưởng nhóm",
        ja: "代わりに四階の小さい会議室に変更します。時間は二時のままです。",
        reading: "かわりによんかいのちいさいかいぎしつにへんこうします。じかんはにじのままです。",
        vi: "Thay vào đó mình chuyển sang phòng họp nhỏ ở tầng 4. Giờ vẫn giữ nguyên 2 giờ.",
      },
      {
        id: "seg-n3-3",
        speaker: "Trưởng nhóm",
        ja: "各自、先週配った資料を忘れずに持ってきてください。",
        reading: "かくじ、せんしゅうくばったしりょうをわすれずにもってきてください。",
        vi: "Mỗi người nhớ mang theo tài liệu đã phát tuần trước đừng quên nhé.",
      },
    ],
    questions: [
      {
        id: "lq-n3-a",
        question: "Cuộc họp chiều nay diễn ra ở đâu và lúc mấy giờ?",
        options: [
          "Phòng họp nhỏ tầng 4, lúc 2 giờ chiều",
          "Phòng họp số 3, lúc 3 giờ chiều",
          "Phòng họp lớn tầng 4, lúc 1 giờ chiều",
          "Hoãn sang tuần sau",
        ],
        answerIndex: 0,
        explanation: "Đoạn 2 nói chuyển sang 四階の小さい会議室 và giờ giữ nguyên 2 giờ.",
        relevantSegmentId: "seg-n3-2",
      },
      {
        id: "lq-n3-b",
        question: "Mọi người cần mang theo gì?",
        options: [
          "Tài liệu đã phát tuần trước",
          "Báo cáo tháng trước",
          "Máy chiếu dự phòng",
          "Hợp đồng mới ký",
        ],
        answerIndex: 0,
        explanation: "Đoạn 3 nhắc: 先週配った資料を忘れずに持ってきてください.",
        relevantSegmentId: "seg-n3-3",
      },
    ],
  },
  {
    id: "listen-n2-1",
    level: "N2",
    title: "Trao đổi về việc triển khai hệ thống chấm công mới",
    topic: "Doanh nghiệp & Công nghệ",
    durationLabel: "2 phút",
    segments: [
      {
        id: "seg-n2-1",
        speaker: "Nhân sự",
        ja: "来月から新しい勤怠システムを導入するにあたって、今週中に登録を済ませてください。",
        reading: "らいげつからあたらしいきんたいシステムをどうにゅうするにあたって、こんしゅうちゅうにとうろくをすませてください。",
        vi: "Nhân dịp triển khai hệ thống chấm công mới từ tháng sau, mọi người hãy hoàn tất đăng ký trong tuần này.",
      },
      {
        id: "seg-n2-2",
        speaker: "Nhân viên",
        ja: "エラーが出て登録できない場合は、情報システム部へ連絡すればいいですか。",
        reading: "エラーがでてとうろくできないばあいは、じょうほうシステムぶへれんらくすればいいですか。",
        vi: "Nếu bị lỗi không đăng ký được thì liên hệ phòng Hệ thống thông tin phải không ạ?",
      },
      {
        id: "seg-n2-3",
        speaker: "Nhân sự",
        ja: "はい、スクリーンショットを添付してメールでお知らせください。",
        reading: "はい、スクリーンショットをてんぷしてメールでおしらせください。",
        vi: "Đúng rồi, hãy đính kèm ảnh chụp màn hình và báo qua email nhé.",
      },
    ],
    questions: [
      {
        id: "lq-n2-a",
        question: "Khi gặp lỗi không đăng ký được hệ thống mới, nhân viên phải làm gì?",
        options: [
          "Gửi email kèm ảnh chụp màn hình cho phòng Hệ thống thông tin",
          "Chờ sang tháng sau rồi tự đăng ký lại",
          "Gọi điện thoại trực tiếp cho giám đốc",
          "Dùng lại hệ thống cũ vĩnh viễn",
        ],
        answerIndex: 0,
        explanation: "Nhân sự hướng dẫn: スクリーンショットを添付してメールでお知らせください.",
        relevantSegmentId: "seg-n2-3",
      },
    ],
  },
  {
    id: "listen-n1-1",
    level: "N1",
    title: "Thảo luận về tính bền vững của du lịch địa phương",
    topic: "Xã hội & Chính sách",
    durationLabel: "2.5 phút",
    segments: [
      {
        id: "seg-n1-1",
        speaker: "Chuyên gia",
        ja: "観光客の急増に伴い、地域住民の生活環境への負担が顕著になっています。",
        reading: "かんこうきゃくのきゅうぞうにともない、ちいきじゅうみんのせいかつかんきょうへのふたんがけんちょになっています。",
        vi: "Cùng với sự tăng vọt của du khách, gánh nặng lên môi trường sống của cư dân địa phương đang trở nên rõ rệt.",
      },
      {
        id: "seg-n1-2",
        speaker: "Chuyên gia",
        ja: "経済効果だけでなく、その土地ならではの暮らしを守る規制の見直しが急務だといえます。",
        reading: "けいざいこうかだけでなく、そのとちならではのくらしをまもるきせいのみなおしがきゅうむだといえます。",
        vi: "Có thể nói việc rà soát quy định để bảo vệ nếp sống đặc trưng của địa phương, chứ không chỉ chạy theo hiệu quả kinh tế, đang là nhiệm vụ cấp bách.",
      },
    ],
    questions: [
      {
        id: "lq-n1-a",
        question: "Chuyên gia nhấn mạnh điều gì đang là nhiệm vụ cấp bách?",
        options: [
          "Rà soát quy định để vừa cân bằng kinh tế vừa bảo vệ đời sống đặc trưng địa phương",
          "Ngừng đón toàn bộ khách du lịch ngay lập tức",
          "Chỉ tập trung tăng doanh thu du lịch bằng mọi giá",
          "Xây thêm nhiều trung tâm thương mại lớn",
        ],
        answerIndex: 0,
        explanation: "Câu 2 nêu: 経済効果だけでなく、その土地ならではの暮らしを守る規制の見直しが急務だ.",
        relevantSegmentId: "seg-n1-2",
      },
    ],
  },
];
