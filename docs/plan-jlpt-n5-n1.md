# KẾ HOẠCH: MỞ RỘNG THEO CẤP ĐỘ JLPT N5 → N1 & CHIẾN LƯỢC DỮ LIỆU

> Phân tích dự án Japan Web (Kotoba News + 11 chế độ luyện tập) và đề xuất
> lộ trình thêm phân cấp trình độ N5–N1 cho 4 mảng: Từ vựng, Ngữ pháp, Đọc hiểu,
> Nghe hiểu — kèm cách thu thập dữ liệu khi hiện tại chưa có data thật.

---

## 1. HIỆN TRẠNG DỰ ÁN (bằng chứng từ mã nguồn)

### 1.1 Kiến trúc hiện có

| Thành phần | Công nghệ | Trạng thái |
|---|---|---|
| `apps/web` | Next.js 16 (App Router) + React 19 + Tailwind CSS v4 | 2 trang: `/` (Kotoba News reader) và `/practice` (11 chế độ) |
| `apps/api` | FastAPI + Pydantic v2 (`app/main.py`, 189 dòng) | Đọc seed từ JSON, chưa kết nối DB thật |
| `packages/content/news.json` | 1 bài đọc mẫu duy nhất, cấp **N3** | Dữ liệu hardcode |
| `apps/web/src/data/learningData.ts` | 54 mục học hardcode trong 8 danh sách | Chỉ có **N5 (14), N4 (9), N3 (3)** — thiếu hoàn toàn N2, N1 |
| Tiến độ người học | `localStorage` (`src/utils/srs.ts`) | Chỉ trên máy local, không đồng bộ |
| Âm thanh | Web Speech API (`speechSynthesis`, `ja-JP`) | TTS của trình duyệt, chưa có file audio thật |
| Hạ tầng `.env` | Đã định nghĩa PostgreSQL, Redis, MinIO/S3, Whisper ASR, pykakasi | **Mới chỉ có trong `.env.example`, chưa được dùng** — `scripts/preflight.mjs` kiểm tra sẵn các dịch vụ này |

### 1.2 Những gì ĐÃ có sẵn làm nền tảng (rất quan trọng — không phải làm từ đầu)

1. **Kiểu `JlptLevel = "N5" | "N4" | "N3" | "N2" | "N1"` đã định nghĩa** trong `src/types/index.ts:1`.
2. **Bộ lọc cấp độ đã có sẵn ở UI**: `practice/page.tsx:31` có `selectedLevel` với `N5..N1 | "ALL"`, và toàn bộ 8 danh sách đều được filter theo `level` (dòng 58–90). N2/N1 hiện chỉ trả về danh sách rỗng.
3. **API đã hỗ trợ filter cấp độ**: `GET /api/v1/news?level=N3` (`main.py`, tham số `level`, `category`, `q`).
4. **Mô hình dữ liệu học tập đã có đủ field cho người Việt**: `VocabularyItem` đã có `hanViet`, `furiganaHtml`, `pitchAccent`, `mnemonic` (mẹo nhớ); `GrammarItem`, `ListeningQuizItem`, `ClozeItem`, `SentenceBuilderItem`, `DialogueItem`, `ShadowingItem`, `RoleplayItem` đều có `level`.
5. **SRS (SM-2) + XP + streak** đã hoạt động ở `src/utils/srs.ts`.
6. **Tài liệu đề JLPT N3** đã có trong `docs/exams/` (đề mô phỏng đọc hiểu theo đúng cấu trúc Mondai 4–7 của đề thật).

### 1.3 Khoảng trống chính (gap analysis)

| Khoảng trống | Bằng chứng |
|---|---|
| Không có data N2, N1 | `learningData.ts` chỉ gán level N5/N4/N3 |
| Chỉ 1 bài đọc (N3), đọc hiểu theo cấp độ gần như trống | `packages/content/news.json` có 1 bài |
| Nghe hiểu chỉ có text để TTS đọc, không có audio thật, không có transcript hội thoại theo cấp | `LISTENING_QUIZ_LIST` dùng `audioPrompt` đọc bằng `speechSynthesis` |
| Không có tài khoản / đồng bộ tiến độ | toàn bộ lưu `localStorage` |
| Không có kanji theo cấp (chỉ có từ vựng) | không có `KanjiItem` trong types |
| Trang chủ là trang đọc tin, chưa phải "learning path theo cấp độ" | `app/page.tsx` render thẳng `NewsReader` |
| Chưa dùng Postgres/Redis/ASR thật | `.env` mới là cấu hình tương lai, API đọc JSON |

---

## 2. CHIẾN LƯỢC THU THẬP DỮ LIỆU (vì hiện tại chưa có data)

### 2.1 Nguyên tắc

- **Ưu tiên nguồn mở / bản quyền an toàn**: không copy nguyên văn đề JLPT chính thức (bản quyền của JEES/The Japan Foundation). Thay vào đó viết **đề mô phỏng theo đúng cấu trúc** (như `docs/exams/De_thi_Doc_hieu_JLPT_N3.md` đã làm đúng hướng này).
- **Tách pipeline dữ liệu khỏi app**: dữ liệu sống ở `packages/content/*.json` (seed) → nạp vào DB qua script seed → API đọc từ DB. App không bao giờ hardcode nội dung học tập nữa.

### 2.2 Nguồn dữ liệu đề xuất cho từng mảng

| Mảng | Nguồn đề xuất | Ghi chú bản quyền | Cách dùng |
|---|---|---|---|
| **Từ vựng N5–N1** | Danh sách từ chính thức JLPT (JLPT official vocab lists được tổng hợp rộng rãi),補 sung nghĩa bằng **JMdict** (EDRDG — bản quyền Creative Commons BY-SA, ghi credit) | JMdict: phải ghi attribution; danh sách JLPT dùng làm tham chiếu nội dung | Script Python crawl JMdict API (`api.jmdict.org`) để lấy reading + nghĩa Anh, rồi dịch/biên soạn nghĩa Việt |
| **Ngữ pháp** | Sách chuẩn.public: "A Dictionary of Basic/Intermediate/Advanced Japanese Grammar" (không copy text, chỉ dùng **cấu trúc điểm ngữ pháp theo cấp**), hoặc tổng hợp từ các đề mô phỏng | Chỉ tham chiếu cấu trúc, tự viết giải thích tiếng Việt | Mỗi `GrammarItem` giữ nguyên schema hiện có |
| **Đọc hiểu** | **NHK News Web Easy** (news easy — nội dung được viết lại đơn giản, dùng được với ghi credit), + tự biên soạn bài ngắn theo chủ đề | NHK Web Easy cho phép dùng với điều kiện; bài tự viết không vấn đề | Mở rộng `news.json` thành `readings.json` với nhiều bài theo level N5→N1, giữ nguyên schema `NewsArticle` |
| **Nghe hiểu** | Câu đơn dùng **TTS** (pykakasi/pyopenjtalk hoặc Web Speech API như hiện tại); hội thoại thật dùng nguồn mở như **JapanesePod101 transcript** (CC) hoặc tự soạn | Tránh dùng audio đề thi thật | `ListeningQuizItem` giữ nguyên, thêm field `audioUrl?` để sau này trỏ file audio thật trên MinIO/S3 |
| **Câu ví dụ** | **Tatoeba** (CC0 — không cần credit) | CC0 an toàn nhất | Script lấy câu ví dụ kèm bản dịch Anh/Việt |
| **Furigana** | `pykakasi` đã có trong `.env` (`READING_PROVIDER=pykakasi`) để tự sinh reading từ kanji | — | một script một lần sinh `furiganaHtml` thay vì gõ tay |
| **Đề mô phỏng thi thử** | Tự viết theo cấu trúc JLPT (Mondai 4–7 như file N3 mẫu) | tự viết = an toàn | mỗi cấp 1–2 đề mô phỏng đọc hiểu + từ vựng/ngữ pháp |

### 2.3 Pipeline xử lý đề xuất (thư mục mới `scripts/content/`)

```
nguồn mở (JMdict API, Tatoeba, NHK Easy, JLPT lists)
        │  scripts/content/fetch_*.py  (crawl + chuẩn hóa, có rate-limit)
        ▼
   raw/  (JSON thô, gitignore nếu lớn)
        │  scripts/content/normalize.py  (pykakasi sinh furigana, gán level, validate schema bằng Pydantic)
        ▼
   packages/content/*.json  (seed hợp lệ — đây là "nguồn chân lý" ở client)
        │  apps/api seed script (sau này: Alembic seed vào PostgreSQL)
        ▼
   API phục vụ theo cấp độ → Web render theo cấp độ
```

- Mọi content mới đều phải **validate qua Pydantic model** (đã có sẵn trong `apps/api/app/main.py`) trước khi vào `packages/content` — schema hiện tại chính là "hợp đồng".
- Quy mô mục tiêu khuyến nghị: mỗi cấp **N5→N1** có khoảng 30–50 từ vựng chọn lọc ở giai đoạn đầu (chất lượng hơn số lượng), 10–15 điểm ngữ pháp, 3–5 bài đọc, 5–8 bài nghe. Tổng ~ 200–300 mục mỗi cấp khi hoàn chỉnh (JLPT thật: N5 ~800 từ, N1 ~10.000 từ — mình sẽ chọn lọc theo tần suất dùng).

---

## 3. PHÂN CẤP THEO N5 → N1 CHO TỪNG MỤC

### 3.1 Từ vựng (`VOCABULARY_LIST` → thành module theo cấp)

- Cấu trúc đề xuất: `packages/content/vocab/{n5,n4,n3,n2,n1}.json`, mỗi từ giữ nguyên `VocabularyItem` (đã đủ: kanji, hiragana, furigana, Hán-Việt, pitch accent, mẹo nhớ, câu ví dụ).
- Thêm mảng **kanji theo cấp** (mới): `KanjiItem { literal, level, meaning, onyomi, kunyomi, radical, strokes, examples[] }` — kanji N5 (80 chữ) → N1 (~2000 chữ), có thể sinh strokes/radical từ **Kanjium/KANJIDIC2** (bản quyền CC BY-SA).
- Flashcard mode thêm filter cấp (đã có) + thêm chế độ ôn theo bộ kanji.

### 3.2 Ngữ pháp (`GRAMMAR_LIST`)

- Chia file theo cấp `grammar/{n5..n1}.json`.
- Số điểm ngữ pháp tham chiếu: N5 ~100, N4 ~150, N3 ~200, N2 ~250, N1 ~300 (chọn lọc còn ~20–30 điểm/cấp ở giai đoạn đầu).
- GrammarMode hiện là "sổ tay" — thêm **bài tập nhận diện** (chọn cấu trúc đúng cho câu) và liên kết chéo với từ vựng dùng trong ví dụ.

### 3.3 Đọc hiểu (Kotoba News — đã có nền)

- Mở rộng `news.json` → `readings/{n5..n1}/*.json` theo đúng schema `NewsArticle` (paragraph có token + reading + vocabularyId, quiz kèm đáp án).
- Thêm **đề mô phỏng đọc hiểu theo cấp** (Mondai 4–7) trong `docs/exams` → chuyển thành data `mock-exams/{level}.json` để có chế độ "Làm đề thi thử" tính giờ trong app.
- API: `GET /api/v1/readings?level=N3&type=news|mock-exam`.

### 3.4 Nghe hiểu (`LISTENING_QUIZ_LIST` + các mode hội thoại)

- Chia theo cấp, giữ `audioPrompt` (TTS) ở giai đoạn đầu; thêm `audioUrl` tùy chọn để phát file thật (lưu trên MinIO bucket `jpan-learner-audio` đã khai báo trong `.env`).
- Mở rộng `DialogueItem`/`ShadowingItem`/`RoleplayItem` theo cấp; ListeningQuiz thêm dạng câu hỏi mới bám đề JLPT (nghe chọn tranh, nghe trả lời câu hỏi, nghe tính huống).
- Chấm phát âm `ReadAloudMode` hiện dùng Web Speech API; định hướng dài hạn dùng **Whisper ASR** (`WHISPER_MODEL_DIR` đã có trong `.env`, provider `fixture` cho test).

### 3.5 Trang chủ (home) — cơ bản đề xuất

Biến trang chủ từ "đọc tin" thành **"Trung tâm học theo cấp độ"**:

1. **Bộ chọn cấp độ N5→N1** (ngay đầu trang, nhớ lựa chọn vào localStorage) — trang chủ lọc toàn bộ nội dung theo cấp đã chọn.
2. **Learning path theo cấp**: 4 thẻ lớn Từ vựng / Ngữ pháp / Đọc hiểu / Nghe → nhảy vào `/practice?mode=...&level=N3` hoặc `/read?level=N3`.
3. **Thẻ tiến độ theo cấp**: % từ đã thuộc, điểm ngữ pháp đã ôn, bài đọc đã xong, điểm nghe trung bình (lấy từ SRS hiện có, nâng cấp dần lên server).
4. **Bài đọc hôm nay** (giữ Kotoba News) nhưng lọc theo cấp đang chọn.
5. Giữ theme sakura 🌸 đã làm.

### 3.6 API cần bổ sung (`apps/api`)

| Endpoint | Mục đích |
|---|---|
| `GET /api/v1/levels` | Danh sách N5–N1 + mô tả + số lượng mục mỗi mảng |
| `GET /api/v1/vocab?level=&q=` | Lọc từ vựng theo cấp, tìm kiếm |
| `GET /api/v1/grammar?level=` | Lọc điểm ngữ pháp |
| `GET /api/v1/readings?level=&type=` | Bài đọc / đề mô phỏng |
| `GET /api/v1/listening?level=` | Bài nghe |
| `GET /api/v1/kanji?level=` | Kanji theo cấp |
| `POST /api/v1/progress` + `GET /api/v1/progress` | Đồng bộ SRS/XP lên server (thay localStorage, cần auth JWT — đã khai báo `JWT_SECRET` trong `.env`) |
| `POST /api/v1/speech/score` | Chấm phát âm bằng Whisper ASR |

---

## 4. LỘ TRÌNH TRIỂN KHAI (roadmap đề xuất)

| Phase | Nội dung | Kết quả cụ thể |
|---|---|---|
| **P0 — Nền dữ liệu (1–2 tuần)** | Tạo `scripts/content/` pipeline: fetch JMdict/Tatoeba, sinh furigana bằng pykakasi, validate bằng Pydantic; tách `learningData.ts` ra `packages/content/*.json` theo cấp | 30–50 từ + 10–15 ngữ pháp mỗi cấp N5, N4; chạy được, test pass |
| **P1 — Trang chủ theo cấp (1 tuần)** | Bộ chọn N5–N1 trên home, learning path 4 mảng, thẻ tiến độ theo cấp, lọc bài đọc hôm nay theo cấp | Home thành trung tâm học theo cấp |
| **P2 — Đọc & Nghe theo cấp (2 tuần)** | 3–5 bài đọc/cấp (schema `NewsArticle`), 5–8 bài nghe/cấp, 1 đề mô phỏng/cấp | `/read?level=` và listening mode đầy đủ N5–N1 |
| **P3 — Hoàn thiện N3→N1 + kanji (2–3 tuần)** | Nẹm data N3/N2/N1, thêm kanji theo cấp, mở rộng mock exam | đủ nội dung 5 cấp |
| **P4 — Server hóa (sau)** | Đưa Postgres + Redis + auth JWT + đồng bộ tiến độ + Whisper ASR thật lên (đã có `.env` và preflight sẵn) | Đa thiết bị, chấm phát âm thật |

### Ưu tiên làm trước (theo giá trị với người học)

1. P0 + P1 (chọn cấp trên trang chủ + data N5/N4) — tạo khác biệt ngay.
2. P2 đọc hiểu theo cấp — tận dụng luôn Kotoba News.
3. P3 N2/N1 + kanji.
4. P4 hạ tầng server.

---

## 5. RỦI RO & LƯU Ý

- **Bản quyền**: không copy đề JLPT chính thức, không copy sách ngữ pháp — chỉ tham chiếu cấu trúc và tự viết nội dung. JMdict/Tatoeba/KANJIDIC2 là CC — phải ghi credit.
- **Chất lượng hơn số lượng**: 30 từ tốt hơn 300 từ gán cấp sai. Mỗi mục cần người duyệt (bạn) trước khi vào seed.
- **Furigana tự sinh** bằng pykakasi có thể sai ở từ hiếm — cần cơ chế override tay trong JSON.
- **Âm thanh**: Web Speech API khác nhau giữa các trình duyệt/OS; bản Windows đọc ja-JP thường giọng máy. Cân nhắc sinh file audio offline bằng pyopenjtalk (đã nhắc trong `.env`) lưu lên S3.
- **Port**: web đang chạy ở 3010 (3000 đang bị dự án khác chiếm) — nhớ cập nhật `CORS_ORIGINS` trong `.env` và `cors_origins` trong `apps/api/app/main.py` nếu đổi port.
