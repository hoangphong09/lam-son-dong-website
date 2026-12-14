// Script SQL hiển thị trong tab "Cấu hình SQL" của trang quản trị.
// Nguồn duy nhất: supabase/schema.sql + supabase/seed.sql (import nguyên văn lúc build).
import schemaSql from '../../supabase/schema.sql?raw';
import seedSql from '../../supabase/seed.sql?raw';

export const SUPABASE_SCHEMA_SQL = schemaSql;
export const SUPABASE_SEED_SQL = seedSql;
export const SUPABASE_SETUP_SQL = `${schemaSql}\n\n${seedSql}`;
