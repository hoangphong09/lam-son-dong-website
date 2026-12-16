/**
 * Tạo (hoặc cập nhật) tài khoản quản trị website.
 *
 *   npm run admin:create -- <email> <mật-khẩu> [superadmin|admin|editor]
 *
 * Cần SUPABASE_URL và SUPABASE_SECRET_KEY trong .env (key service role — giữ bí mật).
 * Script sẽ: tạo user trong Supabase Auth (đã xác nhận email), hoặc đổi mật khẩu nếu đã tồn tại,
 * rồi thêm user vào bảng public.admin_users để có quyền ghi dữ liệu CMS.
 */
import 'dotenv/config';
import { createServiceClient } from '../bot/publisher';

async function main() {
  const [email, password, role = 'superadmin'] = process.argv.slice(2);
  if (!email || !password) {
    console.error('Cách dùng: npm run admin:create -- <email> <mật-khẩu> [superadmin|admin|editor]');
    process.exit(1);
  }
  if (password.length < 10) {
    console.error('Mật khẩu cần tối thiểu 10 ký tự.');
    process.exit(1);
  }
  if (!['superadmin', 'admin', 'editor'].includes(role)) {
    console.error('Vai trò phải là superadmin, admin hoặc editor.');
    process.exit(1);
  }

  const db = createServiceClient();
  const normalized = email.trim().toLowerCase();

  let userId: string | undefined;
  const created = await db.auth.admin.createUser({
    email: normalized,
    password,
    email_confirm: true,
    app_metadata: { role },
  });

  if (created.data.user) {
    userId = created.data.user.id;
    console.log(`Đã tạo tài khoản ${normalized}`);
  } else {
    // Đã tồn tại -> tìm và cập nhật mật khẩu / vai trò
    for (let page = 1; !userId && page <= 50; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
      if (error) throw error;
      const users = (data as { users: { id: string; email?: string }[] }).users;
      userId = users.find((u) => u.email?.toLowerCase() === normalized)?.id;
      if (users.length < 200) break;
    }
    if (!userId) throw created.error || new Error('Không tạo được tài khoản');
    const { error } = await db.auth.admin.updateUserById(userId, {
      password,
      email_confirm: true,
      app_metadata: { role },
    });
    if (error) throw error;
    console.log(`Tài khoản ${normalized} đã tồn tại — đã cập nhật mật khẩu và vai trò`);
  }

  const { error } = await db.from('admin_users').upsert({ user_id: userId, email: normalized, role });
  if (error) throw new Error(`Không ghi được admin_users (đã chạy supabase/schema.sql chưa?): ${error.message}`);
  console.log(`Đã cấp quyền "${role}" — có thể đăng nhập tại /admin`);
}

main().catch((err) => {
  console.error('Lỗi:', err?.message || err);
  process.exit(1);
});
