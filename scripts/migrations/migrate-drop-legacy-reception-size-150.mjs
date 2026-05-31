/**
 * 마이그레이션: reception_requests legacy 150mm 신청 제거
 *
 * 2026-05-31부터 리셉션 공개 사이즈는 S=220mm, M=325mm만 사용한다.
 * 기존 150mm 신청 행은 삭제하고, size_mm ENUM에서도 150을 제거한다.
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

    const [deleted] = await conn.execute(`
      DELETE FROM reception_requests
      WHERE size_mm = '150'
    `);
    console.log(`Deleted legacy 150mm requests: ${deleted.affectedRows} rows`);

    await conn.execute(`
      ALTER TABLE reception_requests
      MODIFY COLUMN size_mm ENUM('220','325') NOT NULL
    `);
    console.log("size_mm ENUM updated to ('220','325')");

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
