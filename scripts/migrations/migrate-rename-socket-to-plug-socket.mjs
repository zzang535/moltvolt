/**
 * 마이그레이션: reception_requests.product_type ENUM 값 변경
 * socket → plug_socket
 *
 * 순서:
 * 1. ENUM에 'plug_socket' 추가 (3값 공존)
 * 2. 기존 데이터 UPDATE (socket → plug_socket)
 * 3. ENUM에서 'socket' 제거 (plug, plug_socket만 남김)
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

    // Step 1: ENUM 확장 — 3값 공존
    await conn.execute(`
      ALTER TABLE reception_requests
      MODIFY COLUMN product_type ENUM('plug','socket','plug_socket') NOT NULL DEFAULT 'plug'
    `);
    console.log('✅ ENUM expanded to include plug_socket');

    // Step 2: 기존 데이터 변환
    const [result] = await conn.execute(`
      UPDATE reception_requests SET product_type = 'plug_socket' WHERE product_type = 'socket'
    `);
    console.log(`✅ socket → plug_socket: ${result.changedRows} rows`);

    // Step 3: ENUM 축소 — plug, plug_socket만 남김
    await conn.execute(`
      ALTER TABLE reception_requests
      MODIFY COLUMN product_type ENUM('plug','plug_socket') NOT NULL DEFAULT 'plug'
    `);
    console.log('✅ ENUM narrowed to plug, plug_socket only');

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
