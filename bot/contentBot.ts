/**
 * BOT TỰ ĐỘNG VIẾT & ĐĂNG BÀI cho website Lâm Sơn Động.
 *
 * Luồng mỗi lần chạy:
 *   1. Đọc cấu hình bot_settings (bật/tắt, tự xuất bản, số bài mỗi lần chạy...).
 *   2. Lấy chủ đề ưu tiên cao nhất trong hàng đợi bot_topics (status = pending).
 *      Hết chủ đề -> nhờ AI đề xuất chủ đề mới không trùng các bài đã có.
 *   3. AI viết bài theo đúng cấu trúc bài trên website (mở bài + các mục có tiêu đề).
 *   4. Kiểm tra chất lượng, tạo slug không trùng, chọn ảnh bìa, lưu vào bảng posts
 *      (source = 'bot'), cập nhật chủ đề và ghi nhật ký vào bot_runs.
 *
 * Bot dùng Supabase service-role key (chỉ chạy phía server), nên không bị RLS chặn.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { generateSlug } from '../src/data/cmsDefaults';
import type { BotSettings, BotTopic, PostSection, PostType } from '../src/types';
import type { JsonGenerator } from './llm';

export type BotTrigger = 'cron' | 'manual' | 'cli';

export interface RunBotOptions {
  db: SupabaseClient;
  generate: JsonGenerator;
  model: string;
  trigger: BotTrigger;
  /** Chỉ sinh bài và trả về, không ghi gì vào database */
  dryRun?: boolean;
  /** Viết ngay một chủ đề cụ thể (bỏ qua thứ tự hàng đợi) */
  topicId?: number;
  /** Chạy kể cả khi bot đang tắt trong cấu hình */
  force?: boolean;
  /** Ghi đè số bài cần viết trong lần chạy này */
  count?: number;
  log?: (msg: string) => void;
}

export interface GeneratedArticle {
  title: string;
  excerpt: string;
  content: string;
  sections: PostSection[];
  category: string;
  read_time: string;
  tags: string[];
  seo_description: string;
}

export interface BotRunResult {
  status: 'success' | 'failed' | 'skipped';
  message: string;
  runId?: number;
  topic?: string;
  postId?: number;
  slug?: string;
  published?: boolean;
  article?: GeneratedArticle;
}

const DEFAULT_SETTINGS: BotSettings = {
  id: 1,
  enabled: true,
  auto_publish: true,
  posts_per_run: 1,
  default_author: 'Ban Biên Tập Lâm Sơn Động',
  default_post_type: 'research',
  tone: 'Chuyên nghiệp, đáng tin cậy, dễ hiểu với chủ doanh nghiệp và ban quản lý tòa nhà',
};

// ------------------------------------------------------------------------------
// PROMPT
// ------------------------------------------------------------------------------

const ARTICLE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Tiêu đề hấp dẫn, rõ ràng, 50-110 ký tự' },
    excerpt: { type: 'string', description: 'Tóm tắt 1-2 câu, tối đa 200 ký tự' },
    content: { type: 'string', description: 'Phần mở bài 2 đoạn văn, các đoạn cách nhau bằng \\n\\n' },
    sections: {
      type: 'array',
      minItems: 3,
      maxItems: 5,
      items: {
        type: 'object',
        properties: {
          heading: { type: 'string', description: 'Tiêu đề mục, bắt đầu bằng số thứ tự, ví dụ "1. ..."' },
          body: { type: 'string', description: '2-4 đoạn văn, có thể dùng gạch đầu dòng "- ", các đoạn cách nhau bằng \\n\\n' },
        },
        required: ['heading', 'body'],
      },
    },
    category: { type: 'string' },
    read_time: { type: 'string', description: 'Ví dụ: "6 phút đọc"' },
    tags: { type: 'array', items: { type: 'string' }, minItems: 3, maxItems: 6 },
    seo_description: { type: 'string', description: 'Mô tả SEO tối đa 155 ký tự' },
  },
  required: ['title', 'excerpt', 'content', 'sections', 'category', 'read_time', 'tags', 'seo_description'],
};

const TOPIC_SCHEMA = {
  type: 'object',
  properties: {
    topic: { type: 'string' },
    category: { type: 'string' },
    keywords: { type: 'array', items: { type: 'string' } },
  },
  required: ['topic', 'category', 'keywords'],
};

function systemPrompt(settings: BotSettings): string {
  return `Bạn là biên tập viên nội dung của Công ty Bảo vệ Lâm Sơn Động — doanh nghiệp cung cấp dịch vụ bảo vệ chuyên nghiệp
(bảo vệ nhà máy/KCN, tòa nhà văn phòng, sự kiện, vệ sĩ, tuần tra cơ động, PCCC) tại Việt Nam.
Bạn viết bài tiếng Việt chuẩn mực cho mục Tin tức và Thư viện Cẩm nang trên website của công ty.

Giọng văn: ${settings.tone || DEFAULT_SETTINGS.tone}.

QUY TẮC BẮT BUỘC (vi phạm là bài bị loại):
- KHÔNG bịa đặt sự kiện, số liệu thống kê, tên khách hàng, đối tác, giải thưởng, con số nhân sự hay thành tích của công ty.
  Chỉ dùng dữ kiện về công ty khi chúng có trong phần "GHI CHÚ DỮ KIỆN" do ban biên tập cung cấp.
- KHÔNG trích số hiệu văn bản pháp luật, điều khoản, mức phạt cụ thể trừ khi có trong ghi chú; chỉ nói chung
  ("theo quy định hiện hành về PCCC...") và khuyến nghị tham khảo văn bản mới nhất / cơ quan chức năng.
- Không đưa số điện thoại, email, địa chỉ. Không quảng cáo quá đà; có thể kết bài bằng lời mời liên hệ Lâm Sơn Động để được tư vấn.
- Nội dung thực tế, có tính hướng dẫn, áp dụng được ngay; không lặp ý, không sáo rỗng.
- Trả về đúng JSON theo schema.`;
}

function articlePrompt(topic: BotTopic, recentTitles: string[]): string {
  const kind =
    topic.post_type === 'news'
      ? 'Bài TIN TỨC / SỰ KIỆN (chỉ viết dựa trên ghi chú dữ kiện, không thêm chi tiết không có trong ghi chú)'
      : 'Bài THƯ VIỆN / CẨM NANG kiến thức chuyên môn';
  return `CHỦ ĐỀ: ${topic.topic}
LOẠI BÀI: ${kind}
CHUYÊN MỤC GỢI Ý: ${topic.category || '(tự chọn phù hợp)'}
TỪ KHÓA SEO: ${topic.keywords?.length ? topic.keywords.join(', ') : '(tự chọn)'}
GHI CHÚ DỮ KIỆN: ${topic.notes?.trim() || '(không có — tuyệt đối không bịa dữ kiện về công ty)'}

Yêu cầu độ dài: phần mở bài 2 đoạn; 3-5 mục, mỗi mục 120-250 từ. Tổng khoảng 800-1200 từ.
Tránh trùng lặp với các bài đã đăng gần đây:
${recentTitles.map((t) => `- ${t}`).join('\n') || '- (chưa có)'}`;
}

function topicPrompt(postType: PostType, recentTitles: string[]): string {
  return `Đề xuất MỘT chủ đề mới cho bài ${postType === 'news' ? 'tin tức' : 'thư viện / cẩm nang kiến thức'} trên website công ty bảo vệ.
Chủ đề phải hữu ích cho khách hàng doanh nghiệp (nhà máy, tòa nhà, bán lẻ, sự kiện) hoặc người lao động ngành bảo vệ,
mang tính kiến thức "evergreen", KHÔNG phải sự kiện của công ty, và KHÔNG trùng ý với các bài sau:
${recentTitles.map((t) => `- ${t}`).join('\n') || '- (chưa có)'}

Chọn category trong: Cẩm nang An ninh, Cẩm nang PCCC, Cảnh báo An ninh, Nghiên cứu & Báo cáo, An ninh công nghệ 4.0, Huấn luyện & Đào tạo.`;
}

// ------------------------------------------------------------------------------
// TIỆN ÍCH
// ------------------------------------------------------------------------------

const COVER_IMAGES: { match: RegExp; images: string[] }[] = [
  { match: /pccc|cháy|thoát hiểm|cứu nạn/i, images: ['/images/training.jpg', '/images/hero-3.jpg'] },
  { match: /tòa nhà|văn phòng|chung cư|cao ốc|bán lẻ|siêu thị|cửa hàng/i, images: ['/images/service-office.jpg'] },
  { match: /nhà máy|kcn|khu công nghiệp|kho|logistics|công trình/i, images: ['/images/service-factory.jpg'] },
  { match: /vip|vệ sĩ|sự kiện|hội nghị|yếu nhân/i, images: ['/images/service-vip.jpg', '/images/hero-2.jpg'] },
  { match: /đào tạo|huấn luyện|tác phong|kỹ năng/i, images: ['/images/training.jpg'] },
  { match: /cộng đồng|thiện nguyện/i, images: ['/images/charity.jpg'] },
];
const DEFAULT_COVERS = ['/images/hero-1.jpg', '/images/hero-2.jpg', '/images/hero-3.jpg', '/images/training.jpg'];

export function pickCoverImage(text: string, seed: number = Date.now()): string {
  const hit = COVER_IMAGES.find((c) => c.match.test(text));
  const pool = hit ? hit.images : DEFAULT_COVERS;
  return pool[Math.abs(seed) % pool.length];
}

function clean(s: unknown, max?: number): string {
  const v = String(s ?? '').replace(/\r\n/g, '\n').trim();
  return max && v.length > max ? `${v.slice(0, max - 1).trimEnd()}…` : v;
}

/** Kiểm tra & chuẩn hóa bài do AI sinh ra. Ném lỗi nếu chất lượng không đạt. */
export function validateArticle(raw: any): GeneratedArticle {
  if (!raw || typeof raw !== 'object') throw new Error('Kết quả AI không phải object JSON');
  const sections: PostSection[] = (Array.isArray(raw.sections) ? raw.sections : [])
    .map((s: any) => ({ heading: clean(s?.heading, 160), body: clean(s?.body) }))
    .filter((s: PostSection) => s.heading && s.body);

  const article: GeneratedArticle = {
    title: clean(raw.title, 160),
    excerpt: clean(raw.excerpt, 240),
    content: clean(raw.content),
    sections,
    category: clean(raw.category, 60) || 'Cẩm nang An ninh',
    read_time: clean(raw.read_time, 30) || '5 phút đọc',
    tags: (Array.isArray(raw.tags) ? raw.tags : []).map((t: unknown) => clean(t, 40)).filter(Boolean).slice(0, 6),
    seo_description: clean(raw.seo_description, 160),
  };

  const problems: string[] = [];
  if (article.title.length < 15) problems.push('tiêu đề quá ngắn');
  if (article.content.length < 150) problems.push('phần mở bài quá ngắn');
  if (sections.length < 2) problems.push('ít hơn 2 mục nội dung');
  const totalLength = article.content.length + sections.reduce((n, s) => n + s.body.length, 0);
  if (totalLength < 1200) problems.push(`bài quá ngắn (${totalLength} ký tự)`);
  if (/\b0\d{2,3}[.\s]?\d{3}[.\s]?\d{3,4}\b|@[a-z0-9-]+\.[a-z]{2,}/i.test(JSON.stringify(article))) {
    problems.push('chứa số điện thoại / email');
  }
  if (problems.length) throw new Error(`Bài không đạt chất lượng: ${problems.join(', ')}`);
  if (!article.excerpt) article.excerpt = clean(article.content, 200);
  if (!/phút/.test(article.read_time)) article.read_time = '5 phút đọc';
  return article;
}

async function uniqueSlug(db: SupabaseClient, title: string): Promise<string> {
  const base = generateSlug(title).slice(0, 90).replace(/-+$/, '') || `bai-viet-${Date.now()}`;
  const { data, error } = await db.from('posts').select('slug').like('slug', `${base}%`);
  if (error) throw new Error(`Không kiểm tra được slug: ${error.message}`);
  const taken = new Set((data || []).map((r: { slug: string }) => r.slug));
  if (!taken.has(base)) return base;
  for (let i = 2; i < 100; i++) {
    if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  }
  return `${base}-${Date.now()}`;
}

async function loadSettings(db: SupabaseClient): Promise<BotSettings> {
  const { data, error } = await db.from('bot_settings').select('*').eq('id', 1).maybeSingle();
  if (error) throw new Error(`Không đọc được bot_settings (đã chạy supabase/schema.sql chưa?): ${error.message}`);
  return { ...DEFAULT_SETTINGS, ...(data || {}) };
}

async function recentTitles(db: SupabaseClient): Promise<string[]> {
  const { data } = await db.from('posts').select('title').order('created_at', { ascending: false }).limit(40);
  return (data || []).map((r: { title: string }) => r.title);
}

/** Lấy & "giữ chỗ" một chủ đề (pending -> processing) để 2 lần chạy song song không viết trùng. */
async function claimTopic(db: SupabaseClient, topicId?: number): Promise<BotTopic | null> {
  let candidate: BotTopic | null = null;
  if (topicId) {
    const { data, error } = await db.from('bot_topics').select('*').eq('id', topicId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error(`Không tìm thấy chủ đề #${topicId}`);
    if (data.status === 'processing') throw new Error(`Chủ đề #${topicId} đang được xử lý`);
    candidate = data as BotTopic;
  } else {
    const { data, error } = await db
      .from('bot_topics')
      .select('*')
      .eq('status', 'pending')
      .order('priority', { ascending: false })
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    candidate = (data as BotTopic) || null;
  }
  if (!candidate) return null;

  const { data: claimed, error } = await db
    .from('bot_topics')
    .update({ status: 'processing', last_error: null })
    .eq('id', candidate.id)
    .eq('status', candidate.status)
    .select()
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (claimed as BotTopic) || null;
}

// ------------------------------------------------------------------------------
// CHẠY BOT
// ------------------------------------------------------------------------------

export async function runContentBot(opts: RunBotOptions): Promise<BotRunResult[]> {
  const { db, generate, model, trigger, dryRun = false } = opts;
  const log = opts.log || (() => {});
  const settings = await loadSettings(db);

  if (!settings.enabled && !opts.force && !opts.topicId) {
    const message = 'Bot đang tắt trong cấu hình (bot_settings.enabled = false)';
    log(message);
    if (!dryRun) {
      await db.from('bot_runs').insert({ status: 'skipped', trigger, model, message, finished_at: new Date().toISOString() });
    }
    return [{ status: 'skipped', message }];
  }

  if (!dryRun) await recoverStuckJobs(db);

  const count = opts.topicId ? 1 : Math.min(Math.max(opts.count ?? settings.posts_per_run, 1), 5);
  const results: BotRunResult[] = [];
  for (let i = 0; i < count; i++) {
    results.push(await runOnce({ ...opts, dryRun, log }, settings, model));
  }
  return results;
}

async function runOnce(
  opts: RunBotOptions & { log: (m: string) => void; dryRun: boolean },
  settings: BotSettings,
  model: string
): Promise<BotRunResult> {
  const { db, generate, trigger, dryRun, log } = opts;
  const titles = await recentTitles(db);
  let topic: BotTopic | null = null;
  let runId: number | undefined;

  try {
    // 1. Chủ đề
    topic = dryRun && !opts.topicId ? await peekTopic(db) : await claimTopic(db, opts.topicId);
    if (!topic) {
      log('Hàng đợi chủ đề trống -> nhờ AI đề xuất chủ đề mới');
      const idea = await generate<{ topic: string; category: string; keywords: string[] }>({
        system: systemPrompt(settings),
        prompt: topicPrompt(settings.default_post_type, titles),
        schema: TOPIC_SCHEMA,
      });
      const newTopic = {
        topic: clean(idea.topic, 300),
        post_type: settings.default_post_type,
        category: clean(idea.category, 60) || null,
        keywords: (idea.keywords || []).map((k) => clean(k, 40)).slice(0, 6),
        notes: null,
        status: 'processing',
        priority: 0,
      };
      if (!newTopic.topic) throw new Error('AI không đề xuất được chủ đề');
      if (dryRun) {
        topic = { id: 0, ...newTopic, status: 'processing' } as BotTopic;
      } else {
        const { data, error } = await db.from('bot_topics').insert(newTopic).select().single();
        if (error) throw new Error(error.message);
        topic = data as BotTopic;
      }
    }
    log(`Chủ đề: ${topic.topic}`);

    if (!dryRun) {
      const { data: run } = await db
        .from('bot_runs')
        .insert({ status: 'running', trigger, topic_id: topic.id || null, model })
        .select('id')
        .single();
      runId = run?.id;
    }

    // 2. Viết bài
    const raw = await generate<GeneratedArticle>({
      system: systemPrompt(settings),
      prompt: articlePrompt(topic, titles),
      schema: ARTICLE_SCHEMA,
    });
    const article = validateArticle(raw);
    const slug = dryRun ? generateSlug(article.title) : await uniqueSlug(db, article.title);
    const post = {
      title: article.title,
      slug,
      excerpt: article.excerpt,
      content: article.content,
      sections: article.sections,
      category: topic.category || article.category,
      post_type: topic.post_type,
      read_time: article.read_time,
      tags: article.tags,
      seo_title: article.title,
      seo_description: article.seo_description,
      cover_image: pickCoverImage(`${topic.topic} ${topic.category || ''} ${article.category}`, topic.id || Date.now()),
      author: settings.default_author,
      published: settings.auto_publish,
      source: 'bot' as const,
    };

    if (dryRun) {
      log(`[dry-run] Đã sinh bài "${article.title}" (không lưu)`);
      return { status: 'success', message: 'dry-run', topic: topic.topic, slug, article, published: post.published };
    }

    // 3. Lưu bài
    const { data: saved, error: saveErr } = await db.from('posts').insert(post).select('id, slug, published').single();
    if (saveErr) throw new Error(`Lưu bài thất bại: ${saveErr.message}`);

    await db.from('bot_topics').update({ status: 'done', post_id: saved.id, last_error: null }).eq('id', topic.id);
    const message = `${saved.published ? 'Đã đăng' : 'Đã lưu nháp'}: ${article.title}`;
    if (runId) {
      await db
        .from('bot_runs')
        .update({ status: 'success', post_id: saved.id, message, finished_at: new Date().toISOString() })
        .eq('id', runId);
    }
    log(message);
    return {
      status: 'success',
      message,
      runId,
      topic: topic.topic,
      postId: saved.id,
      slug: saved.slug,
      published: saved.published,
      article,
    };
  } catch (err: any) {
    const message = err?.message || String(err);
    log(`Lỗi: ${message}`);
    if (!dryRun) {
      if (topic?.id) {
        await db.from('bot_topics').update({ status: 'failed', last_error: message.slice(0, 1000) }).eq('id', topic.id);
      }
      if (runId) {
        await db
          .from('bot_runs')
          .update({ status: 'failed', message: message.slice(0, 1000), finished_at: new Date().toISOString() })
          .eq('id', runId);
      } else {
        await db.from('bot_runs').insert({
          status: 'failed',
          trigger,
          topic_id: topic?.id || null,
          model,
          message: message.slice(0, 1000),
          finished_at: new Date().toISOString(),
        });
      }
    }
    return { status: 'failed', message, runId, topic: topic?.topic };
  }
}

/** Dùng cho dry-run: xem chủ đề kế tiếp mà không đổi trạng thái. */
async function peekTopic(db: SupabaseClient): Promise<BotTopic | null> {
  const { data } = await db
    .from('bot_topics')
    .select('*')
    .eq('status', 'pending')
    .order('priority', { ascending: false })
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  return (data as BotTopic) || null;
}

/** Lần chạy trước bị ngắt giữa chừng (timeout): trả chủ đề về hàng đợi, đánh dấu run thất bại. */
async function recoverStuckJobs(db: SupabaseClient) {
  const cutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  await db
    .from('bot_topics')
    .update({ status: 'pending', last_error: 'Lần chạy trước bị gián đoạn, đã đưa lại vào hàng đợi' })
    .eq('status', 'processing')
    .lt('updated_at', cutoff);
  await db
    .from('bot_runs')
    .update({ status: 'failed', message: 'Bị gián đoạn (timeout)', finished_at: new Date().toISOString() })
    .eq('status', 'running')
    .lt('started_at', cutoff);
}
