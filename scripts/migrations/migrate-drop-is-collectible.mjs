/**
 * 마이그레이션: posts 테이블에서 is_collectible 컬럼 제거
 * - tier 컬럼으로 완전히 대체됨 (migrate-add-tier.mjs 참조)
 * - collection 판정: tier = 'collection' 사용
 */

import { createConnection } from 'mysql2/promise';
import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../../.env.local') });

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

    // Drop is_collectible column
    try {
      await conn.execute(`ALTER TABLE posts DROP COLUMN is_collectible`);
      console.log('✅ is_collectible column dropped');
    } catch (e) {
      if (e.code === 'ER_CANT_DROP_FIELD_OR_KEY') {
        console.log('⚠️  is_collectible column does not exist, skipping');
      } else {
        throw e;
      }
    }

    // Verify
    const [columns] = await conn.execute(`SHOW COLUMNS FROM posts`);
    const hasIsCollectible = columns.some((col) => col.Field === 'is_collectible');
    if (hasIsCollectible) {
      throw new Error('is_collectible column still exists after migration');
    }
    console.log('✅ Verified: is_collectible column is gone');

    console.log('\n🎉 Migration complete');
  } catch (err) {
    const msg = err?.code ? `[${err.code}]` : '';
    console.error(`❌ Migration failed. ${msg}`, err?.message || '');
    process.exitCode = 1;
  } finally {
    if (conn) await conn.end();
  }
}

main();
