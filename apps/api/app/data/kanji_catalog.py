"""Curated N5-N1 Kanji catalog (30+ kanji per level) with Han-Viet, radicals, strokes, and visual pairs."""

from __future__ import annotations

from typing import TypedDict


class KanjiSeedItem(TypedDict):
    literal: str
    level: str
    han_viet: list[str]
    onyomi: list[str]
    kunyomi: list[str]
    radical: str
    strokes: int
    meaning_vi: str
    mnemonic_vi: str
    similar: list[str]


# Format: (literal, level, han_viet, onyomi, kunyomi, radical, strokes, meaning_vi, mnemonic_vi, similar)
_RAW_KANJI: list[
    tuple[str, str, list[str], list[str], list[str], str, int, str, str, list[str]]
] = [
    # ================= N3 (30 Kanji) =================
    ("習", "N3", ["TẬP"], ["シュウ"], ["なら.う"], "羽", 11, "học tập, rèn luyện", "Đôi cánh (羽) vỗ mãi mỗi ngày (白) là luyện tập.", ["羽", "曜"]),
    ("慣", "N3", ["QUÁN"], ["カン"], ["な.れる"], "心", 14, "quen thuộc, tập quán", "Trái tim (忄) xuyên suốt chuỗi việc lặp lại thành thói quen.", ["貫", "実"]),
    ("変", "N3", ["BIẾN"], ["ヘン"], ["か.わる", "か.える"], "夂", 9, "biến đổi, thay đổi", "Lời nói trên mái dưới chân bước đi làm mọi thứ đổi thay.", ["恋", "赤"]),
    ("化", "N3", ["HÓA"], ["カ", "ケ"], ["ば.ける"], "匕", 4, "biến hóa, thay đổi", "Người đứng cạnh người ngồi xổm thể hiện sự chuyển hóa.", ["花", "仕"]),
    ("経", "N3", ["KINH"], ["ケイ", "キョウ"], ["へ.る"], "糸", 11, "trải qua, kinh tế", "Sợi chỉ (糸) dệt qua khung thời gian là trải nghiệm.", ["軽", "怪"]),
    ("験", "N3", ["NGHIỆM"], ["ケン"], ["ため.す"], "馬", 18, "kinh nghiệm, kiểm nghiệm", "Con ngựa (馬) được kiểm tra sức bền trước chuyến đi.", ["検", "険"]),
    ("機", "N3", ["CƠ"], ["キ"], ["はた"], "木", 16, "cơ hội, máy móc", "Cây gỗ (木) gắn bánh răng tinh xảo tạo thành cỗ máy.", ["議", "義"]),
    ("会", "N3", ["HỘI"], ["カイ"], ["あ.う"], "人", 6, "gặp gỡ, hội họp", "Mái nhà che nhiều người cùng tụ hội nói chuyện.", ["合", "全"]),
    ("努", "N3", ["NỖ"], ["ド"], ["つと.める"], "力", 7, "nỗ lực, cố gắng", "Bàn tay cùng sức lực (力) dồn vào một mục tiêu.", ["怒", "力"]),
    ("続", "N3", ["TỤC"], ["ゾク"], ["つづ.く", "つづ.ける"], "糸", 13, "tiếp tục, nối tiếp", "Sợi tơ (糸) nối dài qua buôn bán không đứt đoạn.", ["読", "売"]),
    ("決", "N3", ["QUYẾT"], ["ケツ"], ["き.まる", "き.める"], "水", 7, "quyết định", "Dòng nước (氵) phá bờ chảy dứt khoát một hướng.", ["快", "欠"]),
    ("定", "N3", ["ĐỊNH"], ["テイ", "ジョウ"], ["さだ.める"], "宀", 8, "ổn định, quy định", "Dưới mái nhà (宀) bước chân dừng lại đúng chỗ cố định.", ["是", "走"]),
    ("感", "N3", ["CẢM"], ["カン"], ["かん.じる"], "心", 13, "cảm giác, cảm nhận", "Lưỡi kích chạm vào trái tim (心) tạo nên rung cảm.", ["減", "謝"]),
    ("覚", "N3", ["GIÁC"], ["カク"], ["おぼ.える", "さ.める"], "見", 12, "nhớ, tỉnh giấc", "Mở mắt nhìn (見) dưới mái học để ghi nhớ.", ["学", "見"]),
    ("忘", "N3", ["VONG"], ["ボウ"], ["わす.れる"], "心", 7, "quên lãng", "Chữ Vong (亡 - mất) nằm trên trái tim (心) là quên mất.", ["忙", "亡"]),
    ("伝", "N3", ["TRUYỀN"], ["デン"], ["つた.える", "つた.わる"], "人", 6, "truyền đạt, truyền lại", "Người (亻) nối lời sang người khác là truyền tin.", ["転", "雲"]),
    ("連", "N3", ["LIÊN"], ["レン"], ["つ.れる", "つら.なる"], "辵", 10, "liên kết, dẫn theo", "Cỗ xe (車) chạy trên đường (辶) kéo nối liền hàng.", ["運", "達"]),
    ("絡", "N3", ["LẠC"], ["ラク"], ["から.む"], "糸", 12, "liên lạc, quấn nối", "Sợi chỉ (糸) nối từng ngả đường tới mọi người.", ["落", "客"]),
    ("相", "N3", ["TƯƠNG", "TƯỚNG"], ["ソウ", "ショウ"], ["あい"], "木", 9, "lẫn nhau, tướng mạo", "Đôi mắt (目) nhìn kỹ thân cây (木) đối diện.", ["想", "箱"]),
    ("談", "N3", ["ĐÀM"], ["ダン"], ["かたら.う"], "言", 15, "bàn bạc, đàm thoại", "Lời nói (言) ấm áp như hai ngọn lửa (炎) khi trò chuyện.", ["語", "炎"]),
    ("表", "N3", ["BIỂU"], ["ヒョウ"], ["おもて", "あらわ.す"], "衣", 8, "biểu hiện, bề mặt", "Áo choàng lộ rõ ra mặt ngoài để mọi người thấy.", ["長", "衣"]),
    ("現", "N3", ["HIỆN"], ["ゲン"], ["あらわ.れる"], "玉", 11, "hiện tại, xuất hiện", "Viên ngọc (王) tỏa sáng khi ta nhìn thấy (見).", ["見", "親"]),
    ("必", "N3", ["TẤT"], ["ヒツ"], ["かなら.ず"], "心", 5, "tất yếu, nhất định", "Trái tim (心) được gạch chéo giữ chặt lời thề chắc chắn.", ["心", "秘"]),
    ("要", "N3", ["YẾU"], ["ヨウ"], ["い.る", "かなめ"], "襾", 9, "cần thiết, yếu tố", "Tay ôm gọn phần trọng tâm thiết yếu nhất.", ["悪", "腰"]),
    ("増", "N3", ["TĂNG"], ["ゾウ"], ["ふ.える", "ま.す"], "土", 14, "tăng thêm", "Đất (土) đắp thêm từng tầng cao lên mãi.", ["贈", "層"]),
    ("減", "N3", ["GIẢM"], ["ゲン"], ["へ.る", "へ.らす"], "水", 12, "giảm bớt", "Dòng nước (氵) rút dần xuống mức thấp hơn.", ["感", "滅"]),
    ("調", "N3", ["ĐIỀU"], ["チョウ"], ["しら.べる"], "言", 15, "điều tra, điều chỉnh", "Lời nói (言) rà soát chu vi (周) mọi chi tiết.", ["週", "詞"]),
    ("査", "N3", ["TRA"], ["サ"], ["しら.べる"], "木", 9, "kiểm tra, điều tra", "Xem xét kỹ từng thớ gỗ để đối chiếu sự thật.", ["茶", "木"]),
    ("証", "N3", ["CHỨNG"], ["ショウ"], ["あかし"], "言", 12, "chứng cứ, chứng minh", "Lời nói (言) đứng thẳng ngay chính (正) là bằng chứng.", ["正", "政"]),
    ("拠", "N3", ["CỨ"], ["キョ"], ["よ.る"], "手", 8, "căn cứ, dựa vào", "Bàn tay (扌) giữ chặt điểm tựa vững chắc.", ["処", "居"]),

    # ================= N5 (30 Kanji) =================
    ("日", "N5", ["NHẬT"], ["ニチ", "ジツ"], ["ひ", "か"], "日", 4, "mặt trời, ngày", "Khung cửa sổ có vạch ngang ở giữa tượng trưng mặt trời.", ["目", "白"]),
    ("本", "N5", ["BẢN"], ["ホン"], ["もと"], "木", 5, "sách, gốc", "Cây (木) gạch một nét ở gốc rễ phía dưới.", ["木", "体"]),
    ("人", "N5", ["NHÂN"], ["ジン", "ニン"], ["ひと"], "人", 2, "người", "Hai nét tựa vào nhau như dáng người đang bước đi.", ["入", "大"]),
    ("一", "N5", ["NHẤT"], ["イチ", "イツ"], ["ひと.つ"], "一", 1, "số một", "Một nét ngang đơn giản nhất.", ["二", "三"]),
    ("二", "N5", ["NHỊ"], ["ニ"], ["ふた.つ"], "二", 2, "số hai", "Hai nét ngang song song.", ["一", "三"]),
    ("三", "N5", ["TAM"], ["サン"], ["みっ.つ"], "一", 3, "số ba", "Ba nét ngang xếp chồng.", ["二", "王"]),
    ("四", "N5", ["TỨ"], ["シ"], ["よん", "よっ.つ"], "囗", 5, "số bốn", "Khung vuông chia thành 4 khoảng bên trong.", ["西", "田"]),
    ("五", "N5", ["NGŨ"], ["ゴ"], ["いつ.つ"], "二", 4, "số năm", "Các nét giao nhau gọn trong năm đoạn.", ["正", "互"]),
    ("六", "N5", ["LỤC"], ["ロク"], ["むっ.つ"], "八", 4, "số sáu", "Mái nón có hai chân chống phía dưới.", ["大", "文"]),
    ("七", "N5", ["THẤT"], ["シチ"], ["なな.つ"], "一", 2, "số bảy", "Số 7 viết ngược nét cong lên.", ["切", "九"]),
    ("八", "N5", ["BÁT"], ["ハチ"], ["やっ.つ"], "八", 2, "số tám", "Hai nét mở rộng sang hai bên.", ["入", "人"]),
    ("九", "N5", ["CỬU"], ["キュウ", "ク"], ["ここの.つ"], "乙", 2, "số chín", "Nét cong móc như cánh tay co lại.", ["力", "丸"]),
    ("十", "N5", ["THẬP"], ["ジュウ"], ["とお"], "十", 2, "số mười", "Hai nét cắt nhau thành chữ thập.", ["千", "土"]),
    ("百", "N5", ["BÁCH"], ["ヒャク"], ["もも"], "白", 6, "một trăm", "Số một (一) đặt trên chữ Bạch (白).", ["白", "自"]),
    ("千", "N5", ["THIÊN"], ["セン"], ["ち"], "十", 3, "một nghìn", "Chữ Thập (十) đội thêm nét phẩy trên đầu.", ["十", "干"]),
    ("万", "N5", ["VẠN"], ["マン", "バン"], ["よろず"], "一", 3, "mười nghìn", "Nét ngang phủ rộng bao trùm vạn vật.", ["方", "力"]),
    ("円", "N5", ["VIÊN"], ["エン"], ["まる.い"], "冂", 4, "đồng yên, hình tròn", "Khung tròn trịa giống đồng tiền xu.", ["内", "月"]),
    ("年", "N5", ["NIÊN"], ["ネン"], ["とし"], "干", 6, "năm", "Mùa màng thu hoạch tròn một năm.", ["午", "牛"]),
    ("月", "N5", ["NGUYỆT"], ["ゲツ", "ガツ"], ["つき"], "月", 4, "mặt trăng, tháng", "Hình vầng trăng khuyết có hai vạch ngang.", ["日", "目"]),
    ("火", "N5", ["HỎA"], ["カ"], ["ひ"], "火", 4, "lửa", "Ngọn lửa bùng lên với hai tia sáng hai bên.", ["水", "大"]),
    ("水", "N5", ["THỦY"], ["スイ"], ["みず"], "水", 4, "nước", "Dòng suối chính giữa cùng giọt nước bắn hai bên.", ["氷", "永"]),
    ("木", "N5", ["MỘC"], ["モク", "ボク"], ["き"], "木", 4, "cây, gỗ", "Thân cây thẳng cùng cành lá và rễ tỏa xuống.", ["本", "林"]),
    ("金", "N5", ["KIM"], ["キン", "コン"], ["かね"], "金", 8, "vàng, tiền", "Dưới mái mỏ đất lấp lánh hai thỏi vàng.", ["全", "銀"]),
    ("土", "N5", ["THỔ"], ["ド", "ト"], ["つち"], "土", 3, "đất", "Mầm cây vươn lên từ hai lớp đất.", ["士", "工"]),
    ("山", "N5", ["SƠN"], ["サン"], ["やま"], "山", 3, "núi", "Ba ngọn núi nhô cao rõ rệt.", ["出", "川"]),
    ("川", "N5", ["XUYÊN"], ["セン"], ["かわ"], "川", 3, "sông", "Ba dòng nước chảy song song.", ["州", "山"]),
    ("田", "N5", ["ĐIỀN"], ["デン"], ["た"], "田", 5, "ruộng", "Thửa ruộng chia ô vuông vức.", ["由", "申"]),
    ("学", "N5", ["HỌC"], ["ガク"], ["まな.ぶ"], "子", 8, "học tập", "Đứa trẻ (子) ngồi học dưới mái trường.", ["字", "覚"]),
    ("生", "N5", ["SINH"], ["セイ", "ショウ"], ["い.きる", "う.まれる"], "生", 5, "sống, sinh ra", "Mầm non đâm chồi nảy lộc từ mặt đất.", ["牛", "先"]),
    ("語", "N5", ["NGỮ"], ["ゴ"], ["かた.る"], "言", 14, "ngôn ngữ", "Lời nói (言) trao đổi qua năm (五) cái miệng (口).", ["話", "読"]),

    # ================= N4 (30 Kanji) =================
    ("意", "N4", ["Ý"], ["イ"], ["こころ"], "心", 13, "ý nghĩ, ý kiến", "Âm thanh (音) vang lên từ trái tim (心).", ["音", "億"]),
    ("味", "N4", ["VỊ"], ["ミ"], ["あじ"], "口", 8, "hương vị, ý nghĩa", "Cái miệng (口) nếm thử vị chưa chín (未).", ["妹", "末"]),
    ("思", "N4", ["TƯ"], ["シ"], ["おも.う"], "心", 9, "suy nghĩ", "Cái đầu (田) kết nối với trái tim (心).", ["恩", "心"]),
    ("考", "N4", ["KHẢO"], ["コウ"], ["かんが.える"], "老", 6, "suy xét, cân nhắc", "Người từng trải chống gậy trầm tư suy nghĩ.", ["老", "孝"]),
    ("知", "N4", ["TRI"], ["チ"], ["し.る"], "矢", 8, "hiểu biết", "Mũi tên (矢) nói thẳng trúng đích từ miệng (口).", ["和", "矢"]),
    ("使", "N4", ["SỬ"], ["シ"], ["つか.う"], "人", 8, "sử dụng", "Người (亻) làm việc sai khiến theo lệnh.", ["便", "史"]),
    ("作", "N4", ["TÁC"], ["サク", "サ"], ["つく.る"], "人", 7, "làm, chế tạo", "Người (亻) khéo léo dựng nên tác phẩm.", ["昨", "借"]),
    ("持", "N4", ["TRÌ"], ["ジ"], ["も.つ"], "手", 9, "cầm, mang", "Bàn tay (扌) giữ chắc đồ vật ở chùa (寺).", ["待", "特"]),
    ("待", "N4", ["ĐÃI"], ["タイ"], ["ま.つ"], "彳", 9, "chờ đợi", "Bước chân (彳) dừng lại trước chùa (寺) chờ bạn.", ["持", "特"]),
    ("送", "N4", ["TỐNG"], ["ソウ"], ["おく.る"], "辵", 9, "gửi, tiễn", "Bước đi trên đường (辶) tiễn món quà đi.", ["逆", "選"]),
    ("届", "N4", ["GIỚI"], ["カイ"], ["とど.く", "とど.ける"], "尸", 8, "gửi tới, đạt tới", "Bưu kiện được trao tận mái nhà.", ["届", "屋"]),
    ("借", "N4", ["TÁ"], ["シャク"], ["か.りる"], "人", 10, "vay, mượn", "Người (亻) mượn đồ từ ngày xưa (昔).", ["惜", "錯"]),
    ("貸", "N4", ["THẢI"], ["タイ"], ["か.す"], "貝", 12, "cho vay, cho mượn", "Dùng tiền bạc (貝) thay thế cho người khác mượn.", ["代", "貨"]),
    ("始", "N4", ["THỦY"], ["シ"], ["はじ.める", "はじ.まる"], "女", 8, "bắt đầu", "Nét khởi đầu thuận lợi ngay từ bệ đỡ.", ["台", "治"]),
    ("終", "N4", ["CHUNG"], ["シュウ"], ["お.わる", "お.える"], "糸", 11, "kết thúc", "Sợi chỉ (糸) cuốn tròn vào mùa đông (冬).", ["冬", "糸"]),
    ("起", "N4", ["KHỞI"], ["キ"], ["お.きる", "お.こす"], "走", 10, "thức dậy, khởi đầu", "Chạy (走) bật dậy tự thân (己).", ["走", "記"]),
    ("寝", "N4", ["TẨM"], ["シン"], ["ね.る"], "宀", 13, "ngủ", "Nằm nghỉ trong nhà (宀) bên chiếc giường.", ["写", "室"]),
    ("着", "N4", ["TRƯỚC"], ["チャク"], ["き.る", "つ.く"], "目", 12, "mặc, đến nơi", "Áo len (羊) phủ xuống tầm mắt (目).", ["看", "差"]),
    ("脱", "N4", ["THOÁT"], ["ダツ"], ["ぬ.ぐ"], "肉", 11, "cởi ra, thoát khỏi", "Cởi bỏ lớp vỏ ngoài cho thân thể nhẹ nhõm.", ["説", "税"]),
    ("洗", "N4", ["TẨY"], ["セン"], ["あら.う"], "水", 9, "rửa, giặt", "Dùng nước (氵) làm sạch trước tiên (先).", ["先", "流"]),
    ("掃", "N4", ["TẢO"], ["ソウ"], ["は.く"], "手", 11, "quét dọn", "Bàn tay (扌) cầm chổi quét sạch nhà.", ["帰", "婦"]),
    ("除", "N4", ["TRỪ"], ["ジョ", "ジ"], ["のぞ.く"], "阜", 10, "loại trừ, dọn dẹp", "Dọn bỏ phần thừa bên rìa đồi (阝).", ["徐", "余"]),
    ("運", "N4", ["VẬN"], ["ウン"], ["はこ.ぶ"], "辵", 12, "vận chuyển, vận may", "Đoàn xe (軍) lăn bánh trên đường (辶).", ["連", "動"]),
    ("動", "N4", ["ĐỘNG"], ["ドウ"], ["うご.く", "うご.かす"], "力", 11, "chuyển động", "Dùng sức lực (力) đẩy vật nặng (重) di chuyển.", ["重", "働"]),
    ("働", "N4", ["ĐỘNG"], ["ドウ"], ["はたら.く"], "人", 13, "lao động, làm việc", "Con người (亻) vận động (動) làm việc.", ["動", "重"]),
    ("休", "N4", ["HƯU"], ["キュウ"], ["やす.む"], "人", 6, "nghỉ ngơi", "Người (亻) tựa lưng vào gốc cây (木) nghỉ.", ["体", "本"]),
    ("急", "N4", ["CẤP"], ["キュウ"], ["いそ.ぐ"], "心", 9, "vội vàng, khẩn cấp", "Trái tim (心) đập nhanh khi việc gấp đến.", ["念", "息"]),
    ("歩", "N4", ["BỘ"], ["ホ", "ブ"], ["ある.く", "あゆ.む"], "止", 8, "đi bộ", "Hai bàn chân bước chậm từng nhịp ngắn.", ["止", "少"]),
    ("走", "N4", ["TẨU"], ["ソウ"], ["はし.る"], "走", 7, "chạy", "Chân vung mạnh bước sải dài trên đất.", ["起", "足"]),
    ("泳", "N4", ["VỊNH"], ["エイ"], ["およ.ぐ"], "水", 8, "bơi lội", "Dòng nước (氵) chảy dài (永) cho người bơi.", ["永", "氷"]),

    # ================= N2 (30 Kanji) =================
    ("暖", "N2", ["NOÃN"], ["ダン"], ["あたた.かい"], "日", 13, "ấm áp", "Ánh nắng (日) sưởi ấm bàn tay bạn bè.", ["曖", "愛"]),
    ("曖", "N2", ["ÁI"], ["アイ"], ["あい"], "日", 17, "mơ hồ, mập mờ", "Ánh nắng (日) bị che khuất bởi lòng thương (愛) mập mờ.", ["暖", "愛"]),
    ("愛", "N2", ["ÁI"], ["アイ"], ["いと.しい"], "心", 13, "tình yêu, yêu thương", "Trái tim (心) nằm trọn giữa vòng tay che chở.", ["曖", "受"]),
    ("略", "N2", ["LƯỢC"], ["リャク"], ["ほぼ"], "田", 11, "tóm lược, chiến lược", "Chia nhỏ cánh đồng (田) thành phần cốt yếu.", ["格", "各"]),
    ("準", "N2", ["CHUẨN"], ["ジュン"], ["じゅん.じる"], "水", 13, "chuẩn bị, tiêu chuẩn", "Mặt nước phẳng làm thước đo chuẩn mực.", ["備", "進"]),
    ("備", "N2", ["BỊ"], ["ビ"], ["そな.える"], "人", 12, "chuẩn bị, trang bị", "Người (亻) cất sẵn mũi tên dự phòng.", ["準", "修"]),
    ("構", "N2", ["CẤU"], ["コウ"], ["かま.える", "かま.う"], "木", 14, "cấu trúc, bận tâm", "Các thanh gỗ (木) ghép lại thành kết cấu.", ["講", "購"]),
    ("講", "N2", ["GIẢNG"], ["コウ"], ["こう"], "言", 17, "bài giảng, giảng giải", "Lời nói (言) sắp xếp mạch lạc để giảng bài.", ["構", "購"]),
    ("購", "N2", ["CẤU"], ["コウ"], ["こう"], "貝", 17, "mua sắm", "Dùng tiền (貝) trao đổi lấy vật phẩm.", ["構", "講"]),
    ("判", "N2", ["PHÁN"], ["ハン", "バン"], ["わか.る"], "刀", 7, "phán đoán, đóng dấu", "Con dao (刂) tách rạch ròi nửa này nửa kia.", ["半", "版"]),
    ("断", "N2", ["ĐOẠN", "ĐOÁN"], ["ダン"], ["ことわ.る", "た.つ"], "斤", 11, "từ chối, quyết đoán", "Chiếc rìu (斤) chặt dứt khoát bó sợi.", ["継", "新"]),
    ("批", "N2", ["PHÊ"], ["ヒ"], ["ひ"], "手", 7, "phê bình", "Bàn tay (扌) đối chiếu (比) để nhận xét.", ["比", "非"]),
    ("評", "N2", ["BÌNH"], ["ヒョウ"], ["ひょう"], "言", 12, "đánh giá, bình luận", "Lời nói (言) cân bằng công tâm (平).", ["平", "呼"]),
    ("価", "N2", ["GIÁ"], ["カ"], ["あたい"], "人", 8, "giá trị, giá cả", "Người (亻) định giá phía tây (西) chợ.", ["西", "要"]),
    ("値", "N2", ["TRỊ"], ["チ"], ["ね", "あたい"], "人", 10, "giá trị", "Người (亻) đo thẳng (直) giá trị món hàng.", ["直", "置"]),
    ("効", "N2", ["HIỆU"], ["コウ"], ["き.く"], "力", 8, "hiệu quả", "Giao kết cùng sức lực (力) tạo hiệu quả.", ["校", "交"]),
    ("果", "N2", ["QUẢ"], ["カ"], ["は.たす"], "木", 8, "kết quả, trái cây", "Trái chín (田) treo trên ngọn cây (木).", ["課", "菓"]),
    ("課", "N2", ["KHÓA"], ["カ"], ["か"], "言", 15, "bài học, phòng ban", "Lời nói (言) quy định kết quả (果) từng phần.", ["果", "菓"]),
    ("率", "N2", ["SUẤT", "SOÁI"], ["リツ", "ソツ"], ["ひき.いる"], "玄", 11, "tỷ lệ, dẫn đầu", "Sợi dây dẫn chỉ hướng chính xác.", ["卒", "単"]),
    ("領", "N2", ["LĨNH"], ["リョウ"], ["りょう"], "頁", 14, "lĩnh hội, lãnh thổ", "Đứng đầu (令) chỉ huy bằng cái đầu (頁).", ["令", "冷"]),
    ("域", "N2", ["VỰC"], ["イキ"], ["いき"], "土", 11, "khu vực, lĩnh vực", "Vùng đất (土) có ranh giới bảo vệ rõ ràng.", ["城", "惑"]),
    ("際", "N2", ["TẾ"], ["サイ"], ["きわ"], "阜", 14, "giao tế, khi, ranh giới", "Sườn đồi giáp ranh lễ tế thiêng liêng.", ["祭", "察"]),
    ("察", "N2", ["SÁT"], ["サツ"], ["さつ"], "宀", 14, "quan sát, cảnh sát", "Nhìn kỹ dưới mái nhà (宀) mọi dấu hiệu.", ["際", "祭"]),
    ("省", "N2", ["TỈNH", "SẢNH"], ["セイ", "ショウ"], ["かえり.みる", "はぶ.く"], "目", 9, "tiết kiệm, tự xét, bộ ngành", "Nhìn ít đi (少 + 目) để tỉnh ngộ và tiết giảm.", ["少", "目"]),
    ("補", "N2", ["BỔ"], ["ホ"], ["おぎな.う"], "衣", 12, "bổ sung, bù đắp", "Vá tấm áo (衤) cho vẹn toàn.", ["捕", "浦"]),
    ("充", "N2", ["SUNG"], ["ジュウ"], ["あ.てる"], "儿", 6, "bổ sung, đầy đủ", "Dáng người vươn lên tràn đầy sinh lực.", ["流", "統"]),
    ("況", "N2", ["HUỐNG"], ["キョウ"], ["いわ.んや"], "水", 8, "tình huống, tình hình", "Dòng nước (氵) phản chiếu tình hình anh cả (兄).", ["兄", "祝"]),
    ("傾", "N2", ["KHUYNH"], ["ケイ"], ["かたむ.く"], "人", 13, "nghiêng về, khuynh hướng", "Người (亻) nghiêng đầu (頁) sang một phía.", ["頃", "頂"]),
    ("向", "N2", ["HƯỚNG"], ["コウ"], ["む.く", "む.かう"], "口", 6, "hướng về", "Cửa sổ mở quay mặt hướng ra ngoài.", ["同", "回"]),
    ("導", "N2", ["ĐẠO"], ["ドウ"], ["みちび.く"], "寸", 15, "chỉ đạo, hướng dẫn", "Bàn tay (寸) chỉ con đường (道) đúng.", ["道", "尊"]),

    # ================= N1 (30 Kanji) =================
    ("顕", "N1", ["HIỂN"], ["ケン"], ["あきら.か"], "頁", 18, "hiển lộ, rõ rệt", "Đầu mặt (頁) phơi bày rõ rệt dưới ánh sáng.", ["願", "顔"]),
    ("著", "N1", ["TRỨ", "TRƯỚC"], ["チョ"], ["あらわ.す", "いちじる.しい"], "艸", 11, "rõ rệt, trứ tác", "Cây cỏ mọc nổi bật rõ rệt trên thảo nguyên.", ["署", "煮"]),
    ("緻", "N1", ["TRÍ"], ["チ"], ["ち"], "糸", 16, "tinh xảo, tỉ mỉ", "Sợi chỉ (糸) dệt khít đạt đến độ tinh tế.", ["致", "微"]),
    ("網", "N1", ["VÕNG"], ["モウ"], ["あみ"], "糸", 14, "mạng lưới, tấm lưới", "Sợi chỉ (糸) đan chéo thành tấm lưới rộng.", ["綱", "鋼"]),
    ("羅", "N1", ["LA"], ["ラ"], ["ら"], "网", 19, "la liệt, bao quát", "Tấm lưới (罒) giăng rộng bắt chim (隹).", ["維", "網"]),
    ("範", "N1", ["PHẠM"], ["ハン"], ["はん"], "竹", 15, "phạm vi, khuôn mẫu", "Thẻ tre (竹) ghi khuôn phép lái xe (車).", ["犯", "危"]),
    ("疇", "N1", ["TRÙ"], ["チュウ"], ["ちゅう"], "田", 19, "phạm trù", "Thửa ruộng (田) chia ranh giới lâu đời (壽).", ["寿", "鋳"]),
    ("概", "N1", ["KHÁI"], ["ガイ"], ["おおむ.ね"], "木", 14, "khái quát, đại khái", "Thanh gỗ (木) gạt bằng miệng đấu đo đại khái.", ["既", "慨"]),
    ("念", "N1", ["NIỆM"], ["ネン"], ["ねん"], "心", 8, "ý niệm, tâm niệm", "Khoảnh khắc hiện tại (今) khắc sâu trong tim (心).", ["今", "含"]),
    ("抽", "N1", ["TRỪU"], ["チュウ"], ["ぬ.く"], "手", 8, "trừu xuất, rút ra", "Bàn tay (扌) rút phần cốt lõi ra từ gốc (由).", ["油", "由"]),
    ("象", "N1", ["TƯỢNG"], ["ショウ", "ゾウ"], ["かたど.る"], "豕", 12, "hình tượng, con voi", "Hình dáng to lớn rõ nét của con voi.", ["像", "家"]),
    ("徴", "N1", ["TRƯNG", "CHƯNG"], ["チョウ"], ["しるし"], "彳", 14, "đặc trưng, trưng thu", "Bước đi tìm dấu hiệu đặc trưng trên núi.", ["微", "徹"]),
    ("徹", "N1", ["TRIỆT"], ["テツ"], ["てつ"], "彳", 15, "triệt để, xuyên suốt", "Bước đi (彳) xuyên thấu mọi tầng lớp.", ["撤", "微"]),
    ("底", "N1", ["ĐỂ"], ["テイ"], ["そこ"], "广", 8, "đáy, triệt để", "Nền móng thấp nhất (氏) dưới mái hiên (广).", ["低", "抵"]),
    ("抵", "N1", ["ĐỂ"], ["テイ"], ["てい"], "手", 8, "chống cự, va chạm", "Bàn tay (扌) đẩy ngược lại điểm thấp (氏).", ["低", "底"]),
    ("抗", "N1", ["KHÁNG"], ["コウ"], ["あらが.う"], "手", 7, "kháng cự, đối kháng", "Bàn tay (扌) giơ cao đối kháng trực diện.", ["航", "坑"]),
    ("拘", "N1", ["CÂU"], ["コウ"], ["かか.わる"], "手", 8, "câu nệ, giam giữ", "Bàn tay (扌) giữ chặt một câu chữ cố định.", ["句", "駒"]),
    ("泥", "N1", ["NÊ"], ["デイ"], ["どろ"], "水", 8, "bùn đất, câu nệ", "Nước (氵) hòa đất bùn lầy dính chặt.", ["尼", "波"]),
    ("妥", "N1", ["THỎA"], ["ダ"], ["だ"], "女", 7, "thỏa đáng, thỏa hiệp", "Bàn tay đặt xuống dịu dàng tạo sự ổn thỏa.", ["受", "愛"]),
    ("協", "N1", ["HIỆP"], ["キョウ"], ["キョウ"], "十", 8, "hiệp lực, thỏa hiệp", "Mười (十) bàn tay cùng dồn ba sức lực (力).", ["脅", "脇"]),
    ("矛", "N1", ["MÂU"], ["ム"], ["ほこ"], "矛", 5, "cái mâu (giáo)", "Hình ngọn giáo sắc nhọn cổ xưa.", ["予", "序"]),
    ("盾", "N1", ["THUẪN"], ["ジュン"], ["たて"], "目", 9, "cái thuẫn (khiên)", "Tấm khiên che ngang tầm mắt (目) chiến binh.", ["循", "修"]),
    ("推", "N1", ["SUY"], ["スイ"], ["お.す"], "手", 11, "suy luận, thúc đẩy", "Bàn tay (扌) đẩy tiến về phía trước.", ["誰", "雑"]),
    ("敲", "N1", ["XAO"], ["コウ"], ["たた.く"], "攴", 14, "gõ, cân nhắc", "Gõ thử tiếng cao (高) để cân nhắc từng chữ.", ["高", "稿"]),
    ("遂", "N1", ["TOẠI"], ["スイ"], ["と.げる"], "辵", 12, "hoàn thành, toại nguyện", "Bước đi trên đường (辶) đạt tới đích cuối.", ["隊", "墜"]),
    ("凌", "N1", ["LĂNG"], ["リョウ"], ["しの.ぐ"], "冫", 10, "vượt qua, lăng nhục", "Lớp băng lạnh (冫) bị vượt qua trên đỉnh núi.", ["菱", "陵"]),
    ("駕", "N1", ["GIÁ"], ["ガ", "カ"], ["が"], "馬", 15, "vượt trội, điều khiển ngựa", "Gia tăng (加) sức mạnh cho tuấn mã (馬).", ["架", "賀"]),
    ("黎", "N1", ["LÊ"], ["レイ"], ["くろ"], "黍", 15, "bình minh, số đông", "Màu đen sẫm tan dần lúc rạng sáng.", ["黒", "梨"]),
    ("兆", "N1", ["TRIỆU"], ["チョウ"], ["きざ.す", "きざ.し"], "儿", 6, "triệu chứng, điềm báo", "Vết nứt trên mai rùa báo hiệu điềm trước.", ["逃", "跳"]),
    ("醸", "N1", ["NHƯỠNG"], ["ジョウ"], ["かも.す"], "酉", 20, "ủ men, gây ra", "Bình rượu (酉) ủ lâu ngày tạo hương vị sâu.", ["譲", "壌"]),
]

KANJI_CATALOG: list[KanjiSeedItem] = [
    {
        "literal": lit,
        "level": lvl,
        "han_viet": hv,
        "onyomi": on,
        "kunyomi": kun,
        "radical": rad,
        "strokes": strk,
        "meaning_vi": m_vi,
        "mnemonic_vi": mnem,
        "similar": sim,
    }
    for lit, lvl, hv, on, kun, rad, strk, m_vi, mnem, sim in _RAW_KANJI
]
