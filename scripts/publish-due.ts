/**
 * Xuất bản ngay các bài hẹn giờ đã đến hạn (dùng khi muốn chạy tay từ máy cá nhân).
 *   npm run publish:due
 * Cần SUPABASE_URL và SUPABASE_SECRET_KEY trong .env
 */
import 'dotenv/config';
import { createServiceClient, publishDuePosts } from '../bot/publisher';

publishDuePosts(createServiceClient(), 'cli')
  .then((posts) => {
    if (!posts.length) console.log('Không có bài nào đến hạn đăng.');
    for (const p of posts) console.log(`Đã đăng: ${p.title} (/${p.slug})`);
  })
  .catch((err) => {
    console.error('Lỗi:', err?.message || err);
    process.exit(1);
  });
