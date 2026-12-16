/**
 * Sinh supabase/seed.sql từ dữ liệu đang hiển thị trên FE (src/data/*).
 * Chạy: npm run content:build
 *
 * Seed được viết để chạy lại an toàn:
 *  - posts: thêm bài chưa có (theo slug); bài đã có thì chỉ điền các trường còn trống
 *    (sections, read_time, post_type) — không ghi đè nội dung admin đã sửa.
 *  - stats / breaking_news: chỉ seed khi bảng đang trống.
 *  - các bảng còn lại: ON CONFLICT DO NOTHING.
 *  - content/articles/*.md: bài viết theo lịch đăng tự động (bài 1 đăng ngay, các bài sau cách nhau vài ngày).
 */
import { writeFileSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  NEWS_EVENTS,
  RESEARCH_ARTICLES,
  HERO_SLIDES,
  CASE_STUDIES,
} from '../src/data/mockData';
import {
  INITIAL_STATS,
  INITIAL_BREAKING_NEWS,
  INITIAL_QUOTE_OPTIONS,
  INITIAL_RECRUITMENT_POSITIONS,
  generateSlug,
} from '../src/data/cmsDefaults';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, '../supabase/seed.sql');
const ARTICLES_DIR = resolve(__dirname, '../content/articles');

/** Khoảng cách giữa 2 bài trong lịch đăng (ngày) và giờ đăng (giờ Việt Nam). */
const SCHEDULE_EVERY_DAYS = 3;
const SCHEDULE_HOUR_VN = 8;

interface Article {
  file: string;
  title: string;
  slug: string;
  category: string;
  type: 'news' | 'research';
  excerpt: string;
  read_time: string;
  tags: string[];
  cover: string;
  author: string;
  /** Số ngày tính từ lúc chạy seed; 0 = đăng ngay */
  day: number;
  content: string;
  sections: { heading: string; body: string }[];
}

/**
 * Đọc content/articles/*.md
 * Định dạng: front-matter (key: value) giữa hai dòng '---', sau đó phần mở bài,
 * mỗi mục bắt đầu bằng dòng '## Tiêu đề mục'.
 */
function loadArticles(): Article[] {
  const files = readdirSync(ARTICLES_DIR).filter((f) => f.endsWith('.md')).sort();
  return files.map((file, index) => {
    const raw = readFileSync(resolve(ARTICLES_DIR, file), 'utf8').replace(/\r\n/g, '\n');
    const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!m) throw new Error(`${file}: thiếu front-matter`);
    const meta: Record<string, string> = {};
    for (const line of m[1].split('\n')) {
      const i = line.indexOf(':');
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    const [intro, ...parts] = m[2].split(/^## /m);
    const sections = parts.map((part) => {
      const nl = part.indexOf('\n');
      return { heading: part.slice(0, nl).trim(), body: part.slice(nl + 1).trim() };
    });
    for (const key of ['title', 'category', 'excerpt']) {
      if (!meta[key]) throw new Error(`${file}: thiếu "${key}"`);
    }
    if (!intro.trim() || sections.length === 0) throw new Error(`${file}: cần phần mở bài và ít nhất 1 mục "## "`);
    return {
      file,
      title: meta.title,
      slug: meta.slug || generateSlug(meta.title),
      category: meta.category,
      type: meta.type === 'news' ? 'news' : 'research',
      excerpt: meta.excerpt,
      read_time: meta.read_time || '5 phút đọc',
      tags: (meta.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
      cover: meta.cover || '/images/training.jpg',
      author: meta.author || 'Ban Biên Tập Lâm Sơn Động',
      day: meta.day !== undefined ? Number(meta.day) : index * SCHEDULE_EVERY_DAYS,
      content: intro.trim(),
      sections,
    };
  });
}

type Val = string | number | boolean | null | undefined | string[] | object;

function q(v: Val): string {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (Array.isArray(v)) return `ARRAY[${v.map((x) => q(x)).join(', ')}]::text[]`;
  if (typeof v === 'object') return `${q(JSON.stringify(v))}::jsonb`;
  return `'${String(v).replace(/'/g, "''")}'`;
}

/** '18/09/2026' -> timestamptz literal theo giờ Việt Nam */
function viDate(d?: string): string {
  const m = d?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return 'NOW()';
  const [, dd, mm, yyyy] = m;
  return q(`${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')} 08:00:00+07`) + '::timestamptz';
}

function qj(v: unknown): string {
  return `${q(JSON.stringify(v ?? null))}::jsonb`;
}

function rows(values: string[][]): string {
  return values.map((r) => `  (${r.join(', ')})`).join(',\n');
}

const out: string[] = [];
out.push(`-- ==============================================================================
-- LÂM SƠN ĐỘNG - DỮ LIỆU KHỞI TẠO (SEED)
-- FILE ĐƯỢC SINH TỰ ĐỘNG bởi scripts/generate-seed.ts — đừng sửa tay.
-- Chạy SAU supabase/schema.sql. Chạy lại nhiều lần an toàn.
-- ==============================================================================
`);

// ---------- POSTS ----------
const postCols = [
  'title', 'slug', 'content', 'excerpt', 'cover_image', 'category', 'post_type', 'sections',
  'read_time', 'tags', 'is_featured', 'published', 'published_at', 'author', 'source', 'created_at',
];
const postRows: string[][] = [];
for (const n of NEWS_EVENTS) {
  postRows.push([
    q(n.title), q(generateSlug(n.title)), q(n.content || n.summary), q(n.summary), q(n.imageUrl),
    q(n.category), q('news'), qj(n.sections || []), q(n.readTime || '5 phút đọc'), q([]),
    q(!!n.isFeatured), 'true', viDate(n.date), q(n.author || 'Ban Biên Tập Lâm Sơn Động'), q('seed'), viDate(n.date),
  ]);
}
for (const a of RESEARCH_ARTICLES) {
  const readTime = /phút/.test(a.readTime) && !/đọc/.test(a.readTime) ? `${a.readTime} đọc` : a.readTime;
  postRows.push([
    q(a.title), q(generateSlug(a.title)), q(a.content || a.summary), q(a.summary), q(a.imageUrl),
    q(a.category), q('research'), qj(a.sections || []), q(readTime), q([]),
    'false', 'true', viDate(a.date), q(a.author), q('seed'), viDate(a.date),
  ]);
}
out.push(`-- 1. BÀI VIẾT: ${NEWS_EVENTS.length} tin tức & sự kiện + ${RESEARCH_ARTICLES.length} bài thư viện nghiên cứu
INSERT INTO public.posts (${postCols.join(', ')})
VALUES
${rows(postRows)}
ON CONFLICT (slug) DO UPDATE SET
  sections  = CASE WHEN public.posts.sections = '[]'::jsonb THEN EXCLUDED.sections ELSE public.posts.sections END,
  read_time = COALESCE(public.posts.read_time, EXCLUDED.read_time),
  post_type = CASE WHEN public.posts.source = 'admin' AND public.posts.post_type = 'news' THEN EXCLUDED.post_type ELSE public.posts.post_type END;
`);

// ---------- HERO SLIDES ----------
out.push(`-- 2. HERO SLIDES
INSERT INTO public.hero_slides (id, tag, title, description, image_url, cta_text, secondary_cta_text, category, duration, display_order)
VALUES
${rows(HERO_SLIDES.map((s, i) => [
  q(s.id), q(s.tag || ''), q(s.title), q(s.description), q(s.imageUrl), q(s.ctaText),
  q(s.secondaryCtaText), q(s.category), q(s.duration ?? 5000), q(i + 1),
]))}
ON CONFLICT (id) DO NOTHING;
`);

// ---------- CASE STUDIES ----------
out.push(`-- 3. DỰ ÁN TIÊU BIỂU
INSERT INTO public.case_studies (id, title, client, sector, image_url, challenge, solution, result, read_time, summary, period, guard_count, display_order)
VALUES
${rows(CASE_STUDIES.map((c, i) => [
  q(c.id), q(c.title), q(c.client), q(c.sector), q(c.imageUrl), q(c.challenge), q(c.solution),
  q(c.result), q(c.readTime), q(c.summary), q(c.period), q(c.guardCount), q(i + 1),
]))}
ON CONFLICT (id) DO NOTHING;
`);

// ---------- STATS ----------
out.push(`-- 4. CHỈ SỐ NĂNG LỰC (chỉ seed khi bảng trống)
INSERT INTO public.stats (title, numeric_value, unit, suffix, description, display_order, is_active)
SELECT * FROM (VALUES
${rows(INITIAL_STATS.map((s) => [
  q(s.title), q(String(s.numeric_value)), q(s.unit || ''), q(s.suffix || ''), q(s.description),
  q(s.display_order), q(s.is_active !== false),
]))}
) AS v(title, numeric_value, unit, suffix, description, display_order, is_active)
WHERE NOT EXISTS (SELECT 1 FROM public.stats);
`);

// ---------- BREAKING NEWS ----------
out.push(`-- 5. TIN NHANH (chỉ seed khi bảng trống)
INSERT INTO public.breaking_news (title, link, is_active, display_order)
SELECT * FROM (VALUES
${rows(INITIAL_BREAKING_NEWS.map((b) => [q(b.title), q(b.link || ''), q(b.is_active), q(b.display_order)]))}
) AS v(title, link, is_active, display_order)
WHERE NOT EXISTS (SELECT 1 FROM public.breaking_news);
`);

// ---------- QUOTE OPTIONS ----------
out.push(`-- 6. TÙY CHỌN BÁO GIÁ
INSERT INTO public.quote_options (category, label, value, price_estimate, description, is_active, display_order)
VALUES
${rows(INITIAL_QUOTE_OPTIONS.map((o) => [
  q(o.category), q(o.label), q(o.value), q(o.price_estimate), q(o.description), q(o.is_active !== false), q(o.display_order),
]))}
ON CONFLICT (category, value) DO NOTHING;
`);

// ---------- RECRUITMENT ----------
out.push(`-- 7. VỊ TRÍ TUYỂN DỤNG
INSERT INTO public.recruitment_positions (title, slug, badge, salary_range, quantity, location, work_type, description, requirements, benefits, deadline, is_active, display_order)
VALUES
${rows(INITIAL_RECRUITMENT_POSITIONS.map((p) => [
  q(p.title), q(p.slug), q(p.badge), q(p.salary_range), q(p.quantity), q(p.location), q(p.work_type),
  q(p.description), q(p.requirements), q(p.benefits), q(p.deadline), q(p.is_active !== false), q(p.display_order ?? 0),
]))}
ON CONFLICT (slug) DO NOTHING;
`);

// ---------- BÀI VIẾT THEO LỊCH ĐĂNG ----------
const articles = loadArticles();
const articleRows = articles.map((a) => {
  // day 0: đăng ngay. day N: hẹn N ngày sau lúc 08:00 giờ Việt Nam (tính từ thời điểm chạy seed)
  const when =
    a.day <= 0
      ? 'NOW()'
      : `((date_trunc('day', NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh') + INTERVAL '${a.day} days' + INTERVAL '${SCHEDULE_HOUR_VN} hours') AT TIME ZONE 'Asia/Ho_Chi_Minh')`;
  return [
    q(a.title), q(a.slug), q(a.content), q(a.excerpt), q(a.cover), q(a.category), q(a.type), qj(a.sections),
    q(a.read_time), q(a.tags), 'false', a.day <= 0 ? 'true' : 'false', a.day <= 0 ? 'NOW()' : 'NULL',
    a.day <= 0 ? 'NULL' : when, q(a.author), q('bot'), q(a.title), q(a.excerpt.slice(0, 160)),
  ];
});
out.push(`-- 8. BÀI VIẾT TRONG LỊCH ĐĂNG TỰ ĐỘNG (content/articles/*.md — ${articles.length} bài)
-- Bài đầu tiên đăng ngay, các bài sau tự xuất bản mỗi ${SCHEDULE_EVERY_DAYS} ngày lúc ${SCHEDULE_HOUR_VN}:00 (giờ VN).
-- Bài đã có (trùng slug) được giữ nguyên, không bị đặt lại lịch.
INSERT INTO public.posts (title, slug, content, excerpt, cover_image, category, post_type, sections, read_time, tags, is_featured, published, published_at, scheduled_at, author, source, seo_title, seo_description)
VALUES
${rows(articleRows)}
ON CONFLICT (slug) DO NOTHING;

DO $$ BEGIN PERFORM setval(pg_get_serial_sequence('public.posts', 'id'), COALESCE((SELECT MAX(id) FROM public.posts), 0) + 1, false); END $$;
`);

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, out.join('\n'));
console.log(`Đã sinh ${OUT}: ${postRows.length} bài gốc của website + ${articles.length} bài trong lịch đăng.`);
