/**
 * 마이그레이션: reception_requests.product_type ENUM 값 변경
 * plug → card, plug_socket → card_frame (카드/프레임 용어 전환)
 *
 * 순서:
 * 1. ENUM에 'card','card_frame' 추가 (4값 공존)
 * 2. 기존 데이터 UPDATE
 * 3. ENUM에서 'plug','plug_socket' 제거 (2값만 남김)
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
      MODIFY COLUMN product_type ENUM('plug','plug_socket','card','card_frame') NOT NULL DEFAULT 'card'
    `);
    console.log('✅ ENUM expanded to include card, card_frame');

    // Step 2: 기존 데이터 변환
    const [plugResult] = await conn.execute(`
      UPDATE reception_requests SET product_type = 'card' WHERE product_type = 'plug'
    `);
    console.log(`✅ plug → card: ${plugResult.changedRows} rows`);

    const [plugSocketResult] = await conn.execute(`
      UPDATE reception_requests SET product_type = 'card_frame' WHERE product_type = 'plug_socket'
    `);
    console.log(`✅ plug_socket → card_frame: ${plugSocketResult.changedRows} rows`);

    // Step 3: ENUM 축소 — card, card_frame만 남김
    await conn.execute(`
      ALTER TABLE reception_requests
      MODIFY COLUMN product_type ENUM('card','card_frame') NOT NULL DEFAULT 'card'
    `);
    console.log('✅ ENUM narrowed to card, card_frame only');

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
