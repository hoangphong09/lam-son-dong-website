import { GoogleGenAI } from '@google/genai';

/** Hàm sinh JSON có cấu trúc từ LLM. Tách riêng để dễ thay nhà cung cấp hoặc giả lập khi test. */
export type JsonGenerator = <T>(args: { system: string; prompt: string; schema: Record<string, unknown> }) => Promise<T>;

export const DEFAULT_BOT_MODEL = 'gemini-2.5-flash';

export function createGeminiGenerator(opts: { apiKey: string; model?: string }): { generate: JsonGenerator; model: string } {
  const model = opts.model || DEFAULT_BOT_MODEL;
  const ai = new GoogleGenAI({ apiKey: opts.apiKey });

  const generate: JsonGenerator = async ({ system, prompt, schema }) => {
    const res = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction: system,
        responseMimeType: 'application/json',
        responseJsonSchema: schema,
        temperature: 0.8,
      },
    });
    const text = res.text;
    if (!text) throw new Error('LLM không trả về nội dung');
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`LLM trả về JSON không hợp lệ: ${text.slice(0, 200)}`);
    }
  };

  return { generate, model };
}

/**
 * Generator giả lập (không gọi API) — dùng cho `npm run bot -- --fake` để kiểm tra luồng
 * đăng bài / database mà không tốn quota.
 */
export function createFakeGenerator(): { generate: JsonGenerator; model: string } {
  const generate: JsonGenerator = async ({ prompt }) => {
    const topic = /CHỦ ĐỀ: (.+)/.exec(prompt)?.[1]?.trim();
    if (!topic) {
      return { topic: `Chủ đề thử nghiệm ${Date.now()}`, category: 'Cẩm nang An ninh', keywords: ['thử nghiệm'] } as any;
    }
    const para =
      'Đây là đoạn văn mẫu do chế độ giả lập tạo ra để kiểm tra luồng đăng bài tự động. Nội dung thật sẽ do mô hình AI viết dựa trên chủ đề và ghi chú của ban biên tập.';
    return {
      title: `[Thử nghiệm] ${topic}`,
      excerpt: `Bài viết thử nghiệm cho chủ đề: ${topic}`.slice(0, 200),
      content: `${para}\n\n${para}`,
      sections: [1, 2, 3].map((i) => ({ heading: `${i}. Mục thử nghiệm số ${i}`, body: `${para}\n\n${para}` })),
      category: 'Cẩm nang An ninh',
      read_time: '4 phút đọc',
      tags: ['thử nghiệm', 'bot'],
      seo_description: `Bài viết thử nghiệm: ${topic}`.slice(0, 155),
    } as any;
  };
  return { generate, model: 'fake' };
}
