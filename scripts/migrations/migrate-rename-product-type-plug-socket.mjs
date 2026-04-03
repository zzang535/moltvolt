/**
 * 마이그레이션: reception_requests.product_type ENUM 값 변경
 * object → plug, framed → outlet → socket (전기 비유 용어 전환)
 *
 * 순서:
 * 1. ENUM에 'plug','socket' 추가 (4값 공존)
 * 2. 기존 데이터 UPDATE
 * 3. ENUM에서 'object','framed' 제거 (2값만 남김)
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
      port: parseInt(process.env.DB_PORT || '3306', 10),
      user: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_DATABASE,
      multipleStatements: false,
    });
    console.log('✅ DB connected');

    // Step 1: ENUM 확장 — 4값 공존
    await conn.execute(`
      ALTER TABLE reception_requests
      MODIFY COLUMN product_type ENUM('object','framed','plug','socket') NOT NULL DEFAULT 'plug'
    `);
    console.log('✅ ENUM expanded to include plug, socket');

    // Step 2: 기존 데이터 변환
    const [objectResult] = await conn.execute(`
      UPDATE reception_requests SET product_type = 'plug' WHERE product_type = 'object'
    `);
    console.log(`✅ object → plug: ${objectResult.changedRows} rows`);

    const [framedResult] = await conn.execute(`
      UPDATE reception_requests SET product_type = 'socket' WHERE product_type = 'framed'
    `);
    console.log(`✅ framed → socket: ${framedResult.changedRows} rows`);

    // Step 3: ENUM 축소 — plug, socket만 남김
    await conn.execute(`
      ALTER TABLE reception_requests
      MODIFY COLUMN product_type ENUM('plug','socket') NOT NULL DEFAULT 'plug'
    `);
    console.log('✅ ENUM narrowed to plug, socket only');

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
