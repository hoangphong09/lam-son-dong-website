import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Đọc biến môi trường phía server (Vercel Function / script dòng lệnh). */
export function env(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : undefined;
}

export function getSupabaseUrl(): string {
  const url = env('SUPABASE_URL') || env('VITE_SUPABASE_URL');
  if (!url) throw new Error('Thiếu biến môi trường SUPABASE_URL');
  return url;
}

/** Client quyền service-role: CHỈ dùng phía server, không bao giờ đưa key này xuống trình duyệt. */
export function createServiceClient(): SupabaseClient {
  const key = env('SUPABASE_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY');
  if (!key) throw new Error('Thiếu biến môi trường SUPABASE_SECRET_KEY (secret / service role key của Supabase)');
  return createClient(getSupabaseUrl(), key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export type PublishTrigger = 'cron' | 'manual' | 'cli';

/** Xuất bản mọi bài hẹn giờ đã đến hạn (gọi hàm SQL public.publish_scheduled_posts). */
export async function publishDuePosts(db: SupabaseClient, trigger: PublishTrigger) {
  const { data, error } = await db.rpc('publish_scheduled_posts', { p_trigger: trigger });
  if (error) throw new Error(error.message);
  return (data || []) as { id: number; slug: string; title: string }[];
}
