# Website Công ty Bảo vệ Lâm Sơn Động

React + Vite (frontend) · Supabase (database, auth, storage, realtime) · Vercel (hosting, cron dự phòng).

## Kiến trúc back-end

```
supabase/schema.sql      Toàn bộ bảng, RLS, trigger, storage, realtime (chạy lại an toàn, tự nâng cấp DB cũ)
supabase/seed.sql        Dữ liệu khởi tạo, SINH TỰ ĐỘNG từ dữ liệu FE (npm run db:seed:generate)
src/lib/supabase.ts      Lớp truy cập dữ liệu dùng chung cho website & trang admin
content/articles/*.md    Bài viết soạn sẵn cho lịch đăng tự động (Markdown)
bot/publisher.ts         Hàm xuất bản bài đến hạn (dùng chung cho Vercel Cron và dòng lệnh)
api/cron/publish-posts.ts  Vercel Cron dự phòng (chính là pg_cron trong Supabase)
scripts/                 Sinh seed từ dữ liệu FE + bài viết, tạo tài khoản admin, đăng bài đến hạn
```

### Các bảng

| Bảng | Nội dung | Khách (anon) | Admin |
|---|---|---|---|
| `posts` | Tin tức & sự kiện (`post_type = news`) + Thư viện / cẩm nang (`research`), có `sections`, `read_time`, `tags`, `source` (admin/bot/seed) | đọc bài đã xuất bản | toàn quyền |
| `hero_slides`, `case_studies`, `stats`, `breaking_news`, `quote_options`, `recruitment_positions` | Nội dung trang chủ | đọc | toàn quyền |
| `quote_requests`, `recruitment_applications` | Báo giá & hồ sơ ứng tuyển từ form | chỉ gửi mới | toàn quyền |
| `admin_users` | Danh sách tài khoản quản trị | — | đọc |
| `publish_log` | Nhật ký các lần tự động xuất bản bài hẹn giờ | — | đọc |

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
   `SUPABASE_SECRET_KEY`, `CRON_SECRET` (chuỗi ngẫu nhiên ≥ 32 ký tự).

## Đăng bài tự động theo lịch ("bot" đăng bài)

Không dùng AI hay API bên ngoài: bài viết được soạn sẵn trong `content/articles/` và nạp vào database dưới dạng
**bài hẹn giờ** (`published = false`, `scheduled_at` = thời điểm đăng). Hàm SQL `public.publish_scheduled_posts()`
xuất bản mọi bài đã đến hạn, được gọi bởi:

- **pg_cron** ngay trong Supabase, mỗi 15 phút (được bật tự động khi chạy `schema.sql`; nếu không bật được,
  vào Dashboard → Database → Extensions → bật `pg_cron` rồi chạy lại `schema.sql`);
- **Vercel Cron** dự phòng, 08:00 hằng ngày (`/api/cron/publish-posts`, cần `CRON_SECRET` và `SUPABASE_SECRET_KEY`);
- nút **"Đăng bài đến hạn ngay"** trong trang admin → tab **Lịch Đăng Bài**.

Bộ 12 bài hiện có: bài đầu đăng ngay khi chạy seed, các bài sau tự đăng **mỗi 3 ngày lúc 08:00** (giờ VN).
Trong tab *Lịch Đăng Bài* có thể đổi giờ, đăng ngay, hủy lịch hoặc mở bài để sửa. Khi soạn bài mới trong tab
*Bài viết*, tắt "Xuất bản" và chọn "Hẹn giờ đăng" để đưa bài vào lịch.

Thêm bài mới vào kho nội dung:

1. Tạo file `content/articles/NN-ten-bai.md` theo cùng định dạng (front-matter + phần mở bài + các mục `## Tiêu đề`).
   Có thể đặt `day: 5` để hẹn 5 ngày sau khi chạy seed (mặc định: thứ tự file × 3 ngày).
2. `npm run content:build` để sinh lại `supabase/seed.sql`, rồi chạy file này trong SQL Editor
   (bài đã có được giữ nguyên, chỉ bài mới được thêm vào lịch).

## Phát triển

```bash
npm install
npm run dev                # website
npm run lint               # kiểm tra TypeScript
npm run content:build      # sinh lại supabase/seed.sql sau khi sửa src/data hoặc content/articles
npm run publish:due        # xuất bản ngay các bài hẹn giờ đã đến hạn (cần .env)
```
