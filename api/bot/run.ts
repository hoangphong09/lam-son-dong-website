/**
 * Vercel Function: /api/bot/run
 *
 *  GET  — Vercel Cron gọi theo lịch trong vercel.json. Xác thực bằng header
 *         "Authorization: Bearer <CRON_SECRET>" (Vercel tự gửi khi có biến CRON_SECRET).
 *  POST — Nút "Chạy bot ngay" trong trang quản trị. Xác thực bằng access token Supabase
 *         của người dùng, và người đó phải là admin (public.is_admin()).
 *         Body JSON (tùy chọn): { "topicId": number, "dryRun": boolean }
 */
import { createClient } from '@supabase/supabase-js';
import { createGenerator, createServiceClient, env, getPublishableKey, getSupabaseUrl } from '../../bot/config';
import { runContentBot, type BotTrigger } from '../../bot/contentBot';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function bearer(request: Request): string | null {
  const h = request.headers.get('authorization') || '';
  return h.toLowerCase().startsWith('bearer ') ? h.slice(7).trim() : null;
}

/** So sánh chuỗi không lộ thông tin qua thời gian phản hồi */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function isAdminToken(token: string): Promise<boolean> {
  const client = createClient(getSupabaseUrl(), getPublishableKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await client.rpc('is_admin');
  return !error && data === true;
}

async function execute(trigger: BotTrigger, body: { topicId?: number; dryRun?: boolean } = {}) {
  try {
    const db = createServiceClient();
    const { generate, model } = createGenerator();
    const results = await runContentBot({
      db,
      generate,
      model,
      trigger,
      topicId: body.topicId ? Number(body.topicId) : undefined,
      dryRun: !!body.dryRun,
      log: (m) => console.log(`[bot:${trigger}] ${m}`),
    });
    const ok = results.every((r) => r.status !== 'failed');
    return json(
      {
        ok,
        results: results.map(({ article, ...rest }) => (body.dryRun ? { ...rest, article } : rest)),
      },
      ok ? 200 : 500
    );
  } catch (err: any) {
    console.error('[bot] fatal:', err);
    return json({ ok: false, error: err?.message || String(err) }, 500);
  }
}

export async function GET(request: Request) {
  const secret = env('CRON_SECRET');
  const token = bearer(request);
  if (!secret || !token || !safeEqual(token, secret)) {
    return json({ ok: false, error: 'Unauthorized' }, 401);
  }
  return execute('cron');
}

export async function POST(request: Request) {
  const token = bearer(request);
  if (!token) return json({ ok: false, error: 'Chưa đăng nhập' }, 401);
  if (!(await isAdminToken(token))) return json({ ok: false, error: 'Tài khoản không có quyền quản trị' }, 403);
  let body: { topicId?: number; dryRun?: boolean } = {};
  try {
    body = await request.json();
  } catch {
    // body rỗng
  }
  return execute('manual', body);
}
