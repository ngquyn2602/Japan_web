# Japan Web — Nền tảng học tiếng Nhật cho người Việt

Monorepo phát triển nền tảng học tiếng Nhật toàn diện dành cho người Việt, kết hợp giữa **đọc báo tiếng Nhật theo ngữ cảnh (Kotoba News)** và **11 chế độ luyện tập tương tác** (Flashcard Hán-Việt, Nghe hiểu, Ngữ pháp, Điền từ, Sắp xếp câu, Transcript, Đọc mẫu chấm điểm, Shadowing, Hội thoại tình huống, Ôn tập ngắt quãng SRS và Dashboard điểm yếu).

## Cấu trúc dự án

```text
Japan_web/
├── apps/
│   ├── web/                # Frontend Next.js 16 (App Router), React 19, Tailwind CSS v4
│   └── api/                # Backend FastAPI (Python 3.12+/3.13, uv, Pydantic v2)
├── packages/
│   ├── api-client/         # Typed OpenAPI client (@jpan/api-client)
│   └── content/            # Dữ liệu bài đọc mẫu (news.json)
├── docs/
│   └── exams/              # Tài liệu & đề thi luyện tập JLPT N3
├── scripts/                # Preflight check & PostgreSQL Docker-free runner (pgserver)
├── start-web.bat           # Khởi động nhanh Frontend trên Windows
└── start-api.bat           # Khởi động nhanh Backend API trên Windows
```

## Tính năng chính

1. **Kotoba News (`/`):**
   - Đọc bài báo tiếng Nhật theo cấp độ JLPT kèm Furigana, Romaji, bản dịch tiếng Việt.
   - Chạm vào từng từ vựng trọng tâm để tra nghĩa, lưu vào sổ tay cá nhân và theo dõi tiến độ.
   - Nghe đọc bài bằng Web Speech API (`ja-JP`) và làm bài kiểm tra đọc hiểu (chấm qua FastAPI hoặc fallback local).
2. **Không gian luyện tập 11 chế độ (`/practice`):**
   - Từ vựng Flashcard 3D (kèm âm Hán-Việt, mẹo nhớ và đánh giá SRS).
   - Nghe — chọn nghĩa, Sổ tay ngữ pháp, Điền trợ từ/động từ, Sắp xếp câu.
   - Hội thoại & Transcript tương tác, Đọc mẫu chấm điểm 0–100%, Shadowing, Hội thoại tình huống.
   - Hệ thống ôn tập ngắt quãng SM-2 (SRS) và Dashboard thống kê điểm yếu.

## Chạy thử trên máy local

### 1. Chuẩn bị môi trường
```bash
cp .env.example .env
node scripts/preflight.mjs
```

### 2. Chạy Frontend (`http://localhost:3001`)
```bash
cd apps/web
npm install
npm run dev
```

### 3. Chạy Backend API (`http://localhost:8000`)
```bash
cd apps/api
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

## Kiểm thử & Chất lượng mã nguồn

- **Frontend:**
  ```bash
  cd apps/web
  npx next typegen && npm run typecheck && npm test && npm run build
  ```
- **Backend:**
  ```bash
  cd apps/api
  uv run ruff check app tests && uv run mypy app tests && uv run pytest
  ```

## Quy ước nhánh (Git Branches)

- `main`: Mã nguồn ổn định, đã kiểm thử build và test.
- `develop`: Nhánh tích hợp tính năng mới trước khi merge vào `main`.
- `feat/learning-modes`: Phát triển và mở rộng bộ 11 chế độ luyện tập.
- `docs/jlpt-n3-materials`: Tài liệu và đề thi JLPT N3 tham khảo.
