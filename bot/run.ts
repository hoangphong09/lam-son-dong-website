/**
 * Chạy bot từ dòng lệnh (máy cá nhân hoặc GitHub Actions).
 *
 *   npm run bot                      # viết theo cấu hình bot_settings
 *   npm run bot -- --dry-run         # chỉ in bài ra màn hình, không lưu
 *   npm run bot -- --topic 12        # viết ngay chủ đề #12
 *   npm run bot -- --count 2         # viết 2 bài
 *   npm run bot -- --force           # chạy kể cả khi bot đang tắt
 *   npm run bot -- --fake            # không gọi AI (kiểm tra luồng database)
 *
 * Biến môi trường: SUPABASE_URL, SUPABASE_SECRET_KEY, GEMINI_API_KEY (xem .env.example)
 */
import 'dotenv/config';
import { createGenerator, createServiceClient } from './config';
import { runContentBot } from './contentBot';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 ? process.argv[i + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);

async function main() {
  const db = createServiceClient();
  const { generate, model } = createGenerator({ fake: flag('fake') });
  const results = await runContentBot({
    db,
    generate,
    model,
    trigger: 'cli',
    dryRun: flag('dry-run'),
    force: flag('force'),
    topicId: arg('topic') ? Number(arg('topic')) : undefined,
    count: arg('count') ? Number(arg('count')) : undefined,
    log: (m) => console.log(`[bot] ${m}`),
  });

  for (const r of results) {
    if (r.article && flag('dry-run')) {
      console.log('\n' + '='.repeat(80));
      console.log(`# ${r.article.title}\n`);
      console.log(`> ${r.article.excerpt}\n`);
      console.log(r.article.content + '\n');
      for (const s of r.article.sections) console.log(`## ${s.heading}\n${s.body}\n`);
      console.log(`[${r.article.category} · ${r.article.read_time} · ${r.article.tags.join(', ')}]`);
    }
  }
  const failed = results.filter((r) => r.status === 'failed');
  if (failed.length) {
    console.error(`[bot] ${failed.length}/${results.length} lần viết thất bại`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('[bot] Lỗi:', err?.message || err);
  process.exit(1);
});
