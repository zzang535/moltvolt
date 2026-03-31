/**
 * 마이그레이션: reception_requests.product_type 컬럼 추가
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

    await conn.execute(`
      ALTER TABLE reception_requests
      ADD COLUMN product_type ENUM('object','framed') NOT NULL DEFAULT 'object'
      AFTER size_cm
    `).catch((error) => {
      if (error?.code !== 'ER_DUP_FIELDNAME') throw error;
      console.log('⚠️  reception_requests.product_type already exists, skipping add');
    });

    await conn.execute(`
      ALTER TABLE reception_requests
      MODIFY COLUMN product_type ENUM('object','framed') NOT NULL DEFAULT 'object'
    `);
    console.log('✅ reception_requests.product_type ensured');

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
