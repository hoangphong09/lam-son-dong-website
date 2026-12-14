/**
 * Vercel Cron (dự phòng cho pg_cron): xuất bản các bài hẹn giờ đã đến hạn.
 * Xác thực bằng header "Authorization: Bearer <CRON_SECRET>" — Vercel tự gửi khi có biến CRON_SECRET.
 */
import { createServiceClient, env, publishDuePosts } from '../../bot/publisher';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function GET(request: Request) {
  const secret = env('CRON_SECRET');
  const auth = request.headers.get('authorization') || '';
  const token = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
  if (!secret || !token || !safeEqual(token, secret)) {
    return json({ ok: false, error: 'Unauthorized' }, 401);
  }
  try {
    const posts = await publishDuePosts(createServiceClient(), 'cron');
    return json({ ok: true, published: posts });
  } catch (err: any) {
    console.error('[publish-posts]', err);
    return json({ ok: false, error: err?.message || String(err) }, 500);
  }
}
