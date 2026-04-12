/**
 * 마이그레이션: reception_requests.size_cm ENUM 수정
 * - '20' -> '21.5' 데이터 업데이트 (레거시 데이터 정규화)
 * - ENUM('15','20','30') -> ENUM('15','21.5','30') 으로 변경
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

    // 1. 기존 '20' 데이터를 '21.5'로 업데이트 (ENUM 변경 전에 먼저 처리)
    //    MySQL은 ENUM 변경 시 기존 값이 새 ENUM에 없으면 오류 발생
    //    임시로 VARCHAR로 변경 후 데이터 업데이트, 그다음 ENUM 재설정
    await conn.execute(`
      ALTER TABLE reception_requests
      MODIFY COLUMN size_cm VARCHAR(10) NOT NULL
    `);
    console.log('size_cm temporarily changed to VARCHAR');

    const [result] = await conn.execute(`
      UPDATE reception_requests
      SET size_cm = '21.5'
      WHERE size_cm = '20'
    `);
    console.log(`Migrated '20' -> '21.5': ${result.affectedRows} rows`);

    // 2. ENUM을 새 값으로 재설정
    await conn.execute(`
      ALTER TABLE reception_requests
      MODIFY COLUMN size_cm ENUM('15','21.5','30') NOT NULL
    `);
    console.log("size_cm ENUM updated to ('15','21.5','30')");

    // 3. 결과 확인
    const [rows] = await conn.execute(`
      SELECT size_cm, COUNT(*) AS count
      FROM reception_requests
      GROUP BY size_cm
      ORDER BY size_cm
    `);
    console.log('Current size_cm distribution:');
    for (const row of rows) {
      console.log(`  ${row.size_cm}: ${row.count}`);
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
