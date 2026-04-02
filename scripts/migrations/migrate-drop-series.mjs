/**
 * 마이그레이션: posts 테이블에서 series 컬럼 제거
 * - series 컬럼은 사용되지 않는 dead code로 확인됨
 * - 코드에서도 모든 참조가 제거됨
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
    console.log('Connected to DB');

    // Drop series column
    try {
      await conn.execute(`ALTER TABLE posts DROP COLUMN series`);
      console.log('series column dropped');
    } catch (e) {
      if (e.code === 'ER_CANT_DROP_FIELD_OR_KEY') {
        console.log('series column does not exist, skipping');
      } else {
        throw e;
      }
    }

    // Verify
    const [columns] = await conn.execute(`SHOW COLUMNS FROM posts`);
    const hasSeries = columns.some((col) => col.Field === 'series');
    if (hasSeries) {
      throw new Error('series column still exists after migration');
    }
    console.log('Verified: series column is gone');

    console.log('\nMigration complete');
  } catch (err) {
    const msg = err?.code ? `[${err.code}]` : '';
    console.error(`Migration failed. ${msg}`, err?.message || '');
    process.exitCode = 1;
  } finally {
    if (conn) await conn.end();
  }
}

main();
