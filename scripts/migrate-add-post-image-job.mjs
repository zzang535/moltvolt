/**
 * 마이그레이션: Image Job Queue 기능 추가
 * - post_image_job 테이블 생성
 * - 썸네일/OG 이미지 생성 잡 관리 용도
 */

import { createConnection } from 'mysql2/promise';
import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../.env.local') });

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

    // Step 1: Create post_image_job table
    try {
      await conn.execute(`
        CREATE TABLE IF NOT EXISTS post_image_job (
          id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          post_id CHAR(36) NOT NULL,
          kind ENUM('thumb','og') NOT NULL DEFAULT 'thumb',
          status ENUM('queued','running','done','failed') NOT NULL DEFAULT 'queued',
          attempts INT NOT NULL DEFAULT 0,
          max_attempts INT NOT NULL DEFAULT 3,
          run_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          locked_at TIMESTAMP NULL,
          last_error VARCHAR(500) NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_job_pick (status, run_at, id),
          INDEX idx_job_post_kind (post_id, kind),
          CONSTRAINT fk_post_image_job_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci
      `);
      console.log('✅ post_image_job table created');
    } catch (e) {
      if (e.code === 'ER_TABLE_EXISTS_ERROR') {
        console.log('⚠️  post_image_job table already exists, skipping');
      } else {
        throw e;
      }
    }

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
