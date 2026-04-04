/**
 * 마이그레이션: reception_requests 테이블에 frame_color 컬럼 추가
 * - frame_color: ENUM('white', 'natural_wood') NULL
 * - product_type이 'card_frame'인 경우에만 사용
 * - 기존 card_frame 데이터는 'white'로 백필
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

    // 1. Add frame_color column
    try {
      await conn.execute(
        `ALTER TABLE reception_requests
          ADD COLUMN frame_color ENUM('white', 'natural_wood') NULL
          AFTER product_type`
      );
      console.log('✅ frame_color column added');
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME') {
        console.log('⚠️  frame_color already exists, skipping');
      } else {
        throw e;
      }
    }

    // 2. Backfill: 기존 card_frame 요청은 white로 설정
    const [backfillResult] = await conn.execute(
      `UPDATE reception_requests SET frame_color = 'white'
       WHERE product_type = 'card_frame' AND frame_color IS NULL`
    );
    console.log(`✅ Backfill: ${backfillResult.affectedRows} card_frame rows set to 'white'`);

    // 3. 결과 확인
    const [counts] = await conn.execute(
      `SELECT product_type, frame_color, COUNT(*) AS count
       FROM reception_requests
       GROUP BY product_type, frame_color
       ORDER BY product_type, frame_color`
    );
    console.log('\n📊 Result:');
    console.log('product_type | frame_color   | count');
    console.log('-------------|---------------|------');
    for (const row of counts) {
      console.log(`${(row.product_type || '').padEnd(13)}| ${(row.frame_color || 'NULL').padEnd(15)}| ${row.count}`);
    }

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
