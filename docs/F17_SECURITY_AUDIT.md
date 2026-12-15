# Báo cáo Rà soát Bảo mật & Quyền riêng tư (F17)

**Ngày kiểm tra:** 2026-12-15  
**Phạm vi:** `apps/api` (FastAPI + SQLAlchemy) & `apps/web` (Next.js 16 proxy & routes)

---

## 1. Các cơ chế đã đạt yêu cầu sẵn có

| Hạng mục F17 | Trạng thái | Ghi chú kiểm chứng |
| --- | --- | --- |
| Đăng nhập OTP không mật khẩu | Đạt | Mã OTP 6 số CSPRNG (`secrets.randbelow`), băm HMAC-SHA256 kèm `salt` + `AUTH_SECRET`, TTL 5 phút, tối đa 5 lần thử sai, single-use, so sánh constant-time (`hmac.compare_digest`), không lộ tài khoản tồn tại hay chưa. |
| Giới hạn tần suất theo email & IP | Đạt | Lưu bền vững trong bảng `rate_limit_events` (chỉ mục `(bucket_key, created_at)`), tự chuyển sang Redis khi `REDIS_URL` khả dụng, tin cậy `X-Forwarded-For` chỉ từ `TRUSTED_PROXY_IPS`. |
| Cookie phiên & thu hồi JWT | Đạt | `kotoba_api_access` (JWT ngắn hạn mang claim `sid`) và `kotoba_api_session` (opaque token SHA-256) đều `httpOnly`, `SameSite=Lax`, `Secure` theo `COOKIE_SECURE`. `logout` thu hồi session trong DB và từ chối access token ngay lập tức. |
| Chống CSRF trên phương thức ghi | Đạt | `CsrfProtectionMiddleware` bắt buộc `X-Kotoba-Client` (`web` / `web-ssr`) cùng kiểm tra `Origin`/`Referer` và trusted peer cho SSR proxy. |
| Fail-closed trong môi trường production | Đạt | Từ chối khởi động nếu đặt `DEMO_OTP_CODE`, `COOKIE_SECURE=false`, hoặc `JWT_SECRET`/`AUTH_SECRET` là chuỗi mẫu mặc định. |

---

## 2. Lỗ hổng & điểm thiếu hụt phát hiện trong F17 và đã khắc phục

1. **Rò rỉ mã OTP và email thô vào JSON log (`mailer_service.py`, `core/logging.py`)**
   - *Vấn đề:* `MailerService.send_otp` khi chạy chế độ `console` ghi `{"email": email, "otp": code}` trực tiếp vào `logger.info(...)`, vi phạm yêu cầu `"log không chứa mã OTP"`.
   - *Khắc phục:* Gỡ `otp` khỏi log và che email dạng `l***@kotoba.vn`; bổ sung `scrub_log_fields()` trong `JsonLogFormatter` để tự động che `[REDACTED]` mọi field nhạy cảm (`otp`, `token`, `secret`, `password`, `authorization`, `cookie`). Trong `APP_ENV=development`, mã OTP cục bộ được ghi ra `apps/api/.data/dev_otp_hint.txt` thay vì stdout log.

2. **Bypass kiểm tra access token thu hồi/hết hạn (`middleware/auth.py`)**
   - *Vấn đề:* Khi request gửi kèm `kotoba_api_access` đã hết hạn hoặc bị `sid`-revoke, `get_optional_user()` từng rơi xuống fallback đọc cookie `kotoba_api_session` trực tiếp trên các route thường thay vì trả `401` để ép làm mới qua `/api/v1/auth/refresh`.
   - *Khắc phục:* Nếu request có gửi `kotoba_api_access`, trả thẳng kết quả xác thực của JWT + `sid`; không fallback sang refresh cookie khi access cookie không hợp lệ.

3. **Thiếu API xuất dữ liệu và xóa tài khoản ở nguồn chuẩn `apps/api`**
   - *Vấn đề:* `GET /api/v1/profile/export` và `DELETE /api/v1/profile/account` mới tồn tại ở lớp proxy Next.js, chưa có trên `apps/api`.
   - *Khắc phục:* Bổ sung `GET /api/v1/profile/export` (chỉ trả dữ liệu thuộc `current_user.id`) và `DELETE /api/v1/profile/account` (xóa `CASCADE` dữ liệu cá nhân, đặt `error_reports.user_id = NULL`, xóa cookie phiên).

4. **Kiểm thử cách ly dữ liệu liên tài khoản (401/403/404)**
   - *Khắc phục:* Bổ sung `apps/api/tests/test_f17_security.py` kiểm tra người dùng B không thể đọc/sửa/xóa sổ từ, thẻ SRS của người dùng A, non-admin bị chặn `403` trên `/api/v1/reports`, và `401` cho request ẩn danh.

---

## 3. Hạng mục vận hành còn lại (Ngoài mã nguồn / Sprint sau)

- **Sao lưu PostgreSQL định kỳ:** Cần cấu hình cron `pg_dump` + kiểm thử phục hồi trên hạ tầng triển khai ở giai đoạn vận hành (Phase 5).
- **Security Headers ở lớp biên (CSP/HSTS/X-Frame-Options):** Dự kiến hoàn thiện ở cấu hình biên Next.js trong Phase 5.
