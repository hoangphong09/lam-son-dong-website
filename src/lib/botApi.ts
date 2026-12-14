/**
 * API phía trình duyệt cho trang quản trị Bot (chỉ admin — được bảo vệ bởi RLS).
 */
import { supabase, describeDbError } from './supabase';
import type { BotRun, BotSettings, BotTopic, PostType } from '../types';

export async function getBotSettings(): Promise<{ data: BotSettings | null; error: string | null }> {
  const { data, error } = await supabase.from('bot_settings').select('*').eq('id', 1).maybeSingle();
  return { data: (data as BotSettings) || null, error: error ? describeDbError(error) : null };
}

export async function saveBotSettings(patch: Partial<BotSettings>): Promise<{ data: BotSettings | null; error: string | null }> {
  const { id: _id, updated_at: _u, ...rest } = patch;
  const { data, error } = await supabase.from('bot_settings').upsert({ id: 1, ...rest }).select().single();
  return { data: (data as BotSettings) || null, error: error ? describeDbError(error) : null };
}

export async function getBotTopics(): Promise<{ data: BotTopic[]; error: string | null }> {
  const { data, error } = await supabase
    .from('bot_topics')
    .select('*')
    .order('status', { ascending: true })
    .order('priority', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(200);
  return { data: (data as BotTopic[]) || [], error: error ? describeDbError(error) : null };
}

export interface NewBotTopic {
  topic: string;
  post_type: PostType;
  category?: string;
  keywords?: string[];
  notes?: string;
  priority?: number;
}

export async function createBotTopic(t: NewBotTopic): Promise<{ error: string | null }> {
  const { error } = await supabase.from('bot_topics').insert({
    topic: t.topic.trim(),
    post_type: t.post_type,
    category: t.category?.trim() || null,
    keywords: (t.keywords || []).map((k) => k.trim()).filter(Boolean),
    notes: t.notes?.trim() || null,
    priority: Number(t.priority || 0),
  });
  return { error: error ? describeDbError(error) : null };
}

export async function updateBotTopic(id: number, patch: Partial<BotTopic>): Promise<{ error: string | null }> {
  const { error } = await supabase.from('bot_topics').update(patch).eq('id', id);
  return { error: error ? describeDbError(error) : null };
}

export async function deleteBotTopic(id: number): Promise<{ error: string | null }> {
  const { error } = await supabase.from('bot_topics').delete().eq('id', id);
  return { error: error ? describeDbError(error) : null };
}

export async function getBotRuns(limit = 20): Promise<{ data: BotRun[]; error: string | null }> {
  const { data, error } = await supabase.from('bot_runs').select('*').order('started_at', { ascending: false }).limit(limit);
  return { data: (data as BotRun[]) || [], error: error ? describeDbError(error) : null };
}

/**
 * Gọi Vercel Function /api/bot/run để bot viết bài ngay (xác thực bằng phiên admin hiện tại).
 */
export async function triggerBotRun(opts: { topicId?: number } = {}): Promise<{ ok: boolean; message: string }> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return { ok: false, message: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.' };
  try {
    const res = await fetch('/api/bot/run', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify(opts),
    });
    const body = await res.json().catch(() => null);
    if (!body) {
      return {
        ok: false,
        message: `API bot không phản hồi (HTTP ${res.status}). Endpoint /api/bot/run chỉ có khi deploy lên Vercel hoặc chạy "vercel dev".`,
      };
    }
    if (!body.ok) {
      const detail = body.error || body.results?.map((r: any) => r.message).join('; ') || `HTTP ${res.status}`;
      return { ok: false, message: detail };
    }
    return { ok: true, message: body.results?.map((r: any) => r.message).join('; ') || 'Đã chạy xong' };
  } catch (err: any) {
    return { ok: false, message: err?.message || 'Không gọi được API bot' };
  }
}
