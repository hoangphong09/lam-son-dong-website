/**
 * Lớp truy cập dữ liệu Supabase cho website + trang quản trị.
 *
 * Nguyên tắc:
 *  - ĐỌC: database là nguồn sự thật. Nếu DB không truy cập được, trả về bản cache gần nhất
 *    (localStorage) hoặc dữ liệu mặc định để website công khai không bị trống.
 *  - GHI: luôn ghi thẳng vào DB và trả lỗi thật nếu thất bại (không "giả thành công" bằng
 *    localStorage như trước — điều đó khiến admin tưởng đã lưu nhưng dữ liệu không lên DB).
 *  - Form công khai (báo giá, ứng tuyển) chỉ INSERT, không đọc lại bản ghi, vì khách không có
 *    quyền SELECT trên các bảng này (RLS).
 *
 * Schema tương ứng: supabase/schema.sql
 */
import { createClient, type PostgrestError } from '@supabase/supabase-js';
import type {
  HeroSlide,
  CaseStudy,
  QuoteRequest,
  StatMetric,
  QuoteOption,
  BreakingNewsItem,
  Post,
  PublishLogEntry,
  RecruitmentPosition,
  RecruitmentApplication,
} from '../types';
import { HERO_SLIDES as DEFAULT_HERO_SLIDES, NEWS_EVENTS, CASE_STUDIES as DEFAULT_CASE_STUDIES } from '../data/mockData';
import {
  INITIAL_BREAKING_NEWS,
  INITIAL_STATS,
  INITIAL_RECRUITMENT_POSITIONS,
  INITIAL_QUOTE_OPTIONS,
  generateSlug,
} from '../data/cmsDefaults';
import { sendQuoteNotification } from './emailService';
import { trackQuoteSubmitted } from './analytics';

export type { Post, RecruitmentPosition, RecruitmentApplication };
export {
  INITIAL_BREAKING_NEWS,
  INITIAL_STATS,
  INITIAL_RECRUITMENT_POSITIONS,
  INITIAL_QUOTE_OPTIONS,
  generateSlug,
};

// URL & publishable key là thông tin công khai (được nhúng vào bundle trình duyệt).
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://reuogjwrzfavdlidwujk.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_2ns4TXWJVEvx14Iv5bj52Q_OeVi5CEM';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

// ==============================================================================
// TIỆN ÍCH CHUNG
// ==============================================================================

const CACHE_KEYS = {
  posts: 'lsd_cache_posts_v9',
  hero: 'lsd_cache_hero_slides_v4',
  caseStudies: 'lsd_cache_case_studies_v2',
  quotes: 'lsd_cache_quote_requests_v2',
  stats: 'lsd_cache_stats_v6',
  quoteOptions: 'lsd_cache_quote_options_v2',
  breakingNews: 'lsd_cache_breaking_news_v3',
  recruitmentPositions: 'lsd_cache_recruitment_positions_v2',
} as const;

function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage đầy / bị chặn: bỏ qua, cache chỉ là phương án dự phòng
  }
}

/** Chuyển lỗi PostgREST sang thông báo tiếng Việt dễ hiểu cho admin. */
export function describeDbError(error: PostgrestError | Error | { message?: string } | null | undefined): string {
  if (!error) return 'Lỗi không xác định';
  const message = error.message || String(error);
  const code = (error as PostgrestError).code;
  if (isTableMissingError(error)) {
    return 'Bảng dữ liệu chưa được khởi tạo. Hãy chạy supabase/schema.sql trong Supabase SQL Editor (tab "Cấu hình SQL").';
  }
  if (code === '42501' || /row-level security/i.test(message)) {
    return 'Tài khoản hiện tại không có quyền quản trị (RLS). Hãy đăng nhập bằng tài khoản admin đã được cấp quyền trong bảng admin_users.';
  }
  if (code === '23505') {
    return 'Dữ liệu bị trùng (ví dụ: slug đã tồn tại). Vui lòng đổi slug / tiêu đề.';
  }
  if (code === 'PGRST204' || /column .* does not exist|Could not find the .* column/i.test(message)) {
    return `Cấu trúc bảng chưa cập nhật (${message}). Hãy chạy lại supabase/schema.sql.`;
  }
  if (/Failed to fetch|NetworkError/i.test(message)) {
    return 'Không kết nối được máy chủ dữ liệu. Kiểm tra mạng và thử lại.';
  }
  return message;
}

/**
 * Phát hiện lỗi "bảng chưa tồn tại" (PGRST205 / 42P01 / schema cache).
 */
export function isTableMissingError(error: any): boolean {
  if (!error) return false;
  const msg = String(error.message || error.details || error.hint || error).toLowerCase();
  const code = error.code;
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('schema cache') ||
    msg.includes('could not find the table') ||
    (msg.includes('relation') && msg.includes('does not exist'))
  );
}

/** Lỗi do database chưa chạy schema mới (thiếu cột) — dùng để thử lại bằng truy vấn kiểu cũ. */
function isMissingColumnError(error: any): boolean {
  return !!error && (error.code === '42703' || error.code === 'PGRST204' || /column .* does not exist/i.test(error.message || ''));
}

/** id số (bigserial) hay id chuỗi (hero_slides / case_studies) */
function idFilter(id: string | number): string | number {
  return typeof id === 'number' || /^\d+$/.test(String(id)) ? Number(id) : String(id);
}

/**
 * Kiểm tra kết nối & bảng dữ liệu. Dùng cho banner cảnh báo trong trang quản trị.
 */
export async function checkSupabaseHealth(): Promise<{ isConnected: boolean; hasTables: boolean; message?: string }> {
  try {
    const { error } = await supabase.from('posts').select('id, post_type').limit(1);
    if (!error) {
      return { isConnected: true, hasTables: true };
    }
    if (isTableMissingError(error) || error.code === 'PGRST204' || /column/i.test(error.message)) {
      return { isConnected: true, hasTables: false, message: 'Database chưa được khởi tạo / cập nhật schema mới nhất' };
    }
    return { isConnected: false, hasTables: false, message: error.message };
  } catch (err: any) {
    return { isConnected: false, hasTables: false, message: err.message };
  }
}

// ==============================================================================
// 1. BÀI VIẾT (posts)
// ==============================================================================

/** Bài viết mặc định (từ dữ liệu FE) dùng khi chưa kết nối được DB. */
export const INITIAL_POSTS: Post[] = NEWS_EVENTS.map((n, idx) => ({
  id: `mock-${idx + 1}`,
  title: n.title,
  slug: generateSlug(n.title),
  content: n.content || n.summary,
  excerpt: n.summary,
  cover_image: n.imageUrl,
  category: n.category,
  post_type: 'news',
  sections: n.sections || [],
  read_time: n.readTime || '5 phút đọc',
  is_featured: !!n.isFeatured,
  published: true,
  author: n.author || 'Ban Nghiệp Vụ Lâm Sơn Động',
  source: 'seed',
  created_at: new Date(Date.now() - idx * 86400000 * 3).toISOString(),
}));

const POST_COLUMNS = [
  'title', 'slug', 'content', 'excerpt', 'cover_image', 'category', 'post_type', 'sections',
  'read_time', 'tags', 'is_featured', 'published', 'scheduled_at', 'author', 'source', 'seo_title', 'seo_description',
] as const;

function toPostPayload(post: Partial<Post>): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const col of POST_COLUMNS) {
    if (post[col] !== undefined) payload[col] = post[col];
  }
  if (typeof payload.slug === 'string') payload.slug = (payload.slug as string).trim();
  return payload;
}

function normalizePost(row: any): Post {
  return {
    ...row,
    sections: Array.isArray(row.sections) ? row.sections : [],
    tags: Array.isArray(row.tags) ? row.tags : [],
    post_type: row.post_type || 'news',
  };
}

/**
 * Lấy danh sách bài viết (mới nhất trước). Khách chỉ nhận bài đã xuất bản (RLS),
 * admin nhận cả bản nháp.
 */
export async function getPosts(): Promise<{ data: Post[]; error: string | null; fromFallback?: boolean }> {
  try {
    let { data, error } = await supabase
      .from('posts')
      .select('*')
      .order('published_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });
    if (isMissingColumnError(error)) {
      // Database chưa chạy supabase/schema.sql mới
      ({ data, error } = await supabase.from('posts').select('*').order('created_at', { ascending: false }));
    }
    if (!error && data) {
      const posts = data.map(normalizePost);
      writeCache(CACHE_KEYS.posts, posts);
      return { data: posts, error: null, fromFallback: false };
    }
    console.warn('getPosts:', error?.message);
    return {
      data: readCache<Post[]>(CACHE_KEYS.posts) ?? INITIAL_POSTS,
      error: describeDbError(error),
      fromFallback: true,
    };
  } catch (err: any) {
    return {
      data: readCache<Post[]>(CACHE_KEYS.posts) ?? INITIAL_POSTS,
      error: describeDbError(err),
      fromFallback: true,
    };
  }
}

export async function createPost(post: Omit<Post, 'id' | 'created_at'>): Promise<{ data: Post | null; error: string | null }> {
  const payload = toPostPayload({
    ...post,
    slug: post.slug?.trim() || generateSlug(post.title),
    source: post.source || 'admin',
  });
  const { data, error } = await supabase.from('posts').insert([payload]).select().single();
  if (error) return { data: null, error: describeDbError(error) };
  return { data: normalizePost(data), error: null };
}

export async function updatePost(id: string | number, post: Partial<Post>): Promise<{ data: Post | null; error: string | null }> {
  const payload = toPostPayload(post);
  const { data, error } = await supabase.from('posts').update(payload).eq('id', idFilter(id)).select().single();
  if (error) return { data: null, error: describeDbError(error) };
  return { data: normalizePost(data), error: null };
}

export async function deletePost(id: string | number): Promise<{ success: boolean; error: string | null }> {
  const { error } = await supabase.from('posts').delete().eq('id', idFilter(id));
  if (error) return { success: false, error: describeDbError(error) };
  return { success: true, error: null };
}

// ------------------------------------------------------------------------------
// LỊCH ĐĂNG BÀI (bài hẹn giờ tự xuất bản — xem public.publish_scheduled_posts)
// ------------------------------------------------------------------------------

/** Xuất bản ngay mọi bài hẹn giờ đã đến hạn (admin). */
export async function publishDuePostsNow(): Promise<{ data: { id: number; slug: string; title: string }[]; error: string | null }> {
  const { data, error } = await supabase.rpc('publish_scheduled_posts', { p_trigger: 'manual' });
  if (error) return { data: [], error: describeDbError(error) };
  return { data: data || [], error: null };
}

/** Nhật ký các lần chạy lịch đăng gần đây (admin). */
export async function getPublishLog(limit = 20): Promise<{ data: PublishLogEntry[]; error: string | null }> {
  const { data, error } = await supabase
    .from('publish_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return { data: [], error: describeDbError(error) };
  return { data: (data || []) as PublishLogEntry[], error: null };
}

// ==============================================================================
// 2. HERO SLIDES
// ==============================================================================

function rowToHeroSlide(row: any): HeroSlide {
  return {
    id: String(row.id),
    tag: row.tag ?? '',
    title: row.title,
    description: row.description ?? '',
    // tên cột cũ (imageurl, ctatext...) vẫn được đọc nếu database chưa chạy schema mới
    imageUrl: row.image_url ?? row.imageurl ?? row.imageUrl,
    ctaText: row.cta_text ?? row.ctatext ?? row.ctaText ?? '',
    secondaryCtaText: row.secondary_cta_text ?? row.secondaryctatext ?? row.secondaryCtaText ?? undefined,
    category: row.category ?? '',
    duration: row.duration ?? 5000,
  };
}

function heroSlideToRow(slide: HeroSlide, index: number) {
  return {
    id: slide.id,
    tag: slide.tag ?? '',
    title: slide.title,
    description: slide.description ?? '',
    image_url: slide.imageUrl,
    cta_text: slide.ctaText ?? null,
    secondary_cta_text: slide.secondaryCtaText ?? null,
    category: slide.category ?? null,
    duration: slide.duration ?? 5000,
    display_order: index + 1,
  };
}

export async function getHeroSlides(): Promise<HeroSlide[]> {
  try {
    let { data, error } = await supabase
      .from('hero_slides')
      .select('*')
      .order('display_order', { ascending: true })
      .order('id', { ascending: true });
    if (isMissingColumnError(error)) {
      ({ data, error } = await supabase.from('hero_slides').select('*').order('id', { ascending: true }));
    }
    if (!error && data && data.length > 0) {
      const slides = data.map(rowToHeroSlide);
      writeCache(CACHE_KEYS.hero, slides);
      return slides;
    }
    if (error) console.warn('getHeroSlides:', error.message);
    if (!error) return DEFAULT_HERO_SLIDES; // bảng trống
  } catch (err) {
    console.warn('getHeroSlides:', err);
  }
  return readCache<HeroSlide[]>(CACHE_KEYS.hero) ?? DEFAULT_HERO_SLIDES;
}

/** Lưu toàn bộ danh sách slide (upsert theo id, thứ tự theo vị trí trong mảng). */
export async function saveHeroSlides(slides: HeroSlide[]): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase.from('hero_slides').upsert(slides.map(heroSlideToRow));
  if (error) return { success: false, error: describeDbError(error) };
  writeCache(CACHE_KEYS.hero, slides);
  return { success: true };
}

export async function deleteHeroSlide(id: string): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase.from('hero_slides').delete().eq('id', id);
  if (error) return { success: false, error: describeDbError(error) };
  return { success: true };
}

// ==============================================================================
// 3. DỰ ÁN TIÊU BIỂU (case_studies)
// ==============================================================================

function rowToCaseStudy(row: any): CaseStudy {
  return {
    id: String(row.id),
    title: row.title,
    client: row.client,
    sector: row.sector,
    imageUrl: row.image_url ?? row.imageurl ?? row.imageUrl,
    challenge: row.challenge,
    solution: row.solution,
    result: row.result,
    readTime: row.read_time ?? row.readtime ?? row.readTime ?? '5 phút đọc',
    summary: row.summary ?? undefined,
    period: row.period ?? undefined,
    guardCount: row.guard_count ?? row.guardcount ?? row.guardCount ?? undefined,
  };
}

function caseStudyToRow(cs: CaseStudy) {
  return {
    id: cs.id || `cs-${Date.now()}`,
    title: cs.title,
    client: cs.client,
    sector: cs.sector,
    image_url: cs.imageUrl,
    challenge: cs.challenge,
    solution: cs.solution,
    result: cs.result,
    read_time: cs.readTime ?? null,
    summary: cs.summary ?? null,
    period: cs.period ?? null,
    guard_count: cs.guardCount ?? null,
  };
}

export async function getCaseStudies(): Promise<CaseStudy[]> {
  try {
    let { data, error } = await supabase
      .from('case_studies')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (isMissingColumnError(error)) {
      ({ data, error } = await supabase.from('case_studies').select('*').order('created_at', { ascending: false }));
    }
    if (!error && data) {
      const list = data.length > 0 ? data.map(rowToCaseStudy) : DEFAULT_CASE_STUDIES;
      writeCache(CACHE_KEYS.caseStudies, list);
      return list;
    }
    console.warn('getCaseStudies:', error?.message);
  } catch (err) {
    console.warn('getCaseStudies:', err);
  }
  return readCache<CaseStudy[]>(CACHE_KEYS.caseStudies) ?? DEFAULT_CASE_STUDIES;
}

export async function saveCaseStudy(cs: CaseStudy): Promise<{ success: boolean; data?: CaseStudy; error?: string }> {
  const row = caseStudyToRow(cs);
  const { data, error } = await supabase.from('case_studies').upsert([row]).select().single();
  if (error) return { success: false, data: cs, error: describeDbError(error) };
  return { success: true, data: rowToCaseStudy(data) };
}

export async function deleteCaseStudy(id: string): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase.from('case_studies').delete().eq('id', id);
  if (error) return { success: false, error: describeDbError(error) };
  return { success: true };
}

// ==============================================================================
// 4. CHỈ SỐ NĂNG LỰC (stats)
// ==============================================================================

function normalizeStat(d: any): StatMetric {
  return {
    id: String(d.id),
    title: d.title,
    numeric_value: String(d.numeric_value),
    unit: d.unit || d.suffix || '',
    suffix: d.suffix || d.unit || '',
    description: d.description || '',
    display_order: Number(d.display_order) || 0,
    is_active: d.is_active !== false,
    created_at: d.created_at,
  };
}

export async function getStats(): Promise<StatMetric[]> {
  try {
    const { data, error } = await supabase.from('stats').select('*').order('display_order', { ascending: true });
    if (!error && data) {
      const list = data.map(normalizeStat);
      writeCache(CACHE_KEYS.stats, list);
      return list;
    }
    console.warn('getStats:', error?.message);
  } catch (err) {
    console.warn('getStats:', err);
  }
  return readCache<StatMetric[]>(CACHE_KEYS.stats) ?? INITIAL_STATS;
}

export async function saveStat(stat: Partial<StatMetric>): Promise<{ success: boolean; data?: StatMetric; error?: string }> {
  const payload = {
    title: stat.title,
    numeric_value: String(stat.numeric_value ?? '100'),
    unit: stat.unit || stat.suffix || '+',
    suffix: stat.suffix || stat.unit || '+',
    description: stat.description || '',
    display_order: stat.display_order !== undefined ? Number(stat.display_order) : 0,
    is_active: stat.is_active !== undefined ? stat.is_active : true,
  };
  const isEdit = stat.id !== undefined && stat.id !== null && /^\d+$/.test(String(stat.id));
  const query = isEdit
    ? supabase.from('stats').update(payload).eq('id', Number(stat.id)).select().single()
    : supabase.from('stats').insert([payload]).select().single();
  const { data, error } = await query;
  if (error) return { success: false, error: describeDbError(error) };
  return { success: true, data: normalizeStat(data) };
}

export async function deleteStat(id: string | number): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase.from('stats').delete().eq('id', idFilter(id));
  if (error) return { success: false, error: describeDbError(error) };
  return { success: true };
}

export async function toggleStatVisibility(id: string | number, is_active: boolean): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase.from('stats').update({ is_active }).eq('id', idFilter(id));
  if (error) return { success: false, error: describeDbError(error) };
  return { success: true };
}

export async function reorderStats(stats: StatMetric[]): Promise<{ success: boolean; error?: string }> {
  const results = await Promise.all(
    stats.map((s, idx) => supabase.from('stats').update({ display_order: idx + 1 }).eq('id', idFilter(s.id)))
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return { success: false, error: describeDbError(failed.error) };
  return { success: true };
}

// ==============================================================================
// 5. YÊU CẦU BÁO GIÁ (quote_requests)
// ==============================================================================

function normalizeQuote(item: any): QuoteRequest {
  const clientName = item.client_name || 'Khách hàng';
  const phone = item.phone || '';
  const email = item.email || '';
  const serviceNeeded = item.service_needed || 'Bảo vệ Mục tiêu Cố định';
  const companyName = item.company_name || '';
  let status = item.status || 'new';
  if (status === 'processing') status = 'contacted';
  if (status === 'completed') status = 'closed';

  return {
    ...item,
    id: String(item.id),
    client_name: clientName,
    contactName: clientName,
    phone,
    contactPhone: phone,
    email,
    contactEmail: email,
    service_needed: serviceNeeded,
    serviceType: serviceNeeded,
    company_name: companyName,
    companyName,
    jobTitle: item.job_title || undefined,
    region: item.region || undefined,
    targetType: item.target_type || undefined,
    guards24h: item.guards_24h ?? undefined,
    guards12h: item.guards_12h ?? undefined,
    totalEstimate: item.total_estimate != null ? Number(item.total_estimate) : undefined,
    estimatedPriceFormatted: item.estimated_price_formatted || undefined,
    options: Array.isArray(item.options) ? item.options : undefined,
    message: item.message || '',
    status,
    created_at: item.created_at,
  };
}

/** Danh sách yêu cầu báo giá — chỉ admin đọc được (RLS). */
export async function getQuoteRequests(): Promise<QuoteRequest[]> {
  try {
    const { data, error } = await supabase.from('quote_requests').select('*').order('created_at', { ascending: false });
    if (!error && data) {
      const list = data.map(normalizeQuote);
      writeCache(CACHE_KEYS.quotes, list);
      return list;
    }
    console.warn('getQuoteRequests:', error?.message);
  } catch (err) {
    console.warn('getQuoteRequests:', err);
  }
  return readCache<QuoteRequest[]>(CACHE_KEYS.quotes) ?? [];
}

/** Khách gửi yêu cầu báo giá / tư vấn (form công khai). */
export async function createQuoteRequest(req: Partial<QuoteRequest>): Promise<{ success: boolean; data?: QuoteRequest; error?: string }> {
  const clientName = req.client_name || req.contactName || 'Khách hàng';
  const phone = req.phone || req.contactPhone || '';
  const email = req.email || req.contactEmail || '';
  const serviceNeeded = req.service_needed || req.serviceType || 'Bảo vệ Mục tiêu Cố định';
  const companyName = req.company_name || req.companyName || '';
  const message = req.message || '';
  const source = req.source || 'consultation_form';

  const dbPayload = {
    client_name: clientName,
    phone,
    email: email || null,
    service_needed: serviceNeeded,
    message: message || null,
    status: 'new',
    company_name: companyName || null,
    source,
    job_title: req.jobTitle || null,
    region: req.region || null,
    target_type: req.targetType || null,
    guards_24h: req.guards24h ?? null,
    guards_12h: req.guards12h ?? null,
    total_estimate: req.totalEstimate ?? null,
    estimated_price_formatted: req.estimatedPriceFormatted || null,
    options: req.options || [],
    notes: req.notes || null,
  };

  const record: QuoteRequest = {
    ...req,
    id: `quote-${Date.now()}`,
    client_name: clientName,
    contactName: clientName,
    phone,
    contactPhone: phone,
    email,
    contactEmail: email,
    company_name: companyName,
    companyName,
    service_needed: serviceNeeded,
    serviceType: serviceNeeded,
    message,
    status: 'new',
    created_at: new Date().toISOString(),
  };

  // Không gọi .select(): khách không có quyền đọc bảng này.
  const { error } = await supabase.from('quote_requests').insert([dbPayload]);

  // Gửi email thông báo cho bộ phận kinh doanh dù DB có lỗi (không để mất khách hàng).
  try {
    await sendQuoteNotification({
      source,
      clientName,
      phone,
      email: email || undefined,
      companyName: companyName || undefined,
      jobTitle: req.jobTitle || undefined,
      region: req.region || undefined,
      serviceType: serviceNeeded,
      targetType: req.targetType || undefined,
      guards24h: req.guards24h,
      guards12h: req.guards12h,
      totalEstimate: req.totalEstimate,
      estimatedPriceFormatted: req.estimatedPriceFormatted,
      options: req.options || undefined,
      message: message || undefined,
    });
  } catch (mailErr) {
    console.warn('Lỗi gửi email báo giá:', mailErr);
  }

  if (error) {
    console.error('createQuoteRequest:', error.message);
    return { success: false, data: record, error: describeDbError(error) };
  }
  trackQuoteSubmitted({
    source,
    clientName,
    serviceType: serviceNeeded,
    totalEstimate: req.totalEstimate,
    region: req.region,
  });
  return { success: true, data: record };
}

export async function updateQuoteRequest(
  id: string,
  updates: Partial<Pick<QuoteRequest, 'status' | 'notes'>>
): Promise<{ success: boolean; error?: string }> {
  const payload: Record<string, unknown> = {};
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.notes !== undefined) payload.notes = updates.notes;
  const { error } = await supabase.from('quote_requests').update(payload).eq('id', idFilter(id));
  if (error) return { success: false, error: describeDbError(error) };
  return { success: true };
}

export async function updateQuoteRequestStatus(
  id: string,
  status: QuoteRequest['status'],
  notes?: string
): Promise<{ success: boolean; error?: string }> {
  return updateQuoteRequest(id, notes !== undefined ? { status, notes } : { status });
}

export async function deleteQuoteRequest(id: string): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase.from('quote_requests').delete().eq('id', idFilter(id));
  if (error) return { success: false, error: describeDbError(error) };
  return { success: true };
}

// ==============================================================================
// 6. TÙY CHỌN BÁO GIÁ (quote_options)
// ==============================================================================

function normalizeQuoteOption(d: any): QuoteOption {
  return {
    ...d,
    price_estimate: Number(d.price_estimate) || 0,
    display_order: Number(d.display_order) || 0,
    is_active: d.is_active !== false,
  };
}

function filterOptions(list: QuoteOption[], onlyActive: boolean, category?: string) {
  return list
    .filter((o) => !onlyActive || o.is_active !== false)
    .filter((o) => !category || category === 'all' || o.category === category)
    .sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0));
}

export async function getQuoteOptions(onlyActive: boolean = false, category?: string): Promise<QuoteOption[]> {
  try {
    let query = supabase.from('quote_options').select('*').order('display_order', { ascending: true });
    if (onlyActive) query = query.eq('is_active', true);
    if (category && category !== 'all') query = query.eq('category', category);
    const { data, error } = await query;
    if (!error && data) {
      const list = data.map(normalizeQuoteOption);
      if (!onlyActive && (!category || category === 'all')) writeCache(CACHE_KEYS.quoteOptions, list);
      return list;
    }
    console.warn('getQuoteOptions:', error?.message);
  } catch (err) {
    console.warn('getQuoteOptions:', err);
  }
  return filterOptions(readCache<QuoteOption[]>(CACHE_KEYS.quoteOptions) ?? INITIAL_QUOTE_OPTIONS, onlyActive, category);
}

export async function saveQuoteOption(option: Partial<QuoteOption>): Promise<{ success: boolean; data?: QuoteOption; error?: string }> {
  const payload = {
    category: option.category,
    label: option.label,
    value: option.value,
    price_estimate: Number(option.price_estimate || 0),
    description: option.description || '',
    is_active: option.is_active !== false,
    display_order: Number(option.display_order || 0),
  };
  const isEdit = option.id !== undefined && option.id !== null && /^\d+$/.test(String(option.id));
  const query = isEdit
    ? supabase.from('quote_options').update(payload).eq('id', Number(option.id)).select().single()
    : supabase.from('quote_options').insert([payload]).select().single();
  const { data, error } = await query;
  if (error) return { success: false, error: describeDbError(error) };
  return { success: true, data: normalizeQuoteOption(data) };
}

export async function deleteQuoteOption(id: string | number): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase.from('quote_options').delete().eq('id', idFilter(id));
  if (error) return { success: false, error: describeDbError(error) };
  return { success: true };
}

export async function toggleQuoteOptionVisibility(id: string | number, isActive: boolean): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase.from('quote_options').update({ is_active: isActive }).eq('id', idFilter(id));
  if (error) return { success: false, error: describeDbError(error) };
  return { success: true };
}

export async function reorderQuoteOptions(options: QuoteOption[]): Promise<{ success: boolean; error?: string }> {
  const results = await Promise.all(
    options.map((o, idx) => supabase.from('quote_options').update({ display_order: idx + 1 }).eq('id', idFilter(o.id)))
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return { success: false, error: describeDbError(failed.error) };
  return { success: true };
}

/**
 * Khôi phục danh mục báo giá mặc định: xóa toàn bộ rồi nạp lại bộ chuẩn.
 * Trả về danh sách sau khi khôi phục (hoặc danh sách hiện tại nếu lỗi).
 */
export async function resetQuoteOptionsToDefault(): Promise<QuoteOption[]> {
  const del = await supabase.from('quote_options').delete().gte('id', 0);
  if (!del.error) {
    const rows = INITIAL_QUOTE_OPTIONS.map(({ id: _id, created_at: _c, ...rest }) => rest);
    const ins = await supabase.from('quote_options').insert(rows);
    if (ins.error) console.error('resetQuoteOptionsToDefault:', ins.error.message);
  } else {
    console.error('resetQuoteOptionsToDefault:', del.error.message);
  }
  return getQuoteOptions();
}

// ==============================================================================
// 7. TIN NHANH (breaking_news)
// ==============================================================================

function normalizeBreakingNews(d: any): BreakingNewsItem {
  return {
    id: d.id,
    title: d.title,
    link: d.link || '',
    is_active: d.is_active !== false,
    display_order: Number(d.display_order) || 0,
    created_at: d.created_at,
  };
}

export async function getBreakingNews(): Promise<BreakingNewsItem[]> {
  try {
    const { data, error } = await supabase.from('breaking_news').select('*').order('display_order', { ascending: true });
    if (!error && data) {
      const list = data.map(normalizeBreakingNews);
      writeCache(CACHE_KEYS.breakingNews, list);
      return list;
    }
    console.warn('getBreakingNews:', error?.message);
  } catch (err) {
    console.warn('getBreakingNews:', err);
  }
  return readCache<BreakingNewsItem[]>(CACHE_KEYS.breakingNews) ?? INITIAL_BREAKING_NEWS;
}

export async function createBreakingNews(
  item: Omit<BreakingNewsItem, 'id' | 'created_at'>
): Promise<{ data: BreakingNewsItem | null; error: string | null }> {
  const { data, error } = await supabase
    .from('breaking_news')
    .insert([
      {
        title: item.title,
        link: item.link || '',
        is_active: item.is_active !== false,
        display_order: Number(item.display_order || 0),
      },
    ])
    .select()
    .single();
  if (error) return { data: null, error: describeDbError(error) };
  return { data: normalizeBreakingNews(data), error: null };
}

export async function updateBreakingNews(
  id: string | number,
  updates: Partial<BreakingNewsItem>
): Promise<{ data: BreakingNewsItem | null; error: string | null }> {
  const payload: Record<string, unknown> = {};
  if (updates.title !== undefined) payload.title = updates.title;
  if (updates.link !== undefined) payload.link = updates.link;
  if (updates.is_active !== undefined) payload.is_active = updates.is_active;
  if (updates.display_order !== undefined) payload.display_order = Number(updates.display_order);
  const { data, error } = await supabase.from('breaking_news').update(payload).eq('id', idFilter(id)).select().single();
  if (error) return { data: null, error: describeDbError(error) };
  return { data: normalizeBreakingNews(data), error: null };
}

export async function deleteBreakingNews(id: string | number): Promise<{ success: boolean; error: string | null }> {
  const { error } = await supabase.from('breaking_news').delete().eq('id', idFilter(id));
  if (error) return { success: false, error: describeDbError(error) };
  return { success: true, error: null };
}

export async function toggleBreakingNewsActive(
  id: string | number,
  is_active: boolean
): Promise<{ success: boolean; error: string | null }> {
  const res = await updateBreakingNews(id, { is_active });
  return { success: !!res.data, error: res.error };
}

/** Khôi phục danh sách tin nhanh mặc định (xóa toàn bộ rồi nạp lại). */
export async function resetBreakingNewsToDefault(): Promise<BreakingNewsItem[]> {
  const del = await supabase.from('breaking_news').delete().gte('id', 0);
  if (!del.error) {
    const rows = INITIAL_BREAKING_NEWS.map(({ title, link, is_active, display_order }) => ({
      title,
      link: link || '',
      is_active,
      display_order,
    }));
    const ins = await supabase.from('breaking_news').insert(rows);
    if (ins.error) console.error('resetBreakingNewsToDefault:', ins.error.message);
  } else {
    console.error('resetBreakingNewsToDefault:', del.error.message);
  }
  return getBreakingNews();
}

// ==============================================================================
// 8. VỊ TRÍ TUYỂN DỤNG (recruitment_positions)
// ==============================================================================

const POSITION_COLUMNS = [
  'title', 'slug', 'badge', 'salary_range', 'quantity', 'location', 'work_type', 'description',
  'requirements', 'benefits', 'deadline', 'is_active', 'display_order', 'image_url',
] as const;

function toPositionPayload(p: Partial<RecruitmentPosition>): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const col of POSITION_COLUMNS) {
    if (p[col] !== undefined) payload[col] = p[col];
  }
  return payload;
}

export async function getRecruitmentPositions(onlyActive: boolean = false): Promise<RecruitmentPosition[]> {
  try {
    let query = supabase
      .from('recruitment_positions')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (onlyActive) query = query.eq('is_active', true);
    const { data, error } = await query;
    if (!error && data) {
      if (!onlyActive) writeCache(CACHE_KEYS.recruitmentPositions, data);
      return data as RecruitmentPosition[];
    }
    console.warn('getRecruitmentPositions:', error?.message);
  } catch (err) {
    console.warn('getRecruitmentPositions:', err);
  }
  const list = readCache<RecruitmentPosition[]>(CACHE_KEYS.recruitmentPositions) ?? INITIAL_RECRUITMENT_POSITIONS;
  return onlyActive ? list.filter((p) => p.is_active !== false) : list;
}

export async function createRecruitmentPosition(
  position: Omit<RecruitmentPosition, 'id' | 'created_at'>
): Promise<{ data: RecruitmentPosition | null; error: string | null }> {
  const payload = toPositionPayload({ ...position, slug: position.slug?.trim() || generateSlug(position.title) });
  const { data, error } = await supabase.from('recruitment_positions').insert([payload]).select().single();
  if (error) return { data: null, error: describeDbError(error) };
  return { data: data as RecruitmentPosition, error: null };
}

export async function updateRecruitmentPosition(
  id: string | number,
  updates: Partial<RecruitmentPosition>
): Promise<{ data: RecruitmentPosition | null; error: string | null }> {
  const { data, error } = await supabase
    .from('recruitment_positions')
    .update(toPositionPayload(updates))
    .eq('id', idFilter(id))
    .select()
    .single();
  if (error) return { data: null, error: describeDbError(error) };
  return { data: data as RecruitmentPosition, error: null };
}

export async function deleteRecruitmentPosition(id: string | number): Promise<{ success: boolean; error: string | null }> {
  const { error } = await supabase.from('recruitment_positions').delete().eq('id', idFilter(id));
  if (error) return { success: false, error: describeDbError(error) };
  return { success: true, error: null };
}

export async function toggleRecruitmentPositionActive(
  id: string | number,
  is_active: boolean
): Promise<{ success: boolean; error: string | null }> {
  const res = await updateRecruitmentPosition(id, { is_active });
  return { success: !!res.data, error: res.error };
}

// ==============================================================================
// 9. HỒ SƠ ỨNG TUYỂN (recruitment_applications)
// ==============================================================================

export async function getRecruitmentApplications(): Promise<RecruitmentApplication[]> {
  const { data, error } = await supabase
    .from('recruitment_applications')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) {
    console.warn('getRecruitmentApplications:', error.message);
    return [];
  }
  return (data || []) as RecruitmentApplication[];
}

/** Ứng viên nộp hồ sơ (form công khai) — chỉ INSERT, không đọc lại. */
export async function createRecruitmentApplication(
  application: Omit<RecruitmentApplication, 'id' | 'created_at'>
): Promise<{ data: RecruitmentApplication | null; error: string | null }> {
  const payload = {
    full_name: application.full_name,
    phone: application.phone,
    birth_year: application.birth_year || null,
    position_applied: application.position_applied,
    experience: application.experience || null,
    notes: application.notes || null,
    resume_url: application.resume_url || null,
    status: 'new',
  };
  const { error } = await supabase.from('recruitment_applications').insert([payload]);
  if (error) return { data: null, error: describeDbError(error) };
  return { data: { ...application, status: 'new', created_at: new Date().toISOString() }, error: null };
}

export async function updateRecruitmentApplicationStatus(
  id: string | number,
  status: RecruitmentApplication['status']
): Promise<{ success: boolean; error: string | null }> {
  const { error } = await supabase.from('recruitment_applications').update({ status }).eq('id', idFilter(id));
  if (error) return { success: false, error: describeDbError(error) };
  return { success: true, error: null };
}

export async function deleteRecruitmentApplication(id: string | number): Promise<{ success: boolean; error: string | null }> {
  const { error } = await supabase.from('recruitment_applications').delete().eq('id', idFilter(id));
  if (error) return { success: false, error: describeDbError(error) };
  return { success: true, error: null };
}

// ==============================================================================
// 10. QUYỀN QUẢN TRỊ
// ==============================================================================

/**
 * Kiểm tra người dùng hiện tại có quyền admin hay không — hỏi thẳng database
 * (hàm public.is_admin(), cùng logic với RLS) nên không thể giả mạo ở trình duyệt.
 */
export async function checkIsAdminUser(): Promise<boolean> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return false;
    const { data, error } = await supabase.rpc('is_admin');
    if (error) {
      console.warn('checkIsAdminUser:', error.message);
      return false;
    }
    return data === true;
  } catch {
    return false;
  }
}

// ==============================================================================
// 11. REALTIME
// ==============================================================================

export interface RealtimeSyncHandlers {
  onPostsChange?: () => void;
  onHeroSlidesChange?: () => void;
  onCaseStudiesChange?: () => void;
  onStatsChange?: () => void;
  onBreakingNewsChange?: () => void;
  onQuoteRequestsChange?: () => void;
  onQuoteOptionsChange?: () => void;
  onRecruitmentPositionsChange?: () => void;
  onRecruitmentApplicationsChange?: () => void;
  onPublishLogChange?: () => void;
}

/** Đăng ký nhận thay đổi realtime của một bảng. Trả về hàm hủy đăng ký. */
export function subscribeToTable(tableName: string, onChange: (payload?: any) => void): () => void {
  const channelName = `realtime_${tableName}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const channel = supabase
    .channel(channelName)
    .on('postgres_changes', { event: '*', schema: 'public', table: tableName }, (payload) => onChange(payload))
    .subscribe((status) => {
      if (status === 'CHANNEL_ERROR') console.warn(`Realtime ${channelName}: ${status}`);
    });
  return () => {
    supabase.removeChannel(channel);
  };
}

export function subscribeToRealtimeCMS(handlers: RealtimeSyncHandlers): () => void {
  const map: [keyof RealtimeSyncHandlers, string][] = [
    ['onPostsChange', 'posts'],
    ['onHeroSlidesChange', 'hero_slides'],
    ['onCaseStudiesChange', 'case_studies'],
    ['onStatsChange', 'stats'],
    ['onBreakingNewsChange', 'breaking_news'],
    ['onQuoteRequestsChange', 'quote_requests'],
    ['onQuoteOptionsChange', 'quote_options'],
    ['onRecruitmentPositionsChange', 'recruitment_positions'],
    ['onRecruitmentApplicationsChange', 'recruitment_applications'],
    ['onPublishLogChange', 'publish_log'],
  ];
  const unsubscribers = map
    .filter(([key]) => handlers[key])
    .map(([key, table]) => subscribeToTable(table, handlers[key]!));
  return () => {
    unsubscribers.forEach((unsub) => {
      try {
        unsub();
      } catch (err) {
        console.warn('Realtime unsubscribe:', err);
      }
    });
  };
}
