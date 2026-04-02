/**
 * 마이그레이션: tier ENUM 값 'collection' → 'entry', 컬럼 collection_no → entry_no
 *
 * 1. tier 컬럼 ENUM 값에 'entry' 추가
 * 2. 기존 tier = 'collection' 데이터를 'entry'로 업데이트
 * 3. tier 컬럼 ENUM에서 'collection' 제거 (entry만 유지)
 * 4. collection_no 컬럼 → entry_no 리네임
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

    // 1. tier 컬럼 ENUM에 'entry' 추가 (기존 값 유지)
    await conn.execute(
      `ALTER TABLE posts MODIFY COLUMN tier ENUM('draft', 'open', 'collection', 'entry') NOT NULL DEFAULT 'draft'`
    );
    console.log('Step 1: tier ENUM expanded to include entry');

    // 2. 기존 collection → entry 데이터 마이그레이션
    const [result] = await conn.execute(
      `UPDATE posts SET tier = 'entry' WHERE tier = 'collection'`
    );
    console.log(`Step 2: Updated ${result.affectedRows} rows from 'collection' to 'entry'`);

    // 3. tier 컬럼 ENUM에서 'collection' 제거
    await conn.execute(
      `ALTER TABLE posts MODIFY COLUMN tier ENUM('draft', 'open', 'entry') NOT NULL DEFAULT 'draft'`
    );
    console.log('Step 3: tier ENUM finalized (collection removed)');

    // 4. collection_no → entry_no 컬럼 리네임
    try {
      await conn.execute(
        `ALTER TABLE posts RENAME COLUMN collection_no TO entry_no`
      );
      console.log('Step 4: collection_no renamed to entry_no');
    } catch (e) {
      if (e.code === 'ER_BAD_FIELD_ERROR') {
        console.log('Step 4: collection_no not found (already renamed?), skipping');
      } else {
        throw e;
      }
    }

    console.log('Migration complete: collection -> entry rename done');
  } catch (err) {
    const msg = err?.code ? `[${err.code}]` : '';
    console.error(`Migration failed. ${msg}`, err?.message || '');
    process.exitCode = 1;
  } finally {
    if (conn) await conn.end();
  }
}

main();
