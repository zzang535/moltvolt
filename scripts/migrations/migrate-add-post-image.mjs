/**
 * 마이그레이션: Post Image 저장소 추가
 * - post_image 테이블 생성 (thumbnail, og image 저장)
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

    // Step 1: Create post_image table
    try {
      await conn.execute(`
        CREATE TABLE IF NOT EXISTS post_image (
          post_id CHAR(36) NOT NULL,
          kind ENUM('thumb','og') NOT NULL,
          mime VARCHAR(32) NOT NULL,
          width INT NOT NULL,
          height INT NOT NULL,
          bytes INT NOT NULL,
          data MEDIUMBLOB NOT NULL,
          sha256 CHAR(64) NOT NULL,
          status ENUM('ready','failed') NOT NULL DEFAULT 'ready',
          error_message VARCHAR(500) NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (post_id, kind),
          INDEX idx_post_image_kind_updated (kind, updated_at),
          CONSTRAINT fk_post_image_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci
      `);
      console.log('✅ post_image table created');
    } catch (e) {
      if (e.code === 'ER_TABLE_EXISTS_ERROR') {
        console.log('⚠️  post_image table already exists, skipping');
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
