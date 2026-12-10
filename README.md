# Kotoba (Japan Web) — Nền tảng học tiếng Nhật N5–N1 cho người Việt

Nền tảng học tiếng Nhật toàn diện từ **N5 đến N1** dành cho người Việt: luyện tập 5 engine cốt lõi + 11 chế độ tự do, đọc hiểu & nghe theo cấp độ, lặp lại ngắt quãng SM-2 (SRS), sổ từ cá nhân, AI hỗ trợ có kiểm duyệt, và linh vật 3D **Pon**.

---

## 1. Kiến trúc hệ thống (Monorepo)

```text
Japan_web/
├── apps/
│   ├── web/                        # Frontend Next.js 16 (App Router), React 19, Tailwind CSS v4
│   │   ├── public/pon/             # 6 sprite 3D của Pon: sit, stand, happy, sad, sleep, celebrate
│   │   └── src/
│   │       ├── styles/tokens.css   # Design tokens + bảng màu JLPT N5-N1
│   │       ├── components/Pon.tsx  # Linh vật 6 trạng thái + phụ kiện theo streak
│   │       └── components/practice/# Phiên luyện tập 10-20 câu + 11 chế độ tự do
│   └── api/                        # Backend FastAPI (Python 3.13, SQLAlchemy 2, Alembic, Pydantic v2)
│       ├── alembic/versions/       # Migrations: core OTP/sessions (0001), learning (0002), curriculum (0003)
│       ├── app/
│       │   ├── core/               # Config (pydantic-settings), JSON logging + X-Request-ID, Errors, Security
│       │   ├── middleware/         # RequestId, SlidingWindow rate limit, Cookie/JWT Auth
│       │   ├── routes/             # Endpoint routers (/api/v1/*) + OpenAPI/Swagger (/docs)
│       │   ├── controllers/        # Orchestration tầng HTTP
│       │   ├── services/           # Auth OTP, SM-2 SRS, Progress/Streak, Pipeline kiểm duyệt, 5 Exercise Engines, AI
│       │   ├── repositories/       # Truy vấn SQLAlchemy chuẩn hóa
│       │   ├── data/               # Kho từ vựng (504 từ), Kanji (150 chữ), Ngữ pháp (75 mẫu + 375 ví dụ) N5-N1
│       │   └── scripts/            # seed.py, seed_curriculum.py, import_content.py, validate_content.py
│       └── tests/                  # Unit & integration tests (OTP, SM-2, streak, coverage, distractors)
├── docs/
│   └── content-policy.md           # Chính sách nguồn mở, bản quyền hậu 2010 & quy trình kiểm duyệt
├── .github/workflows/ci.yml        # GitHub Actions CI: ruff, mypy, PostgreSQL migrations, pytest, next lint/test/build
└── .env.example                    # Danh sách biến môi trường mẫu
```

---

## 2. Backend API Architecture & OpenAPI/Swagger

Kiến trúc phân lớp rõ ràng: **`routes -> controllers -> services -> repositories -> database (SQLAlchemy 2 + Alembic)`**.

- **Tài liệu OpenAPI / Swagger tương tác:** Khi khởi động Backend (`port 8000`), truy cập:
  - Swagger UI: `http://localhost:8000/docs`
  - ReDoc: `http://localhost:8000/redoc`
  - OpenAPI JSON: `http://localhost:8000/openapi.json`
- **Các nhóm endpoint chính (`/api/v1`):**
  - `Auth`: `/auth/send-otp`, `/auth/verify-otp` (hash HMAC-SHA256, hết hạn 5 phút, tối đa 5 lần sai, chống lộ email, cookie `httpOnly` + `sameSite=lax`), `/auth/me`, `/auth/logout`
  - `Profile & Progress`: `/profile/survey`, `/progress/summary`, `/progress/attempt`, `/progress/weak-areas`
  - `SRS (SM-2) & Notebook`: `/srs/due`, `/srs/review`, `/notebook`
  - `Curriculum & 5 Engines`: `/curriculum/paths`, `/curriculum/coverage`, `/curriculum/review-queue`, `/curriculum/review/{type}/{id}`, `/curriculum/engines`, `/curriculum/exercises/session`, `/curriculum/exercises/check`
  - `Reports, AI & Lessons`: `/reports`, `/ai/draft`, `/ai/explain`, `/lessons/access`

Xem thêm chính sách học liệu và kiểm duyệt tại [docs/content-policy.md](docs/content-policy.md).

---

## 3. Hướng dẫn chạy Local

### Yêu cầu
- **Node.js 22+** & `npm`
- **Python 3.13+** & [`uv`](https://docs.astral.sh/uv/)

### Bước 1: Cấu hình biến môi trường
```bash
cp .env.example .env
```
Mặc định `apps/api` dùng SQLite tại `apps/api/.data/kotoba_api.db` (hoặc truyền `KOTOBA_DATABASE_URL=postgresql+psycopg://...` để kết nối PostgreSQL). Ở môi trường `dev`, mã OTP cũng được in ra console của server.

### Bước 2: Khởi chạy Database Migration & Seed học liệu N5–N1 (`apps/api`)
```bash
cd apps/api
uv sync --all-extras
uv run alembic upgrade head
uv run python -m app.scripts.seed
uv run python -m app.scripts.seed_curriculum
uv run python -m app.scripts.validate_content
uv run uvicorn app.main:app --reload --port 8000
```

### Bước 3: Khởi chạy Frontend (`apps/web`, port `3001`)
```bash
cd apps/web
npm install
npm run dev
```
Mở trình duyệt tại `http://localhost:3001`.

---

## 4. Nhập học liệu CSV/JSON từ CLI
```bash
cd apps/api
uv run python -m app.scripts.import_content --format csv --file path/to/words.csv
uv run python -m app.scripts.validate_content
```
Mọi bản ghi thiếu `level`, `level_basis`, `source`, hoặc `license`, hoặc gán nhãn `"official JLPT list"` đều bị pipeline từ chối tự động.

---

## 5. Kiểm thử & CI

- **Backend API:**
  ```bash
  cd apps/api
  uv run ruff check app tests
  uv run mypy app tests
  uv run pytest
  ```
- **Frontend Web:**
  ```bash
  cd apps/web
  npx next typegen && npm run lint && npm run typecheck && npm test && npm run build
  ```

---

## 6. Kiểm tra thủ công giao diện (Manual QA Checklist)
1. **Trang chủ (`/`):** Kiểm tra các phần nối nhau bằng đường lượn sóng SVG (`#DDF1FF` trời -> `#FFF6E9` kem -> `#16233B` navy), huy hiệu cấp độ N5–N1 giữ đúng màu chuẩn (Mint/Blue/Sun/Orange/Peach), cánh hoa anh đào rơi và chế độ `prefers-reduced-motion`.
2. **Linh vật `<Pon />`:** Rê chuột thấy Pon chuyển sang trạng thái `stand` và nghiêng nhẹ theo trỏ chuột; bấm vào Pon để đổi sang `happy` + bật bong bóng từ vựng kèm phát âm tiếng Nhật; đứng yên 30 giây để quan sát trạng thái `sleep`.
3. **Trang Luyện tập (`/practice`):**
   - Chọn cấp độ (`N5`–`N1`) + kỹ năng + số câu (`10 / 15 / 20`). Kiểm tra trạng thái hover và selected khác biệt rõ rệt.
   - Chạy hết phiên: thanh tiến độ tăng theo từng câu, trả lời đúng/sai hiện giải thích ngay và Pon đổi cảm xúc (`happy` / `sad` -> `celebrate` khi xong).
   - Tại màn hình Tổng kết, kiểm tra độ chính xác %, phân tích điểm yếu theo kỹ năng và bấm **"Làm lại N câu sai"**.
   - Mở mục **"Luyện tập tự do (Free practice)"** để chuyển đổi giữa 11 chế độ riêng lẻ.
4. **Mobile (`390px`) & OpenAPI (`/docs`):** Mở Chrome DevTools kiểm tra không tràn ngang trên 390px và các endpoint FastAPI hiển thị đầy đủ trên `http://localhost:8000/docs`.
