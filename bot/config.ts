import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createFakeGenerator, createGeminiGenerator, type JsonGenerator } from './llm';

/** Đọc biến môi trường của bot (chạy phía server: Vercel Function / CLI). */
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
  if (!key) throw new Error('Thiếu biến môi trường SUPABASE_SECRET_KEY (service role / secret key của Supabase)');
  return createClient(getSupabaseUrl(), key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function getPublishableKey(): string {
  const key = env('SUPABASE_PUBLISHABLE_KEY') || env('VITE_SUPABASE_ANON_KEY');
  if (!key) throw new Error('Thiếu biến môi trường SUPABASE_PUBLISHABLE_KEY');
  return key;
}

export function createGenerator(opts: { fake?: boolean } = {}): { generate: JsonGenerator; model: string } {
  if (opts.fake || env('BOT_FAKE_LLM') === '1') return createFakeGenerator();
  const apiKey = env('GEMINI_API_KEY');
  if (!apiKey) throw new Error('Thiếu biến môi trường GEMINI_API_KEY');
  return createGeminiGenerator({ apiKey, model: env('BOT_MODEL') });
}
