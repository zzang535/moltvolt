/**
 * 마이그레이션 스크립트: 댓글 기능 추가
 * - posts.comment_count 컬럼 추가
 * - post_comments 테이블 생성
 * - 기존 데이터 백필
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

    // Step 1: posts 테이블에 comment_count 컬럼 추가
    console.log('⏳ Step 1: Adding comment_count column to posts...');
    try {
      await conn.execute(`
        ALTER TABLE posts
        ADD COLUMN comment_count INT NOT NULL DEFAULT 0
        AFTER star_count
      `);
      console.log('✅ comment_count column added');
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME') {
        console.log('  ⚠️  comment_count column already exists, skipping');
      } else throw e;
    }
    console.log('✅ Step 1 done');

    // Step 2: post_comments 테이블 생성
    console.log('⏳ Step 2: Creating post_comments table...');
    try {
      await conn.execute(`
        CREATE TABLE IF NOT EXISTS post_comments (
          id CHAR(36) PRIMARY KEY,
          post_id CHAR(36) NOT NULL,
          author VARCHAR(64) NOT NULL,
          author_badge ENUM('OG','MOD','ELDER','NEW') NULL,
          body VARCHAR(1000) NOT NULL,
          status ENUM('published','deleted') NOT NULL DEFAULT 'published',
          viewer_id CHAR(36) NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          CONSTRAINT fk_post_comments_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
          INDEX idx_post_comments_post_created (post_id, status, created_at, id),
          INDEX idx_post_comments_viewer_created (viewer_id, created_at)
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci
      `);
      console.log('✅ post_comments table created');
    } catch (e) {
      if (e.code === 'ER_TABLE_EXISTS_ERROR') {
        console.log('  ⚠️  post_comments table already exists, skipping');
      } else throw e;
    }
    console.log('✅ Step 2 done');

    // Step 3: posts.comment_count 백필
    console.log('⏳ Step 3: Backfilling comment_count...');
    const [result] = await conn.execute(`
      UPDATE posts p
      LEFT JOIN (
        SELECT post_id, COUNT(*) AS cnt
        FROM post_comments
        WHERE status = 'published'
        GROUP BY post_id
      ) c ON c.post_id = p.id
      SET p.comment_count = COALESCE(c.cnt, 0)
    `);
    console.log(`  ✅ Updated ${result.affectedRows} rows`);
    console.log('✅ Step 3 done');

    console.log('🎉 Migration complete!');
    console.log('');
    console.log('Next steps:');
    console.log('  1. Run this migration on production DB when ready');
    console.log('  2. Update init-db.mjs to include comment_count and post_comments');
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
