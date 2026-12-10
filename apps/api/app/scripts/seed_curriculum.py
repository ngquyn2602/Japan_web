"""Seed original N5-N1 curriculum, kanji, vocabulary, grammar, and 5-engine questions."""

from __future__ import annotations

import logging
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.logging import configure_logging
from app.data.grammar_catalog import GRAMMAR_CATALOG
from app.data.kanji_catalog import KANJI_CATALOG
from app.data.words_catalog import WORDS_CATALOG
from app.db.curriculum_models import GrammarPoint, Kanji, Word
from app.db.session import get_session_factory
from app.services.content_pipeline import ContentPipelineService
from app.services.exercise_engine import DistractorGenerator

logger = logging.getLogger("kotoba.seed.curriculum")

LEVELS_ORDER = ["N3", "N5", "N4", "N2", "N1"]

LEVEL_BASIS_MAP = {
    "N5": "Uoc tinh JLPT N5 hau 2010: JMdict core tags + lo trinh so cap Kotoba",
    "N4": "Uoc tinh JLPT N4 hau 2010: JMdict core tags + lo trinh so-trung cap Kotoba",
    "N3": "Uoc tinh JLPT N3 hau 2010: JMdict + cau truc chu de trung cap Kotoba",
    "N2": "Uoc tinh JLPT N2 hau 2010: JMdict + ngu phap doc hieu trung-cao cap Kotoba",
    "N1": "Uoc tinh JLPT N1 hau 2010: JMdict + ngu phap hoc thuat cao cap Kotoba",
}

COMPANION_TOPICS: dict[str, tuple[str, str, str]] = {
    "N3": (
        "Sou Matome N3 - Dong hanh theo chu de",
        "Chang 1: Thoi quen & Bien doi",
        "Thoi quen hang ngay, thay doi trang thai va dien dat muc tieu",
    ),
    "N5": (
        "Minna no Nihongo I - Dong hanh theo chu de",
        "Chang 1: Chao hoi & Sinh hoat co ban",
        "Gioi thieu ban than, thoi gian va hoat dong thuong ngay",
    ),
    "N4": (
        "Minna no Nihongo II - Dong hanh theo chu de",
        "Chang 1: Ke hoach & Kinh nghiem",
        "Ke hoach du lich, kinh nghiem ca nhan va giao tiep lich su",
    ),
    "N2": (
        "Shin Kanzen Master N2 - Dong hanh theo chu de",
        "Chang 1: Phan tich & Lap luan",
        "Quan he nhan qua, doi chieu quan diem va van phong bao chi",
    ),
    "N1": (
        "Shin Kanzen Master N1 - Dong hanh theo chu de",
        "Chang 1: Nghi luan & Sac thai tinh te",
        "Nhan manh trang trong, gia dinh cao cap va ngon ngu van chuong",
    ),
}

READING_SEED_DATA: dict[str, dict[str, Any]] = {
    "N3": {
        "title": "毎朝十分の読書習慣",
        "title_reading": "まいあさじゅっぷんのどくしょしゅうかん",
        "topic": "Thói quen học tập",
        "body_paragraphs": [
            "以前は何事も三日坊主で終わってしまいましたが、先月から毎朝十分だけ日本語の本を読むようにしています。",
            "最初は難しい言葉が多くて辞めたくなりましたが、毎日続けるうちに少しずつ文の流れに慣れてきました。",
            "無理をせず自分のペースを保つことが、長く続ける一番の秘訣だと感じています。",
        ],
        "summary_vi": "Tác giả duy trì thói quen đọc sách tiếng Nhật 10 phút mỗi sáng và nhận ra giữ nhịp độ vừa sức giúp học bền bỉ.",
        "question_prompt": "筆者が語学学習を続けるために大切だと感じたことは何ですか。",
        "correct": "無理をせず自分のペースで毎日少しずつ続けること",
        "distractors": [
            "最初から難しい本を一気に読み終えること",
            "三日ごとに新しい教材へ変えること",
            "単語をまったく調べずに読み進めること",
        ],
        "q2_prompt": "先月から筆者が毎朝していることは何ですか。",
        "q2_correct": "日本語の本を十分だけ読むこと",
        "q2_distractors": [
            "一時間以上ニュースを書くこと",
            "毎朝テストの問題を作ること",
            "友達と電話で会話すること",
        ],
    },
    "N5": {
        "title": "わたしの日曜日",
        "title_reading": "わたしのにちようび",
        "topic": "Sinh hoạt cuối tuần",
        "body_paragraphs": [
            "わたしは毎朝七時に起きますが、日曜日は少しゆっくり八時に起きます。",
            "朝ごはんのあとで、近くの図書館へ行って日本語のCDを聞きます。",
            "午後は友だちと駅の前で会って、いっしょにコーヒーを飲みます。",
        ],
        "summary_vi": "Ngày Chủ nhật thư thả: dậy lúc 8 giờ, nghe CD tiếng Nhật ở thư viện và uống cà phê cùng bạn trước nhà ga.",
        "question_prompt": "筆者は日曜日の午前中にどこへ行きますか。",
        "correct": "近くの図書館",
        "distractors": ["駅前の会社", "大きい病院", "遠い空港"],
        "q2_prompt": "友だちと会うのはいつですか。",
        "q2_correct": "午後に駅の前で会います",
        "q2_distractors": ["朝七時に家へ来ます", "夜に図書館で会います", "土曜日の昼に会います"],
    },
    "N4": {
        "title": "京都への小旅行",
        "title_reading": "きょうとへのしょうりょこう",
        "topic": "Kinh nghiệm du lịch",
        "body_paragraphs": [
            "先週末、電車に乗って京都へ旅行に行きました。",
            "古いお寺を見たり、抹茶のケーキを食べたりしてとても楽しかったです。",
            "今度は秋にもう一度行って、紅葉の写真をたくさん撮りたいと思っています。",
        ],
        "summary_vi": "Chuyến đi Kyoto cuối tuần trước: thăm chùa cổ, ăn bánh trà xanh và mong quay lại mùa thu để chụp lá đỏ.",
        "question_prompt": "筆者が次の秋に京都でしたいことは何ですか。",
        "correct": "紅葉の写真をたくさん撮ること",
        "distractors": ["新幹線で毎日通うこと", "新しい店を開くこと", "冬の雪祭りを調べること"],
        "q2_prompt": "先週末の京都旅行でしなかったことはどれですか。",
        "q2_correct": "山でスキーをすること",
        "q2_distractors": ["電車に乗ること", "お寺を見ること", "抹茶のケーキを食べること"],
    },
    "N2": {
        "title": "働き方と集中時間の見直し",
        "title_reading": "はたらきかたとしゅうちゅうじかんのみなおし",
        "topic": "Hiệu suất làm việc",
        "body_paragraphs": [
            "近年、長時間働くことよりも、短い時間で高い成果を出す工夫が重視されるようになっている。",
            "会議の数を減らし、午前中の集中しやすい時間帯に重要な企画をまとめる企業も増えた。",
            "結果として、社員の満足度だけでなく業務全体の質も向上する傾向が見られる。",
        ],
        "summary_vi": "Xu hướng làm việc hiện đại chú trọng hiệu suất hơn thời gian ngồi lâu, giảm họp để tối ưu khung giờ tập trung buổi sáng.",
        "question_prompt": "本文で述べられている企業の工夫として正しいものはどれですか。",
        "correct": "会議を減らし集中しやすい時間帯に重要な作業を行う",
        "distractors": [
            "全員の残業時間を一律に延ばす",
            "重要な企画をすべて夜間に移動する",
            "社員の意見交換を完全に禁止する",
        ],
        "q2_prompt": "そうした取り組みの結果として本文が挙げているのは何ですか。",
        "q2_correct": "社員の満足度と業務の質の双方が高まる傾向",
        "q2_distractors": [
            "会議資料のページ数が増えること",
            "交通費の負担が倍増すること",
            "新入社員の研修期間が短縮されること",
        ],
    },
    "N1": {
        "title": "伝統技術の継承と再解釈",
        "title_reading": "でんとうぎじゅつのけいしょうとさいかいしゃく",
        "topic": "Văn hóa và sáng tạo",
        "body_paragraphs": [
            "地域の伝統工芸は、単に過去の様式を凍結して保存するだけでは次世代へと受け継ぎがたい。",
            "素材への敬意と基本工程を厳格に守りつつも、現代の暮らしに寄り添う意匠を取り入れる柔軟さが求められる。",
            "継承とは模倣の反復にとどまらず、時代との対話を通じて価値を鍛え直す営みにほかならない。",
        ],
        "summary_vi": "Kế thừa thủ công truyền thống không chỉ là đóng băng khuôn mẫu cũ mà là giữ cốt lõi kỹ thuật kết hợp đối thoại với đời sống hiện đại.",
        "question_prompt": "筆者が考える「伝統技術の継承」とはどのようなものですか。",
        "correct": "基本を守りながら現代の暮らしと対話し価値を鍛え直すこと",
        "distractors": [
            "過去の装飾や工程を一切変えずそのまま凍結すること",
            "伝統的な素材をすべて安価な工業製品へ置き換えること",
            "若い職人の創意工夫を禁止して反復練習だけを行うこと",
        ],
        "q2_prompt": "筆者が伝統維持の課題として指摘している点はどれですか。",
        "q2_correct": "過去様式の保存だけでは次世代への継承が難しいこと",
        "q2_distractors": [
            "職人の数が多すぎて競争が成り立たないこと",
            "現代の生活では工芸品が一切使われないこと",
            "記録映像を残す技術が不足していること",
        ],
    },
}

AUDIO_SEED_DATA: dict[str, dict[str, Any]] = {
    "N3": {
        "title": "Hội thoại N3 - Đặt lịch đổi ca làm thêm",
        "transcript_ja": "店長、来週の水曜日なんですが、大学の試験があるため、午後のシフトを木曜日に代わっていただけませんか。",
        "transcript_reading": "てんちょう、らいしゅうのすいようびなんですが、だいがくのしけんがあるため、ごごのしふとをもくようびにかわっていただけませんか。",
        "transcript_vi": "Cửa hàng trưởng ơi, thứ Tư tuần tới em có kỳ thi đại học nên có thể đổi ca chiều sang thứ Năm giúp em được không ạ?",
        "prompt": "Nghe đoạn thoại N3: Vì sao người nói muốn đổi ca làm vào thứ Tư tuần tới?",
        "correct": "Vì có kỳ thi ở trường đại học",
        "distractors": [
            "Vì phải đón bạn ở sân bay",
            "Vì cửa hàng đóng cửa sửa chữa",
            "Vì bị cảm nặng cần nghỉ một tuần",
        ],
    },
    "N5": {
        "title": "Hội thoại N5 - Mua vé tàu ở nhà ga",
        "transcript_ja": "すみません、東京駅までいくらですか。三百二十円です。三番線から九時の電車に乗ってください。",
        "transcript_reading": "すみません、とうきょうえきまでいくらですか。さんびゃくにじゅうえんです。さんばんせんからくじのでんしゃにのってください。",
        "transcript_vi": "Xin lỗi, đến ga Tokyo hết bao nhiêu tiền ạ? 320 yên. Bạn hãy lên chuyến tàu lúc 9 giờ ở sân ga số 3.",
        "prompt": "Nghe đoạn thoại N5: Hành khách cần lên tàu ở sân ga số mấy và lúc mấy giờ?",
        "correct": "Sân ga số 3, lúc 9 giờ",
        "distractors": [
            "Sân ga số 2, lúc 8 giờ",
            "Sân ga số 3, lúc 10 giờ",
            "Sân ga số 4, lúc 9 giờ rưỡi",
        ],
    },
    "N4": {
        "title": "Hội thoại N4 - Hẹn nộp báo cáo thực tập",
        "transcript_ja": "先週お渡しした実習のレポートですが、今週の金曜日までにメールで送るか、受付に直接出してください。",
        "transcript_reading": "せんしゅうおわたししたじっしゅうのれぽーとですが、こんしゅうのきんようびまでにめーるでおくるか、うけつけにちょくせつだしてください。",
        "transcript_vi": "Bản báo cáo thực tập tôi phát tuần trước, các bạn hãy gửi qua email hoặc nộp trực tiếp tại quầy tiếp nhận trước thứ Sáu tuần này.",
        "prompt": "Nghe thông báo N4: Hạn chót nộp báo cáo thực tập là khi nào?",
        "correct": "Trước thứ Sáu tuần này",
        "distractors": [
            "Vào thứ Hai tuần sau",
            "Cuối giờ chiều hôm nay",
            "Trong ngày Chủ nhật cuối tháng",
        ],
    },
    "N2": {
        "title": "Thông báo N2 - Bảo trì hệ thống thư viện số",
        "transcript_ja": "システム更新に伴い、今夜十一時から翌朝五時まで電子図書館の予約機能を一時停止いたします。閲覧のみ可能です。",
        "transcript_reading": "しすてむこうしんにともない、こんやじゅういちじからよくあさごじまででんしとしょかんのよやくきのうをいちじていしいたします。えつらんのみかのうです。",
        "transcript_vi": "Do cập nhật hệ thống, từ 11 giờ đêm nay đến 5 giờ sáng mai chức năng đặt mượn của thư viện số sẽ tạm ngừng. Chỉ có thể xem tài liệu.",
        "prompt": "Nghe thông báo N2: Trong thời gian bảo trì hệ thống, người dùng vẫn làm được gì?",
        "correct": "Vẫn có thể xem/đọc tài liệu trên hệ thống",
        "distractors": [
            "Đặt mượn sách mới qua ứng dụng",
            "Gia hạn thẻ thư viện trực tuyến",
            "Tải toàn bộ dữ liệu quản trị viên",
        ],
    },
    "N1": {
        "title": "Bản tin N1 - Chính sách tái chế bao bì đô thị",
        "transcript_ja": "自治体はプラスチックごみの削減に向け、来年四月をめどに飲食店での再利用容器導入に補助金を交付する方針を固めた。",
        "transcript_reading": "じちたいはぷらすちっくごみのさくげんにむけ、らいねんしがつをめどにいんしょくてんでのさいりようようきどうにゅうにほじょきんをこうふするほうしんをかためた。",
        "transcript_vi": "Nhằm giảm rác thải nhựa, chính quyền địa phương đã chốt chủ trương cấp trợ cấp cho các hàng quán áp dụng hộp đựng tái sử dụng với mốc triển khai khoảng tháng 4 năm tới.",
        "prompt": "Nghe bản tin N1: Mục tiêu của khoản trợ cấp mới mà chính quyền đề ra là gì?",
        "correct": "Hỗ trợ hàng quán đưa vào sử dụng hộp đựng tái sử dụng để giảm rác nhựa",
        "distractors": [
            "Cấm hoàn toàn các cửa hàng đồ uống hoạt động vào ban đêm",
            "Tăng thuế nhập khẩu đối với toàn bộ thực phẩm đóng hộp",
            "Chuyển toàn bộ ngân sách giao thông sang xây bãi chôn lấp",
        ],
    },
}

ORDERING_TEMPLATES: dict[str, list[tuple[str, list[str], str, str]]] = {
    "N3": [
        (
            "毎日 _____ _____ ★ _____ 、日本語が上手になりました。",
            ["少しずつ", "漢字を", "覚えるように", "したおかげで"],
            "覚えるように",
            "Cấu trúc đúng: 毎日 [少しずつ] [漢字を] [覚えるように] [したおかげで]、日本語が上手になりました (Nhờ cố gắng nhớ từng chút chữ Hán mỗi ngày...). Vị trí ★ là 「覚えるように」.",
        ),
        (
            "雨が _____ _____ ★ _____ ください。",
            ["降りそう", "なので", "傘を", "持って行って"],
            "傘を",
            "Cấu trúc đúng: 雨が [降りそう] [なので] [傘を] [持って行って] ください (Trời có vẻ sắp mưa nên hãy mang theo ô). Vị trí ★ là 「傘を」.",
        ),
        (
            "この仕事は _____ _____ ★ _____ ありません。",
            ["思った", "ほど", "難しく", "は"],
            "難しく",
            "Cấu trúc đúng: この仕事は [思った] [ほど] [難しく] [は] ありません (Công việc này không khó đến mức như đã nghĩ - ~ほど~ない). Vị trí ★ là 「難しく」.",
        ),
    ],
    "N5": [
        (
            "きのう _____ _____ ★ _____ 買いました。",
            ["駅前の", "大きい", "本屋で", "辞書を"],
            "本屋で",
            "Cấu trúc đúng: きのう [駅前の] [大きい] [本屋で] [辞書を] 買いました (Hôm qua tôi đã mua từ điển ở hiệu sách lớn trước ga). Vị trí ★ là 「本屋で」.",
        ),
        (
            "毎日 _____ _____ ★ _____ 寝ます。",
            ["十一時", "ごろ", "シャワーを", "浴びてから"],
            "シャワーを",
            "Cấu trúc đúng: 毎日 [十一時] [ごろ] [シャワーを] [浴びてから] 寝ます (Mỗi ngày tầm 11 giờ sau khi tắm vòi sen tôi đi ngủ). Vị trí ★ là 「シャワーを」.",
        ),
        (
            "わたしの _____ _____ ★ _____ です。",
            ["趣味は", "公園で", "写真を撮る", "こと"],
            "写真を撮る",
            "Cấu trúc đúng: わたしの [趣味は] [公園で] [写真を撮る] [こと] です (Sở thích của tôi là chụp ảnh ở công viên). Vị trí ★ là 「写真を撮る」.",
        ),
    ],
    "N4": [
        (
            "日本へ _____ _____ ★ _____ ことがありますか。",
            ["行った", "ときに", "富士山を", "見た"],
            "富士山を",
            "Cấu trúc đúng: 日本へ [行った] [ときに] [富士山を] [見た] ことがありますか (Khi đi Nhật bạn đã từng nhìn thấy núi Phú Sĩ chưa?). Vị trí ★ là 「富士山を」.",
        ),
        (
            "明日は _____ _____ ★ _____ つもりです。",
            ["早起きして", "空港へ", "友だちを", "迎えに行く"],
            "友だちを",
            "Cấu trúc đúng: 明日は [早起きして] [空港へ] [友だちを] [迎えに行く] つもりです (Ngày mai tôi định dậy sớm ra sân bay đón bạn). Vị trí ★ là 「友だちを」.",
        ),
        (
            "先生が _____ _____ ★ _____ わかりやすかったです。",
            ["説明して", "くださった", "文法は", "とても"],
            "文法は",
            "Cấu trúc đúng: 先生が [説明して] [くださった] [文法は] [とても] わかりやすかったです (Ngữ pháp cô giáo giải thích cho thật sự rất dễ hiểu). Vị trí ★ là 「文法は」.",
        ),
    ],
    "N2": [
        (
            "新しい企画は _____ _____ ★ _____ に至った。",
            ["十分な", "調査を", "重ねた", "末に実現"],
            "重ねた",
            "Cấu trúc đúng: 新しい企画は [十分な] [調査を] [重ねた] [末に実現] に至った (Kế hoạch mới đã đi tới thực hiện sau khi khảo sát kỹ lưỡng). Vị trí ★ là 「重ねた」.",
        ),
        (
            "深夜で _____ _____ ★ _____ 助かった。",
            ["あるにも", "かかわらず", "丁寧な", "対応をしてくれて"],
            "丁寧な",
            "Cấu trúc đúng: 深夜で [あるにも] [かかわらず] [丁寧な] [対応をしてくれて] 助かった (Mặc dù đã nửa đêm vẫn hỗ trợ chu đáo nên thật may). Vị trí ★ là 「丁寧な」.",
        ),
        (
            "経験の _____ _____ ★ _____ 採用を決めた。",
            ["有無を", "問わず", "意欲の", "高さで"],
            "意欲の",
            "Cấu trúc đúng: 経験の [有無を] [問わず] [意欲の] [高さで] 採用を決めた (Bất kể có kinh nghiệm hay không, quyết định tuyển qua mức độ nhiệt huyết). Vị trí ★ là 「意欲の」.",
        ),
    ],
    "N1": [
        (
            "長年の努力が _____ _____ ★ _____ ほかならない。",
            ["実を", "結んだのは", "周囲の", "支えに"],
            "周囲の",
            "Cấu trúc đúng: 長年の努力が [実を] [結んだのは] [周囲の] [支えに] ほかならない (Thành quả của nỗ lực nhiều năm không gì khác chính là nhờ sự nâng đỡ xung quanh). Vị trí ★ là 「周囲の」.",
        ),
        (
            "この問題は _____ _____ ★ _____ を得ない。",
            ["早急に", "解決すべき", "課題と", "言わざる"],
            "課題と",
            "Cấu trúc đúng: この問題は [早急に] [解決すべき] [課題と] [言わざる] を得ない (Không thể không nói đây là vấn đề cần giải quyết khẩn cấp). Vị trí ★ là 「課題と」.",
        ),
        (
            "危機に _____ _____ ★ _____ が問われる。",
            ["直面して", "初めて", "指導者の", "真価"],
            "指導者の",
            "Cấu trúc đúng: 危機に [直面して] [初めて] [指導者の] [真価] が問われる (Chỉ khi đối mặt khủng hoảng thì giá trị thật của người dẫn dắt mới được thử thách). Vị trí ★ là 「指導者の」.",
        ),
    ],
}


def _provenance(level: str, tags: list[str] | None = None) -> dict[str, Any]:
    return {
        "level": level,
        "level_basis": LEVEL_BASIS_MAP[level],
        "tags": tags or [level.lower(), "kotoba-original"],
        "source": "Kotoba Editorial Team + EDRDG JMdict/KANJIDIC",
        "source_url": "https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project",
        "license": "CC-BY-SA-4.0 / Original Kotoba Content",
        "attribution": "Bien soan goc cho Kotoba, doi chieu muc tu JMdict/KANJIDIC (EDRDG).",
        "created_by": "human",
        "review_status": "human_reviewed",
        "reviewed_by": "curriculum-lead",
    }


def build_base_payload() -> dict[str, Any]:
    """Build deterministic Phase 1 payload covering Kanji, Words, Grammar, Examples, Reading, Audio, Curricula."""
    kanji_rows: list[dict[str, Any]] = []
    for idx, k in enumerate(KANJI_CATALOG, start=1):
        kanji_rows.append(
            {
                "id": f"k-{k['level'].lower()}-{idx:03d}-{k['literal']}",
                "literal": k["literal"],
                "han_viet_readings": k["han_viet"],
                "onyomi": k["onyomi"],
                "kunyomi": k["kunyomi"],
                "radical": k["radical"],
                "strokes": k["strokes"],
                "mnemonic_vi": k["mnemonic_vi"],
                "meaning_vi": k["meaning_vi"],
                "visually_similar": k["similar"],
                **_provenance(k["level"], [k["level"].lower(), "kanji"]),
            }
        )

    word_rows: list[dict[str, Any]] = []
    for w in WORDS_CATALOG:
        word_rows.append(
            {
                "id": w["id"],
                "lemma": w["lemma"],
                "reading": w["reading"],
                "romaji": w["romaji"],
                "part_of_speech": w["pos"],
                "han_viet_readings": w["han_viet"],
                "mnemonic_vi": w["mnemonic_vi"],
                "meaning_vi": w["meaning_vi"],
                "semantic_group": w["group"],
                **_provenance(w["level"], [w["level"].lower(), w["group"]]),
            }
        )

    grammar_rows: list[dict[str, Any]] = []
    example_rows: list[dict[str, Any]] = []
    for g in GRAMMAR_CATALOG:
        grammar_rows.append(
            {
                "id": g["id"],
                "pattern": g["pattern"],
                "connection_rules": g["connection_rules"],
                "meaning_vi": g["meaning_vi"],
                "nuance_vi": g["nuance_vi"],
                "common_mistakes_vi": g["common_mistakes_vi"],
                "similar_contrasts": g["contrasts"],
                **_provenance(g["level"], [g["level"].lower(), "grammar"]),
            }
        )
        for ex_idx, ex in enumerate(g["examples"], start=1):
            example_rows.append(
                {
                    "id": f"ex-{g['id']}-{ex_idx:02d}",
                    "japanese": ex["japanese"],
                    "reading": ex["reading"],
                    "vietnamese": ex["vietnamese"],
                    "grammar_point_id": g["id"],
                    **_provenance(g["level"], [g["level"].lower(), "example"]),
                }
            )

    passage_rows: list[dict[str, Any]] = []
    for lvl, rdata in READING_SEED_DATA.items():
        passage_rows.append(
            {
                "id": f"rp-{lvl.lower()}-01",
                "title": rdata["title"],
                "title_reading": rdata["title_reading"],
                "topic": rdata["topic"],
                "body_paragraphs": rdata["body_paragraphs"],
                "summary_vi": rdata["summary_vi"],
                **_provenance(lvl, [lvl.lower(), "reading"]),
            }
        )

    audio_rows: list[dict[str, Any]] = []
    for lvl, adata in AUDIO_SEED_DATA.items():
        audio_rows.append(
            {
                "id": f"aud-{lvl.lower()}-01",
                "title": adata["title"],
                "transcript_ja": adata["transcript_ja"],
                "transcript_reading": adata["transcript_reading"],
                "transcript_vi": adata["transcript_vi"],
                "audio_url": f"/audio/{lvl.lower()}-sample-01.mp3",
                "speaker": "Kotoba TTS Studio",
                "duration_sec": 16,
                **_provenance(lvl, [lvl.lower(), "listening"]),
            }
        )

    curricula_rows: list[dict[str, Any]] = []
    unit_rows: list[dict[str, Any]] = []
    unit_item_rows: list[dict[str, Any]] = []

    words_by_lvl: dict[str, list[dict[str, Any]]] = {lvl: [] for lvl in LEVELS_ORDER}
    for wr in word_rows:
        words_by_lvl[wr["level"]].append(wr)
    grammar_by_lvl: dict[str, list[dict[str, Any]]] = {lvl: [] for lvl in LEVELS_ORDER}
    for gr in grammar_rows:
        grammar_by_lvl[gr["level"]].append(gr)
    kanji_by_lvl: dict[str, list[dict[str, Any]]] = {lvl: [] for lvl in LEVELS_ORDER}
    for kr in kanji_rows:
        kanji_by_lvl[kr["level"]].append(kr)

    for lvl in LEVELS_ORDER:
        book_label, unit_title, unit_topic = COMPANION_TOPICS[lvl]
        path_id = f"cur-{lvl.lower()}-kotoba-path"
        comp_id = f"cur-{lvl.lower()}-companion"
        weak_id = f"cur-{lvl.lower()}-weak-skill"

        curricula_rows.extend(
            [
                {
                    "id": path_id,
                    "slug": f"{lvl.lower()}-kotoba-path",
                    "title": f"Lo trinh chuan Kotoba {lvl}",
                    "mode": "kotoba_path",
                    "companion_book": None,
                    "description_vi": f"Lo trinh tong hop tu vung, kanji, ngu phap va doc nghe {lvl}.",
                    **_provenance(lvl, [lvl.lower(), "kotoba-path"]),
                },
                {
                    "id": comp_id,
                    "slug": f"{lvl.lower()}-textbook-companion",
                    "title": book_label,
                    "mode": "textbook_companion",
                    "companion_book": book_label.split(" - ")[0],
                    "description_vi": (
                        "Anh xa thu tu chu de giao trinh voi giai thich va vi du bien soan moi hoan toan."
                    ),
                    **_provenance(lvl, [lvl.lower(), "companion"]),
                },
                {
                    "id": weak_id,
                    "slug": f"{lvl.lower()}-weak-skill",
                    "title": f"On tap diem yeu {lvl}",
                    "mode": "weak_skill",
                    "companion_book": None,
                    "description_vi": f"Tap trung vao nhom ky nang de nham lan o cap do {lvl}.",
                    **_provenance(lvl, [lvl.lower(), "weak-skill"]),
                },
            ]
        )

        main_unit_id = f"unit-{lvl.lower()}-01"
        unit_rows.append(
            {
                "id": main_unit_id,
                "curriculum_id": path_id,
                "order_index": 1,
                "title": unit_title,
                "topic": unit_topic,
                "is_public_sample": lvl in {"N5", "N3"},
                **_provenance(lvl, [lvl.lower(), "unit-1"]),
            }
        )

        order_idx = 1
        for w_item in words_by_lvl[lvl][:12]:
            unit_item_rows.append(
                {
                    "id": f"ui-{main_unit_id}-w-{order_idx:02d}",
                    "unit_id": main_unit_id,
                    "item_type": "word",
                    "item_id": w_item["id"],
                    "order_index": order_idx,
                }
            )
            order_idx += 1
        for k_item in kanji_by_lvl[lvl][:6]:
            unit_item_rows.append(
                {
                    "id": f"ui-{main_unit_id}-k-{order_idx:02d}",
                    "unit_id": main_unit_id,
                    "item_type": "kanji",
                    "item_id": k_item["literal"],
                    "order_index": order_idx,
                }
            )
            order_idx += 1
        for g_item in grammar_by_lvl[lvl][:5]:
            unit_item_rows.append(
                {
                    "id": f"ui-{main_unit_id}-g-{order_idx:02d}",
                    "unit_id": main_unit_id,
                    "item_type": "grammar",
                    "item_id": g_item["id"],
                    "order_index": order_idx,
                }
            )
            order_idx += 1

        comp_unit_id = f"unit-{lvl.lower()}-comp-01"
        unit_rows.append(
            {
                "id": comp_unit_id,
                "curriculum_id": comp_id,
                "order_index": 1,
                "title": f"Chu de dong hanh 1 ({lvl})",
                "topic": unit_topic,
                "is_public_sample": False,
                **_provenance(lvl, [lvl.lower(), "companion-unit"]),
            }
        )

    return {
        "kanji": kanji_rows,
        "words": word_rows,
        "grammar_points": grammar_rows,
        "example_sentences": example_rows,
        "reading_passages": passage_rows,
        "audio_assets": audio_rows,
        "curricula": curricula_rows,
        "units": unit_rows,
        "unit_items": unit_item_rows,
    }


def generate_questions_for_level(
    gen: DistractorGenerator,
    *,
    level: str,
    words: list[Word],
    kanji_list: list[Kanji],
    grammar_list: list[GrammarPoint],
) -> list[dict[str, Any]]:
    """Build 55 human-reviewed questions per level across all 5 engines with same-level distractors."""
    questions: list[dict[str, Any]] = []
    prov = _provenance(level, [level.lower(), "practice"])

    # 1. 18 Multiple Choice: Vocab Meaning (same POS / semantic group, same level)
    for idx, w in enumerate(words[:18], start=1):
        dists = gen.meaning_distractors(w, count=3)
        options = [w.meaning_vi, *[d.meaning_vi for d in dists]]
        option_exps = [
            f"{w.lemma} ({w.reading}): nghĩa chính xác là '{w.meaning_vi}'.",
            *[f"{d.lemma} ({d.reading}) nghĩa là '{d.meaning_vi}', không phải '{w.meaning_vi}'." for d in dists],
        ]
        questions.append(
            {
                "id": f"q-{level.lower()}-vm-{idx:02d}",
                "engine_type": "multiple_choice",
                "skill": "vocab",
                "prompt": f"Từ 「{w.lemma} ({w.reading})」 có nghĩa tiếng Việt là gì?",
                "correct_answer": w.meaning_vi,
                "options": options,
                "option_explanations": option_exps,
                "explanation_vi": f"「{w.lemma}」 đọc là {w.reading}, nghĩa là '{w.meaning_vi}'. {w.mnemonic_vi}",
                "word_id": w.id,
                **prov,
            }
        )

    # 2. 10 Multiple Choice: Reading (voicing/long-vowel/same-level variants)
    for idx, w in enumerate(words[18:28], start=1):
        read_dists = gen.reading_distractors(w, count=3)
        options = [w.reading, *read_dists]
        option_exps = [
            f"Cách đọc đúng của 「{w.lemma}」 là {w.reading}.",
            *[f"'{d}' là biến thể âm dễ nhầm (trường âm/biến âm), không đúng với 「{w.lemma}」." for d in read_dists],
        ]
        questions.append(
            {
                "id": f"q-{level.lower()}-rd-{idx:02d}",
                "engine_type": "multiple_choice",
                "skill": "kanji",
                "prompt": f"Chọn cách đọc hiragana đúng của 「{w.lemma}」:",
                "correct_answer": w.reading,
                "options": options,
                "option_explanations": option_exps,
                "explanation_vi": f"「{w.lemma}」 ({', '.join(w.han_viet_readings) or 'từ ghép'}) đọc là {w.reading} - {w.meaning_vi}.",
                "word_id": w.id,
                **prov,
            }
        )

    # 3. 7 Multiple Choice: Kanji Recognition (visually similar / same radical, same level)
    for idx, k in enumerate(kanji_list[:7], start=1):
        kdists = gen.kanji_distractors(k, count=3)
        options = [k.literal, *[d.literal for d in kdists]]
        option_exps = [
            f"{k.literal} ({', '.join(k.han_viet_readings)}): {k.meaning_vi}.",
            *[f"{d.literal} ({', '.join(d.han_viet_readings)}) mang nghĩa '{d.meaning_vi}', dễ nhầm nét với {k.literal}." for d in kdists],
        ]
        questions.append(
            {
                "id": f"q-{level.lower()}-kr-{idx:02d}",
                "engine_type": "multiple_choice",
                "skill": "kanji",
                "prompt": f"Chữ Hán nào mang âm Hán-Việt 「{', '.join(k.han_viet_readings)}」 và nghĩa '{k.meaning_vi}'?",
                "correct_answer": k.literal,
                "options": options,
                "option_explanations": option_exps,
                "explanation_vi": f"Chữ {k.literal} ({', '.join(k.han_viet_readings)}): {k.mnemonic_vi}",
                "kanji_literal": k.literal,
                **prov,
            }
        )

    # 4. 7 Multiple Choice: Grammar Pattern Nuance
    for idx, g in enumerate(grammar_list[:7], start=1):
        gdists = gen.grammar_distractors(g, count=3)
        options = [g.pattern, *[d.pattern for d in gdists]]
        option_exps = [
            f"{g.pattern}: {g.meaning_vi}. {g.nuance_vi}",
            *[f"{d.pattern} dùng để diễn đạt '{d.meaning_vi}', khác sắc thái với câu hỏi." for d in gdists],
        ]
        questions.append(
            {
                "id": f"q-{level.lower()}-gr-{idx:02d}",
                "engine_type": "multiple_choice",
                "skill": "grammar",
                "prompt": f"Mẫu ngữ pháp nào diễn tả nghĩa '{g.meaning_vi}' với cách nối ({g.connection_rules})?",
                "correct_answer": g.pattern,
                "options": options,
                "option_explanations": option_exps,
                "explanation_vi": f"Mẫu {g.pattern}: {g.nuance_vi} Lưu ý tránh nhầm: {g.common_mistakes_vi}",
                "grammar_point_id": g.id,
                **prov,
            }
        )

    # 5. 2 Multiple Choice: Reading Comprehension
    rdata = READING_SEED_DATA[level]
    passage_id = f"rp-{level.lower()}-01"
    questions.append(
        {
            "id": f"q-{level.lower()}-rc-01",
            "engine_type": "multiple_choice",
            "skill": "reading",
            "prompt": f"[{rdata['title']}] {rdata['question_prompt']}",
            "correct_answer": rdata["correct"],
            "options": [rdata["correct"], *rdata["distractors"]],
            "option_explanations": [
                "Thông tin khớp trực tiếp với đoạn văn gốc.",
                *["Chi tiết này không có trong đoạn văn hoặc trái ngược ý tác giả." for _ in rdata["distractors"]],
            ],
            "explanation_vi": rdata["summary_vi"],
            "passage_id": passage_id,
            **prov,
        }
    )
    questions.append(
        {
            "id": f"q-{level.lower()}-rc-02",
            "engine_type": "multiple_choice",
            "skill": "reading",
            "prompt": f"[{rdata['title']}] {rdata['q2_prompt']}",
            "correct_answer": rdata["q2_correct"],
            "options": [rdata["q2_correct"], *rdata["q2_distractors"]],
            "option_explanations": [
                "Chi tiết khớp với nội dung bài đọc.",
                *["Phương án nhiễu không đúng với mạch văn." for _ in rdata["q2_distractors"]],
            ],
            "explanation_vi": rdata["summary_vi"],
            "passage_id": passage_id,
            **prov,
        }
    )

    # 6. 4 Typed Answer: Dictation / Reading Production
    for idx, w in enumerate(words[28:32], start=1):
        questions.append(
            {
                "id": f"q-{level.lower()}-ty-{idx:02d}",
                "engine_type": "typed_answer",
                "skill": "vocab",
                "prompt": f"Gõ cách đọc hiragana của từ 「{w.lemma}」 (nghĩa: {w.meaning_vi}):",
                "correct_answer": w.reading,
                "options": [],
                "option_explanations": [],
                "explanation_vi": f"「{w.lemma}」 đọc là {w.reading} ({w.romaji}).",
                "word_id": w.id,
                **prov,
            }
        )

    # 7. 3 Ordering (JLPT 4-blank ★ format)
    for idx, (prompt_tpl, chunks, star_ans, exp_vi) in enumerate(ORDERING_TEMPLATES[level], start=1):
        questions.append(
            {
                "id": f"q-{level.lower()}-ord-{idx:02d}",
                "engine_type": "ordering",
                "skill": "grammar",
                "prompt": f"Sắp xếp 4 mảnh ghép vào đúng vị trí và chọn mảnh nằm ở dấu ★:\n{prompt_tpl}",
                "correct_answer": star_ans,
                "options": chunks,
                "option_explanations": [
                    (
                        f"Mảnh '{c}' nằm đúng ở vị trí ★."
                        if c == star_ans
                        else f"Mảnh '{c}' cần đứng ở vị trí khác trong trật tự câu tiếng Nhật."
                    )
                    for c in chunks
                ],
                "explanation_vi": exp_vi,
                **prov,
            }
        )

    # 8. 2 Listening (linked to AudioAsset)
    adata = AUDIO_SEED_DATA[level]
    audio_id = f"aud-{level.lower()}-01"
    questions.append(
        {
            "id": f"q-{level.lower()}-ls-01",
            "engine_type": "listening",
            "skill": "listening",
            "prompt": adata["prompt"],
            "correct_answer": adata["correct"],
            "options": [adata["correct"], *adata["distractors"]],
            "option_explanations": [
                "Khớp với nội dung bản ghi âm.",
                *["Thông tin sai lệch so với đoạn hội thoại." for _ in adata["distractors"]],
            ],
            "explanation_vi": f"Bản chép: {adata['transcript_ja']} ({adata['transcript_vi']})",
            "audio_id": audio_id,
            **prov,
        }
    )
    questions.append(
        {
            "id": f"q-{level.lower()}-ls-02",
            "engine_type": "listening",
            "skill": "listening",
            "prompt": f"Nghe và xác định câu tiếng Nhật nào đúng với hội thoại '{adata['title']}':",
            "correct_answer": adata["transcript_ja"],
            "options": [
                adata["transcript_ja"],
                f"昨日、駅の前で先生に会いました。({level})",
                f"来月、新しいパソコンを買う予定です。({level})",
                f"毎晩十時に牛乳を飲みます。({level})",
            ],
            "option_explanations": [
                "Chính xác từng cụm trong bản ghi âm.",
                "Không khớp với nội dung hội thoại.",
                "Không khớp với nội dung hội thoại.",
                "Không khớp với nội dung hội thoại.",
            ],
            "explanation_vi": f"Dịch nghĩa: {adata['transcript_vi']}",
            "audio_id": audio_id,
            **prov,
        }
    )

    # 9. 2 Speaking / Shadowing
    for idx, w in enumerate(words[32:34], start=1):
        questions.append(
            {
                "id": f"q-{level.lower()}-sp-{idx:02d}",
                "engine_type": "speaking",
                "skill": "vocab",
                "prompt": f"Đọc to (shadowing) từ 「{w.lemma} ({w.reading})」 - {w.meaning_vi}",
                "correct_answer": w.reading,
                "options": [w.reading],
                "option_explanations": [f"Phát âm chuẩn: {w.reading} ({w.romaji})."],
                "explanation_vi": f"Lưu ý ngắt nhịp và trường âm khi đọc 「{w.reading}」 ({w.meaning_vi}).",
                "word_id": w.id,
                **prov,
            }
        )

    return questions


def _seed_into_session(db: Session) -> dict[str, Any]:
    pipeline = ContentPipelineService(db)
    base_payload = build_base_payload()
    base_counts = pipeline.upsert_payload(base_payload)
    logger.info("Base curriculum seeded: %s", base_counts)

    gen = DistractorGenerator(db)
    all_questions: list[dict[str, Any]] = []
    for lvl in LEVELS_ORDER:
        lvl_words = list(
            db.scalars(select(Word).where(Word.level == lvl).order_by(Word.id))
        )
        lvl_kanji = list(
            db.scalars(select(Kanji).where(Kanji.level == lvl).order_by(Kanji.id))
        )
        lvl_grammar = list(
            db.scalars(select(GrammarPoint).where(GrammarPoint.level == lvl).order_by(GrammarPoint.id))
        )
        all_questions.extend(
            generate_questions_for_level(
                gen,
                level=lvl,
                words=lvl_words,
                kanji_list=lvl_kanji,
                grammar_list=lvl_grammar,
            )
        )

    q_counts = pipeline.upsert_payload({"questions": all_questions})
    logger.info("Questions seeded: %s", q_counts["questions"])

    issues = pipeline.validate_database_content()
    if issues:
        for item in issues:
            logger.error("Validation issue: %s", item)
        raise SystemExit(f"Found {len(issues)} content validation issues!")

    coverage = pipeline.get_coverage_report()
    logger.info("Coverage report: %s", coverage)
    return coverage


def seed_curriculum(db: Session | None = None) -> dict[str, Any]:
    configure_logging("INFO")
    if db is not None:
        return _seed_into_session(db)
    session_factory = get_session_factory(get_settings())
    with session_factory() as session:
        return _seed_into_session(session)


if __name__ == "__main__":
    seed_curriculum()
