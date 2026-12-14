# Website Công ty Bảo vệ Lâm Sơn Động

React + Vite (frontend) · Supabase (database, auth, storage, realtime) · Vercel (hosting, serverless function, cron) · Gemini (bot viết bài).

## Kiến trúc back-end

```
supabase/schema.sql      Toàn bộ bảng, RLS, trigger, storage, realtime (chạy lại an toàn, tự nâng cấp DB cũ)
supabase/seed.sql        Dữ liệu khởi tạo, SINH TỰ ĐỘNG từ dữ liệu FE (npm run db:seed:generate)
src/lib/supabase.ts      Lớp truy cập dữ liệu dùng chung cho website & trang admin
src/lib/botApi.ts        API trang admin cho bot
bot/                     Bot tự viết & đăng bài (dùng chung cho Vercel Function và dòng lệnh)
api/bot/run.ts           Vercel Function: cron hằng ngày + nút "Chạy bot ngay" trong admin
scripts/                 Sinh seed, tạo tài khoản admin
```

### Các bảng

| Bảng | Nội dung | Khách (anon) | Admin |
|---|---|---|---|
| `posts` | Tin tức & sự kiện (`post_type = news`) + Thư viện / cẩm nang (`research`), có `sections`, `read_time`, `tags`, `source` (admin/bot/seed) | đọc bài đã xuất bản | toàn quyền |
| `hero_slides`, `case_studies`, `stats`, `breaking_news`, `quote_options`, `recruitment_positions` | Nội dung trang chủ | đọc | toàn quyền |
| `quote_requests`, `recruitment_applications` | Báo giá & hồ sơ ứng tuyển từ form | chỉ gửi mới | toàn quyền |
| `admin_users` | Danh sách tài khoản quản trị | — | đọc |
| `bot_settings`, `bot_topics`, `bot_runs` | Cấu hình, hàng đợi chủ đề, nhật ký của bot | — | toàn quyền |

**Quyền quản trị**: chỉ tài khoản có trong `admin_users` (hoặc `app_metadata.role` là `admin` / `superadmin` / `editor`)
mới ghi được dữ liệu. Người dùng đăng nhập thông thường không còn là admin.

## Cài đặt lần đầu

1. **Database** — Supabase Dashboard → SQL Editor: chạy `supabase/schema.sql`, sau đó `supabase/seed.sql`.
   (Hoặc trong trang admin → tab *RLS & Storage SQL* → sao chép → chạy.)
   Chạy lại nhiều lần đều an toàn; database tạo bằng các file SQL cũ sẽ được tự nâng cấp.

2. **Tài khoản admin**
   ```bash
   npm run admin:create -- admin@lamsondong.com "MatKhauManh@2026"
   ```
   Hoặc tạo user tại Dashboard → Authentication → Users → *Add user* (tick *Auto confirm*),
   rồi chạy trong SQL Editor:
   ```sql
   insert into public.admin_users (user_id, email, role)
   select id, email, 'superadmin' from auth.users where email = 'admin@lamsondong.com'
   on conflict do nothing;
   ```
   > Nếu tài khoản `admin@lamsondong.com` còn dùng mật khẩu mặc định cũ (`lamsondong` — từng nằm công khai trong repo), hãy đổi ngay.

3. **Biến môi trường trên Vercel** (Project → Settings → Environment Variables), xem `.env.example`:
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, `CRON_SECRET` (chuỗi ngẫu nhiên ≥ 32 ký tự), tùy chọn `BOT_MODEL`.

## Bot tự động đăng bài

- Lịch: `vercel.json` → mỗi ngày 01:00 UTC (08:00 giờ Việt Nam) gọi `GET /api/bot/run`.
- Mỗi lần chạy: lấy chủ đề ưu tiên cao nhất trong `bot_topics` → Gemini viết bài theo đúng cấu trúc bài trên website
  (mở bài + các mục có tiêu đề) → kiểm tra chất lượng → đăng vào `posts` với `source = 'bot'`.
  Hết chủ đề thì bot tự đề xuất chủ đề kiến thức mới không trùng bài đã có.
- Quản lý trong trang admin → tab **Bot Đăng Bài**: bật/tắt, tự xuất bản hay lưu nháp để duyệt, số bài mỗi lần,
  thêm chủ đề (kèm *ghi chú dữ kiện* cho tin tức thật), chạy ngay, xem lịch sử.
- Bot bị cấm bịa sự kiện / số liệu / khách hàng của công ty; tin tức về công ty chỉ được viết từ ghi chú dữ kiện admin cung cấp.

Chạy từ máy cá nhân (cần `.env`):

```bash
npm run bot -- --dry-run      # xem trước bài, không lưu
npm run bot                   # viết & đăng theo cấu hình
npm run bot -- --topic 12     # viết ngay chủ đề #12
npm run bot -- --fake         # không gọi AI, kiểm tra luồng database
```

## Phát triển

```bash
npm install
npm run dev                # website (API /api/bot/run chỉ có khi chạy "vercel dev" hoặc trên Vercel)
npm run lint               # kiểm tra TypeScript
npm run db:seed:generate   # sinh lại supabase/seed.sql sau khi sửa dữ liệu mặc định trong src/data
```
