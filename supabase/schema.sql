-- ==============================================================================
-- LÂM SƠN ĐỘNG - SCHEMA CƠ SỞ DỮ LIỆU SUPABASE (BẢN HỢP NHẤT)
-- ==============================================================================
-- Cách dùng: Supabase Dashboard -> SQL Editor -> New query -> dán toàn bộ file -> RUN.
-- Sau đó chạy tiếp supabase/seed.sql để nạp dữ liệu bài viết / nội dung mặc định.
--
-- Script này IDEMPOTENT: chạy lại bao nhiêu lần cũng được. Nó cũng tự nâng cấp
-- các database đã tạo bằng các file SQL cũ (supabase_schema.sql, supabase-cms-setup.sql):
--   * đổi tên cột camelCase bị Postgres hạ thành chữ thường (imageurl -> image_url, ...)
--   * thêm các cột mới còn thiếu, sửa sequence bị lệch do seed id thủ công
--   * xóa bản ghi quote_options trùng lặp
--
-- PHÂN QUYỀN: chỉ tài khoản nằm trong bảng public.admin_users (hoặc có
-- app_metadata.role = admin/superadmin/editor) mới được ghi dữ liệu CMS.
-- Người dùng đăng nhập thông thường KHÔNG còn là admin.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 0. TIỆN ÍCH CHUNG
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Đổi tên cột của các schema cũ (camelCase không có dấu nháy => chữ thường).
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('hero_slides',  'imageurl',         'image_url'),
      ('hero_slides',  'ctatext',          'cta_text'),
      ('hero_slides',  'secondaryctatext', 'secondary_cta_text'),
      ('case_studies', 'imageurl',         'image_url'),
      ('case_studies', 'readtime',         'read_time'),
      ('case_studies', 'guardcount',       'guard_count')
    ) AS t(tbl, old_col, new_col)
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = r.tbl AND column_name = r.old_col
    ) AND NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = r.tbl AND column_name = r.new_col
    ) THEN
      EXECUTE format('ALTER TABLE public.%I RENAME COLUMN %I TO %I', r.tbl, r.old_col, r.new_col);
    END IF;
  END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 1. QUẢN TRỊ VIÊN & HÀM KIỂM TRA QUYỀN
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id    UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email      TEXT,
  role       TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('superadmin', 'admin', 'editor')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- is_admin(): đúng khi JWT hiện tại là của quản trị viên.
-- Chỉ tin app_metadata (người dùng KHÔNG tự sửa được) hoặc bảng admin_users.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'superadmin', 'editor')
    OR COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false)
    OR COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_super_admin')::boolean, false)
    OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = auth.uid()),
    false
  );
$$;

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_users: admin đọc" ON public.admin_users;
CREATE POLICY "admin_users: admin đọc" ON public.admin_users
  FOR SELECT USING (public.is_admin());

-- Tự động cấp quyền cho tài khoản quản trị mặc định nếu tài khoản đã tồn tại trong Auth.
-- (Tạo tài khoản tại Dashboard -> Authentication -> Users -> Add user, rồi chạy lại script,
--  hoặc dùng: npm run admin:create -- <email> <mật-khẩu>)
INSERT INTO public.admin_users (user_id, email, role)
SELECT id, email, 'superadmin' FROM auth.users WHERE lower(email) = 'admin@lamsondong.com'
ON CONFLICT (user_id) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 2. BÀI VIẾT (posts) — Tin tức & Sự kiện + Thư viện nghiên cứu / Cẩm nang
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.posts (
  id          BIGSERIAL PRIMARY KEY,
  title       TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  content     TEXT NOT NULL DEFAULT '',
  excerpt     TEXT,
  cover_image TEXT,
  category    TEXT DEFAULT 'Tin tức & Sự kiện',
  published   BOOLEAN NOT NULL DEFAULT true,
  author      TEXT DEFAULT 'Ban Biên Tập Lâm Sơn Động',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS post_type TEXT NOT NULL DEFAULT 'news' CHECK (post_type IN ('news', 'research')),
  ADD COLUMN IF NOT EXISTS sections JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS read_time TEXT,
  ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'admin' CHECK (source IN ('admin', 'bot', 'seed')),
  ADD COLUMN IF NOT EXISTS seo_title TEXT,
  ADD COLUMN IF NOT EXISTS seo_description TEXT;

CREATE INDEX IF NOT EXISTS posts_published_created_idx ON public.posts (published, created_at DESC);
CREATE INDEX IF NOT EXISTS posts_type_idx ON public.posts (post_type);

-- Tự điền published_at khi bài được xuất bản lần đầu.
CREATE OR REPLACE FUNCTION public.posts_before_write()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.published AND NEW.published_at IS NULL THEN
    NEW.published_at = NOW();
  END IF;
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS posts_before_write ON public.posts;
CREATE TRIGGER posts_before_write BEFORE INSERT OR UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.posts_before_write();

ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Cho phép xem bài viết công khai" ON public.posts;
DROP POLICY IF EXISTS "Cho phép quản lý bài viết" ON public.posts;
DROP POLICY IF EXISTS "Admin toàn quyền quản lý posts" ON public.posts;
DROP POLICY IF EXISTS "Public can view published posts" ON public.posts;
DROP POLICY IF EXISTS "Admin full CRUD on posts" ON public.posts;
DROP POLICY IF EXISTS "posts: công khai đọc bài đã xuất bản" ON public.posts;
DROP POLICY IF EXISTS "posts: admin toàn quyền" ON public.posts;

CREATE POLICY "posts: công khai đọc bài đã xuất bản" ON public.posts
  FOR SELECT USING (published = true OR public.is_admin());
CREATE POLICY "posts: admin toàn quyền" ON public.posts
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- 3. HERO SLIDES (banner trang chủ)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.hero_slides (
  id                 TEXT PRIMARY KEY,
  tag                TEXT NOT NULL DEFAULT '',
  title              TEXT NOT NULL,
  description        TEXT NOT NULL DEFAULT '',
  image_url          TEXT NOT NULL,
  cta_text           TEXT,
  secondary_cta_text TEXT,
  category           TEXT
);

ALTER TABLE public.hero_slides
  ALTER COLUMN tag SET DEFAULT '',
  ADD COLUMN IF NOT EXISTS duration INTEGER NOT NULL DEFAULT 5000,
  ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DROP TRIGGER IF EXISTS hero_slides_updated_at ON public.hero_slides;
CREATE TRIGGER hero_slides_updated_at BEFORE UPDATE ON public.hero_slides
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.hero_slides ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Cho phép xem hero slides" ON public.hero_slides;
DROP POLICY IF EXISTS "Cho phép xem hero_slides công khai" ON public.hero_slides;
DROP POLICY IF EXISTS "Cho phép quản lý hero slides" ON public.hero_slides;
DROP POLICY IF EXISTS "Admin toàn quyền quản lý hero_slides" ON public.hero_slides;
DROP POLICY IF EXISTS "Public can view hero slides" ON public.hero_slides;
DROP POLICY IF EXISTS "Admin full CRUD on hero slides" ON public.hero_slides;
DROP POLICY IF EXISTS "hero_slides: công khai đọc" ON public.hero_slides;
DROP POLICY IF EXISTS "hero_slides: admin toàn quyền" ON public.hero_slides;

CREATE POLICY "hero_slides: công khai đọc" ON public.hero_slides
  FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "hero_slides: admin toàn quyền" ON public.hero_slides
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- 4. DỰ ÁN TIÊU BIỂU (case_studies)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.case_studies (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  client      TEXT NOT NULL,
  sector      TEXT NOT NULL,
  image_url   TEXT NOT NULL,
  challenge   TEXT NOT NULL,
  solution    TEXT NOT NULL,
  result      TEXT NOT NULL,
  read_time   TEXT DEFAULT '5 phút đọc',
  summary     TEXT,
  period      TEXT,
  guard_count TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.case_studies
  ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DROP TRIGGER IF EXISTS case_studies_updated_at ON public.case_studies;
CREATE TRIGGER case_studies_updated_at BEFORE UPDATE ON public.case_studies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.case_studies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Cho phép xem case studies" ON public.case_studies;
DROP POLICY IF EXISTS "Cho phép xem case_studies công khai" ON public.case_studies;
DROP POLICY IF EXISTS "Cho phép quản lý case studies" ON public.case_studies;
DROP POLICY IF EXISTS "Admin toàn quyền quản lý case_studies" ON public.case_studies;
DROP POLICY IF EXISTS "Public can view case studies" ON public.case_studies;
DROP POLICY IF EXISTS "Admin full CRUD on case studies" ON public.case_studies;
DROP POLICY IF EXISTS "case_studies: công khai đọc" ON public.case_studies;
DROP POLICY IF EXISTS "case_studies: admin toàn quyền" ON public.case_studies;

CREATE POLICY "case_studies: công khai đọc" ON public.case_studies
  FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "case_studies: admin toàn quyền" ON public.case_studies
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- 5. CHỈ SỐ NĂNG LỰC (stats)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.stats (
  id            BIGSERIAL PRIMARY KEY,
  title         TEXT NOT NULL,
  numeric_value TEXT NOT NULL,
  unit          TEXT DEFAULT '+',
  suffix        TEXT DEFAULT '+',
  description   TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.stats
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DROP TRIGGER IF EXISTS stats_updated_at ON public.stats;
CREATE TRIGGER stats_updated_at BEFORE UPDATE ON public.stats
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.stats ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Cho phép xem stats công khai" ON public.stats;
DROP POLICY IF EXISTS "Cho phép quản trị viên thêm stats" ON public.stats;
DROP POLICY IF EXISTS "Cho phép quản trị viên cập nhật stats" ON public.stats;
DROP POLICY IF EXISTS "Cho phép quản trị viên xóa stats" ON public.stats;
DROP POLICY IF EXISTS "Cho phép quản trị viên quản lý stats" ON public.stats;
DROP POLICY IF EXISTS "Admin toàn quyền quản lý stats" ON public.stats;
DROP POLICY IF EXISTS "stats: công khai đọc" ON public.stats;
DROP POLICY IF EXISTS "stats: admin toàn quyền" ON public.stats;

CREATE POLICY "stats: công khai đọc" ON public.stats
  FOR SELECT USING (true);
CREATE POLICY "stats: admin toàn quyền" ON public.stats
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- 6. TIN NHANH (breaking_news)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.breaking_news (
  id            BIGSERIAL PRIMARY KEY,
  title         TEXT NOT NULL,
  link          TEXT DEFAULT '',
  is_active     BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.breaking_news
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DROP TRIGGER IF EXISTS breaking_news_updated_at ON public.breaking_news;
CREATE TRIGGER breaking_news_updated_at BEFORE UPDATE ON public.breaking_news
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.breaking_news ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Cho phép xem tin nhanh công khai" ON public.breaking_news;
DROP POLICY IF EXISTS "Admin toàn quyền quản lý tin nhanh" ON public.breaking_news;
DROP POLICY IF EXISTS "Public can view active breaking news" ON public.breaking_news;
DROP POLICY IF EXISTS "Admin full CRUD on breaking news" ON public.breaking_news;
DROP POLICY IF EXISTS "breaking_news: công khai đọc" ON public.breaking_news;
DROP POLICY IF EXISTS "breaking_news: admin toàn quyền" ON public.breaking_news;

CREATE POLICY "breaking_news: công khai đọc" ON public.breaking_news
  FOR SELECT USING (true);
CREATE POLICY "breaking_news: admin toàn quyền" ON public.breaking_news
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- 7. YÊU CẦU BÁO GIÁ (quote_requests) — khách gửi, admin quản lý
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quote_requests (
  id                        BIGSERIAL PRIMARY KEY,
  client_name               TEXT NOT NULL,
  phone                     TEXT NOT NULL,
  email                     TEXT,
  service_needed            TEXT DEFAULT 'Bảo vệ Mục tiêu Cố định',
  message                   TEXT,
  status                    TEXT NOT NULL DEFAULT 'new'
                            CHECK (status IN ('new', 'contacted', 'closed', 'processing', 'completed', 'cancelled')),
  company_name              TEXT,
  total_estimate            NUMERIC,
  estimated_price_formatted TEXT,
  source                    TEXT DEFAULT 'consultation_form',
  notes                     TEXT,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.quote_requests
  ADD COLUMN IF NOT EXISTS job_title TEXT,
  ADD COLUMN IF NOT EXISTS region TEXT,
  ADD COLUMN IF NOT EXISTS target_type TEXT,
  ADD COLUMN IF NOT EXISTS guards_24h INTEGER,
  ADD COLUMN IF NOT EXISTS guards_12h INTEGER,
  ADD COLUMN IF NOT EXISTS options JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS quote_requests_created_idx ON public.quote_requests (created_at DESC);

DROP TRIGGER IF EXISTS quote_requests_updated_at ON public.quote_requests;
CREATE TRIGGER quote_requests_updated_at BEFORE UPDATE ON public.quote_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.quote_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Cho phép khách gửi yêu cầu báo giá" ON public.quote_requests;
DROP POLICY IF EXISTS "Cho phép xem và cập nhật yêu cầu báo giá" ON public.quote_requests;
DROP POLICY IF EXISTS "Cho phép thêm yêu cầu báo giá" ON public.quote_requests;
DROP POLICY IF EXISTS "Admin toàn quyền quản lý quote_requests" ON public.quote_requests;
DROP POLICY IF EXISTS "Public can submit quote request" ON public.quote_requests;
DROP POLICY IF EXISTS "Admin full CRUD on quote requests" ON public.quote_requests;
DROP POLICY IF EXISTS "quote_requests: khách gửi yêu cầu" ON public.quote_requests;
DROP POLICY IF EXISTS "quote_requests: admin toàn quyền" ON public.quote_requests;

-- Khách (anon) chỉ được THÊM yêu cầu mới, không đọc/sửa được dữ liệu của người khác.
CREATE POLICY "quote_requests: khách gửi yêu cầu" ON public.quote_requests
  FOR INSERT WITH CHECK (status = 'new');
CREATE POLICY "quote_requests: admin toàn quyền" ON public.quote_requests
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- 8. TÙY CHỌN BÁO GIÁ (quote_options)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quote_options (
  id             BIGSERIAL PRIMARY KEY,
  category       TEXT NOT NULL CHECK (category IN ('service_type', 'target_objective', 'pricing_tier')),
  label          TEXT NOT NULL,
  value          TEXT NOT NULL,
  price_estimate NUMERIC NOT NULL DEFAULT 0,
  description    TEXT,
  is_active      BOOLEAN NOT NULL DEFAULT true,
  display_order  INTEGER NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.quote_options
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Schema cũ seed không có khóa duy nhất nên mỗi lần chạy lại bị nhân bản: dọn trùng trước.
DELETE FROM public.quote_options a
  USING public.quote_options b
  WHERE a.category = b.category AND a.value = b.value AND a.id > b.id;
CREATE UNIQUE INDEX IF NOT EXISTS quote_options_category_value_key
  ON public.quote_options (category, value);

DROP TRIGGER IF EXISTS quote_options_updated_at ON public.quote_options;
CREATE TRIGGER quote_options_updated_at BEFORE UPDATE ON public.quote_options
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.quote_options ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Cho phép xem tùy chọn báo giá công khai" ON public.quote_options;
DROP POLICY IF EXISTS "Cho phép quản trị viên quản lý tùy chọn báo giá" ON public.quote_options;
DROP POLICY IF EXISTS "Cho phép quản lý tùy chọn báo giá" ON public.quote_options;
DROP POLICY IF EXISTS "Admin toàn quyền quản lý quote_options" ON public.quote_options;
DROP POLICY IF EXISTS "quote_options: công khai đọc" ON public.quote_options;
DROP POLICY IF EXISTS "quote_options: admin toàn quyền" ON public.quote_options;

CREATE POLICY "quote_options: công khai đọc" ON public.quote_options
  FOR SELECT USING (true);
CREATE POLICY "quote_options: admin toàn quyền" ON public.quote_options
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- 9. VỊ TRÍ TUYỂN DỤNG (recruitment_positions)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recruitment_positions (
  id            BIGSERIAL PRIMARY KEY,
  title         TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,
  badge         TEXT DEFAULT 'Tuyển liên tục',
  salary_range  TEXT NOT NULL,
  quantity      TEXT DEFAULT '20 người',
  location      TEXT NOT NULL,
  work_type     TEXT DEFAULT 'Theo ca / Toàn thời gian',
  description   TEXT NOT NULL,
  requirements  TEXT,
  benefits      TEXT,
  deadline      TEXT DEFAULT 'Tuyển liên tục trong tháng',
  is_active     BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.recruitment_positions
  ADD COLUMN IF NOT EXISTS image_url TEXT;

DROP TRIGGER IF EXISTS recruitment_positions_updated_at ON public.recruitment_positions;
CREATE TRIGGER recruitment_positions_updated_at BEFORE UPDATE ON public.recruitment_positions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.recruitment_positions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can view active jobs" ON public.recruitment_positions;
DROP POLICY IF EXISTS "Admin full CRUD on recruitment positions" ON public.recruitment_positions;
DROP POLICY IF EXISTS "recruitment_positions: công khai đọc" ON public.recruitment_positions;
DROP POLICY IF EXISTS "recruitment_positions: admin toàn quyền" ON public.recruitment_positions;

CREATE POLICY "recruitment_positions: công khai đọc" ON public.recruitment_positions
  FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "recruitment_positions: admin toàn quyền" ON public.recruitment_positions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- 10. HỒ SƠ ỨNG TUYỂN (recruitment_applications)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recruitment_applications (
  id               BIGSERIAL PRIMARY KEY,
  full_name        TEXT NOT NULL,
  phone            TEXT NOT NULL,
  birth_year       TEXT,
  position_applied TEXT NOT NULL,
  experience       TEXT,
  notes            TEXT,
  resume_url       TEXT,
  status           TEXT NOT NULL DEFAULT 'new'
                   CHECK (status IN ('new', 'contacted', 'interview_scheduled', 'hired', 'rejected')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.recruitment_applications
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS recruitment_applications_created_idx
  ON public.recruitment_applications (created_at DESC);

DROP TRIGGER IF EXISTS recruitment_applications_updated_at ON public.recruitment_applications;
CREATE TRIGGER recruitment_applications_updated_at BEFORE UPDATE ON public.recruitment_applications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.recruitment_applications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public candidates can submit application" ON public.recruitment_applications;
DROP POLICY IF EXISTS "Admin full CRUD on recruitment applications" ON public.recruitment_applications;
DROP POLICY IF EXISTS "recruitment_applications: ứng viên nộp hồ sơ" ON public.recruitment_applications;
DROP POLICY IF EXISTS "recruitment_applications: admin toàn quyền" ON public.recruitment_applications;

CREATE POLICY "recruitment_applications: ứng viên nộp hồ sơ" ON public.recruitment_applications
  FOR INSERT WITH CHECK (status = 'new');
CREATE POLICY "recruitment_applications: admin toàn quyền" ON public.recruitment_applications
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- 11. LỊCH ĐĂNG BÀI TỰ ĐỘNG ("bot" đăng bài)
-- ------------------------------------------------------------------------------
-- Bài viết có published = false và scheduled_at = thời điểm hẹn đăng.
-- Hàm publish_scheduled_posts() xuất bản mọi bài đã đến hạn; được gọi bởi pg_cron
-- (mỗi 15 phút, ngay trong Supabase), Vercel Cron (dự phòng) hoặc nút "Đăng bài đến hạn" trong admin.

-- Dọn các bảng của phiên bản bot dùng AI trước đây (không còn sử dụng)
DROP TABLE IF EXISTS public.bot_runs CASCADE;
DROP TABLE IF EXISTS public.bot_topics CASCADE;
DROP TABLE IF EXISTS public.bot_settings CASCADE;

ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS posts_scheduled_idx ON public.posts (scheduled_at) WHERE published = false;
CREATE INDEX IF NOT EXISTS posts_published_at_idx ON public.posts (published_at DESC NULLS LAST);

-- Nhật ký mỗi lần chạy lịch đăng
CREATE TABLE IF NOT EXISTS public.publish_log (
  id           BIGSERIAL PRIMARY KEY,
  trigger      TEXT NOT NULL DEFAULT 'cron' CHECK (trigger IN ('cron', 'manual', 'cli')),
  published    INTEGER NOT NULL DEFAULT 0,
  post_ids     BIGINT[] NOT NULL DEFAULT '{}',
  titles       TEXT[] NOT NULL DEFAULT '{}',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS publish_log_created_idx ON public.publish_log (created_at DESC);

ALTER TABLE public.publish_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "publish_log: admin đọc" ON public.publish_log;
CREATE POLICY "publish_log: admin đọc" ON public.publish_log
  FOR SELECT USING (public.is_admin());

CREATE OR REPLACE FUNCTION public.publish_scheduled_posts(p_trigger TEXT DEFAULT 'manual')
RETURNS TABLE (id BIGINT, slug TEXT, title TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ids BIGINT[];
  v_titles TEXT[];
BEGIN
  -- Chỉ admin, service role (Vercel Cron / script) hoặc pg_cron (chạy bằng user postgres)
  IF NOT (
    public.is_admin()
    OR COALESCE(auth.role(), '') = 'service_role'
    OR session_user IN ('postgres', 'supabase_admin')
  ) THEN
    RAISE EXCEPTION 'Không có quyền đăng bài theo lịch' USING ERRCODE = '42501';
  END IF;

  WITH due AS (
    SELECT p.id FROM public.posts p
    WHERE p.published = false AND p.scheduled_at IS NOT NULL AND p.scheduled_at <= NOW()
    ORDER BY p.scheduled_at
    FOR UPDATE SKIP LOCKED
  ), upd AS (
    UPDATE public.posts p
    SET published = true, published_at = p.scheduled_at
    FROM due WHERE p.id = due.id
    RETURNING p.id, p.title, p.scheduled_at
  )
  SELECT COALESCE(array_agg(upd.id ORDER BY upd.scheduled_at), '{}'),
         COALESCE(array_agg(upd.title ORDER BY upd.scheduled_at), '{}')
  INTO v_ids, v_titles FROM upd;

  IF array_length(v_ids, 1) > 0 OR p_trigger <> 'cron' THEN
    INSERT INTO public.publish_log (trigger, published, post_ids, titles)
    VALUES (CASE WHEN p_trigger IN ('cron', 'manual', 'cli') THEN p_trigger ELSE 'manual' END,
            COALESCE(array_length(v_ids, 1), 0), v_ids, v_titles);
  END IF;

  RETURN QUERY SELECT p.id, p.slug, p.title FROM public.posts p WHERE p.id = ANY (v_ids) ORDER BY p.published_at;
END;
$$;

REVOKE ALL ON FUNCTION public.publish_scheduled_posts(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.publish_scheduled_posts(TEXT) TO authenticated, service_role;

-- Lịch chạy ngay trong database bằng pg_cron (mỗi 15 phút). Bỏ qua êm nếu project không hỗ trợ.
DO $$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Không bật được pg_cron (%). Lịch đăng sẽ dựa vào Vercel Cron / nút trong admin.', SQLERRM;
  END;
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule('lsd-publish-scheduled-posts', '*/15 * * * *',
                          $cron$SELECT public.publish_scheduled_posts('cron')$cron$);
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 12. QUYỀN TRUY CẬP BẢNG (RLS ở trên mới là lớp bảo vệ thực sự)
-- ------------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- Sửa sequence bị lệch (schema cũ seed id thủ công => lỗi duplicate key khi admin thêm mới).
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'posts', 'stats', 'breaking_news', 'quote_requests', 'quote_options',
    'recruitment_positions', 'recruitment_applications', 'publish_log'
  ]
  LOOP
    EXECUTE format(
      'SELECT setval(pg_get_serial_sequence(%L, %L), COALESCE((SELECT MAX(id) FROM public.%I), 0) + 1, false)',
      'public.' || t, 'id', t
    );
  END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 13. REALTIME (đồng bộ tức thì giữa trang admin và website)
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;
  FOREACH t IN ARRAY ARRAY[
    'posts', 'hero_slides', 'case_studies', 'stats', 'breaking_news', 'quote_requests',
    'quote_options', 'recruitment_positions', 'recruitment_applications', 'publish_log'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 14. STORAGE — ảnh bài viết / banner / tuyển dụng
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('content-media', 'content-media', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('post-images',   'post-images',   true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public Access - Cho phép mọi người xem ảnh post-images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Upload - Cho phép admin tải ảnh lên post-images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Update - Cho phép admin cập nhật ảnh post-images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Delete - Cho phép admin xóa ảnh post-images" ON storage.objects;
DROP POLICY IF EXISTS "Public read for content-media and post-images" ON storage.objects;
DROP POLICY IF EXISTS "Admin upload for content-media and post-images" ON storage.objects;
DROP POLICY IF EXISTS "Admin update for content-media and post-images" ON storage.objects;
DROP POLICY IF EXISTS "Admin delete for content-media and post-images" ON storage.objects;
DROP POLICY IF EXISTS "media: công khai xem ảnh" ON storage.objects;
DROP POLICY IF EXISTS "media: admin tải ảnh lên" ON storage.objects;
DROP POLICY IF EXISTS "media: admin cập nhật ảnh" ON storage.objects;
DROP POLICY IF EXISTS "media: admin xóa ảnh" ON storage.objects;

CREATE POLICY "media: công khai xem ảnh" ON storage.objects
  FOR SELECT USING (bucket_id IN ('content-media', 'post-images'));
CREATE POLICY "media: admin tải ảnh lên" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('content-media', 'post-images') AND public.is_admin());
CREATE POLICY "media: admin cập nhật ảnh" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id IN ('content-media', 'post-images') AND public.is_admin())
  WITH CHECK (bucket_id IN ('content-media', 'post-images') AND public.is_admin());
CREATE POLICY "media: admin xóa ảnh" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id IN ('content-media', 'post-images') AND public.is_admin());

-- Làm mới schema cache của PostgREST để API nhận cột mới ngay lập tức.
NOTIFY pgrst, 'reload schema';
