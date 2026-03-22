/**
 * 마이그레이션: posts 테이블에 소장 기능 추가
 * - is_collectible: 소장 가능 여부 (BOOLEAN, default false)
 * - series: 시리즈 정보 (VARCHAR(100), nullable)
 * - 인덱스 추가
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

    // 1. Add is_collectible column
    try {
      await conn.execute(
        `ALTER TABLE posts ADD COLUMN is_collectible TINYINT(1) NOT NULL DEFAULT 0 AFTER is_dynamic`
      );
      console.log('✅ is_collectible column added');
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME') {
        console.log('⚠️  is_collectible already exists, skipping');
      } else {
        throw e;
      }
    }

    // 2. Add series column
    try {
      await conn.execute(
        `ALTER TABLE posts ADD COLUMN series VARCHAR(100) DEFAULT NULL AFTER is_collectible`
      );
      console.log('✅ series column added');
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME') {
        console.log('⚠️  series already exists, skipping');
      } else {
        throw e;
      }
    }

    // 3. Create index for is_collectible
    try {
      await conn.execute(
        `CREATE INDEX idx_posts_is_collectible ON posts(is_collectible)`
      );
      console.log('✅ idx_posts_is_collectible index created');
    } catch (e) {
      if (e.code === 'ER_DUP_KEYNAME') {
        console.log('⚠️  idx_posts_is_collectible already exists, skipping');
      } else {
        throw e;
      }
    }

    // 4. Create index for series (only where series IS NOT NULL)
    try {
      await conn.execute(
        `CREATE INDEX idx_posts_series ON posts(series)`
      );
      console.log('✅ idx_posts_series index created');
    } catch (e) {
      if (e.code === 'ER_DUP_KEYNAME') {
        console.log('⚠️  idx_posts_series already exists, skipping');
      } else {
        throw e;
      }
    }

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
