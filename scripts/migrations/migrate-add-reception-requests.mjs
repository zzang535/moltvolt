/**
 * 마이그레이션: reception_requests 테이블 추가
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

    try {
      await conn.execute(`
        CREATE TABLE IF NOT EXISTS reception_requests (
          id CHAR(36) PRIMARY KEY,
          post_id CHAR(36) NOT NULL,
          nickname VARCHAR(32) NOT NULL,
          size_cm ENUM('15','21.5','30') NOT NULL,
          product_type ENUM('object','framed') NOT NULL DEFAULT 'object',
          contact_type ENUM('email','kakao','phone') NOT NULL,
          contact_value VARCHAR(140) NOT NULL,
          public_message VARCHAR(140) NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          CONSTRAINT fk_reception_requests_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
          INDEX idx_reception_requests_created (created_at DESC, id DESC),
          INDEX idx_reception_requests_post_created (post_id, created_at DESC),
          INDEX idx_reception_requests_contact (contact_type, contact_value(32), created_at DESC)
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci
      `);
      console.log('✅ reception_requests table created');
    } catch (e) {
      if (e.code === 'ER_TABLE_EXISTS_ERROR') {
        console.log('⚠️  reception_requests table already exists, skipping');
      } else {
        throw e;
      }
    }

    // 기존 데이터 정규화: 레거시 40cm는 30cm로 맵핑
    await conn.execute(`
      UPDATE reception_requests
      SET size_cm = '30'
      WHERE size_cm = '40'
    `);
    console.log('✅ reception_requests legacy size normalized (40 -> 30)');

    // size enum 확정: 15/20/30
    await conn.execute(`
      ALTER TABLE reception_requests
      MODIFY COLUMN size_cm ENUM('15','21.5','30') NOT NULL
    `);
    console.log('✅ reception_requests size enum updated to (15,20,30)');

    await conn.execute(`
      ALTER TABLE reception_requests
      MODIFY COLUMN contact_type ENUM('email','kakao','phone') NOT NULL
    `);
    console.log('✅ reception_requests contact_type enum updated to (email,kakao,phone)');

    await conn.execute(`
      ALTER TABLE reception_requests
      ADD COLUMN product_type ENUM('object','framed') NOT NULL DEFAULT 'object'
      AFTER size_cm
    `).catch((error) => {
      if (error?.code !== 'ER_DUP_FIELDNAME') throw error;
      console.log('⚠️  reception_requests product_type already exists, skipping add');
    });

    await conn.execute(`
      ALTER TABLE reception_requests
      MODIFY COLUMN product_type ENUM('object','framed') NOT NULL DEFAULT 'object'
    `);
    console.log('✅ reception_requests product_type updated to (object,framed)');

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
