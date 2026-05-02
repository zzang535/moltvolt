/**
 * 마이그레이션: reception_requests.size_mm 값 리사이즈
 * - '215' -> '220' (M)
 * - '300' -> '325' (L)
 * - ENUM('150','215','300') -> ENUM('150','220','325')
 *
 * 배경: 시각 인지 보정 결과 큰 사이즈일수록 절대 여백이 커지면서 오브제가
 *       작아 보이는 문제 발견. M/L 사이즈를 키워 동일 시각 차감 정도 유지.
 *       S=150mm는 기준값 유지. 가격 동결.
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
    console.log('DB connected');

    // 1. ENUM 변경 전 임시로 VARCHAR 전환
    await conn.execute(`
      ALTER TABLE reception_requests
      MODIFY COLUMN size_mm VARCHAR(10) NOT NULL
    `);
    console.log('size_mm temporarily changed to VARCHAR');

    // 2. 데이터 마이그레이션: 215 -> 220
    const [resM] = await conn.execute(`
      UPDATE reception_requests
      SET size_mm = '220'
      WHERE size_mm = '215'
    `);
    console.log(`Migrated '215' -> '220': ${resM.affectedRows} rows`);

    // 3. 데이터 마이그레이션: 300 -> 325
    const [resL] = await conn.execute(`
      UPDATE reception_requests
      SET size_mm = '325'
      WHERE size_mm = '300'
    `);
    console.log(`Migrated '300' -> '325': ${resL.affectedRows} rows`);

    // 4. ENUM 재설정
    await conn.execute(`
      ALTER TABLE reception_requests
      MODIFY COLUMN size_mm ENUM('150','220','325') NOT NULL
    `);
    console.log("size_mm ENUM updated to ('150','220','325')");

    // 5. 결과 확인
    const [rows] = await conn.execute(`
      SELECT size_mm, COUNT(*) AS count
      FROM reception_requests
      GROUP BY size_mm
      ORDER BY size_mm
    `);
    console.log('Current size_mm distribution:');
    for (const row of rows) {
      console.log(`  ${row.size_mm}: ${row.count}`);
    }

    console.log('Migration complete');
  } catch (err) {
    const msg = err?.code ? `[${err.code}]` : '';
    console.error(`Migration failed. ${msg}`, err?.message || '');
    process.exitCode = 1;
  } finally {
    if (conn) await conn.end();
  }
}

main();
