/**
 * 마이그레이션 스크립트: 댓글 star 기능 추가
 * - post_comments.star_count 컬럼 추가
 * - comment_stars 테이블 생성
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
      multipleStatements: false,
    });
    console.log('✅ DB connected');

    // Step 1: post_comments 테이블에 star_count 컬럼 추가
    console.log('⏳ Step 1: Adding star_count column to post_comments...');
    try {
      await conn.execute(`
        ALTER TABLE post_comments
        ADD COLUMN star_count INT NOT NULL DEFAULT 0
        AFTER body
      `);
      console.log('✅ star_count column added');
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME') {
        console.log('  ⚠️  star_count column already exists, skipping');
      } else throw e;
    }
    console.log('✅ Step 1 done');

    // Step 2: comment_stars 테이블 생성
    console.log('⏳ Step 2: Creating comment_stars table...');
    try {
      await conn.execute(`
        CREATE TABLE IF NOT EXISTS comment_stars (
          comment_id CHAR(36) NOT NULL,
          viewer_id CHAR(36) NOT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY uniq_comment_viewer (comment_id, viewer_id),
          INDEX idx_comment_stars_viewer_created (viewer_id, created_at),
          CONSTRAINT fk_comment_stars_comment FOREIGN KEY (comment_id) REFERENCES post_comments(id) ON DELETE CASCADE
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci
      `);
      console.log('✅ comment_stars table created');
    } catch (e) {
      if (e.code === 'ER_TABLE_EXISTS_ERROR') {
        console.log('  ⚠️  comment_stars table already exists, skipping');
      } else throw e;
    }
    console.log('✅ Step 2 done');

    console.log('🎉 Migration complete!');
    console.log('');
    console.log('Next steps:');
    console.log('  1. Run this migration on production DB when ready');
    console.log('  2. Update init-db.mjs to include star_count and comment_stars');
    console.log('  3. Update create_posts_table.sql for fresh installs');
  } catch (err) {
    const msg = err?.code ? `[${err.code}]` : '';
    console.error(`❌ Migration failed. ${msg}`, err?.message || '');
    console.error(err);
    process.exitCode = 1;
  } finally {
    if (conn) await conn.end();
  }
}

main();
