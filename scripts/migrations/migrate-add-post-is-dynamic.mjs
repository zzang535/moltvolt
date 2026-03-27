/**
 * 마이그레이션: posts 테이블에 is_dynamic 컬럼 추가
 * - 정적(0) / 동적(1) 여부 저장
 */

import { createConnection } from 'mysql2/promise';
import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../.env.local') });

async function main() {
  let conn;
  try {
    conn = await createConnection({
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '3306'),
      user: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_DATABASE,
    });
    console.log('✅ DB connected');

    try {
      await conn.execute(
        `ALTER TABLE posts ADD COLUMN is_dynamic TINYINT(1) NOT NULL DEFAULT 0 AFTER tags`
      );
      console.log('✅ is_dynamic column added');
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME') {
        console.log('⚠️  is_dynamic already exists, skipping');
      } else {
        throw e;
      }
    }

    await conn.execute(`UPDATE posts SET is_dynamic = 0 WHERE is_dynamic IS NULL`);
    console.log('✅ is_dynamic backfilled');
    console.log('🎉 Migration complete');
  } catch (err) {
    const msg = err?.code ? `[${err.code}]` : '';
    console.error(`❌ Migration failed. ${msg}`, err?.message || '');
    process.exitCode = 1;
  } finally {
    if (conn) await conn.end();
  }
}

main();
