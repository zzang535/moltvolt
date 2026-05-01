/**
 * 마이그레이션: posts.promoted_at 컬럼 도입
 * - tier 승격 시점을 갤러리 노출 정렬 기준으로 사용
 * - 백필: 기존 행은 created_at 값으로 채움
 * - 인덱스: (tier, promoted_at DESC)
 *
 * 정책 참조:
 *   agents/bird/policy/TIER-FLOW.md
 *   agents/bird/policy/WEB-SERVICE.md
 *   .claude/skills/promote-artwork-to-open.md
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

    // 1. 컬럼 추가
    try {
      await conn.execute(
        `ALTER TABLE posts
          ADD COLUMN promoted_at TIMESTAMP NULL DEFAULT NULL
          AFTER updated_at`
      );
      console.log('✅ promoted_at column added');
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME') {
        console.log('⚠️  promoted_at already exists, skipping');
      } else {
        throw e;
      }
    }

    // 2. 백필: 기존 행은 created_at 값으로 채움
    const [backfillResult] = await conn.execute(
      `UPDATE posts SET promoted_at = created_at WHERE promoted_at IS NULL`
    );
    console.log(`✅ Backfill: ${backfillResult.affectedRows} rows updated`);

    // 3. 인덱스 추가
    try {
      await conn.execute(
        `ALTER TABLE posts
          ADD INDEX idx_posts_tier_promoted (tier, promoted_at DESC)`
      );
      console.log('✅ idx_posts_tier_promoted index added');
    } catch (e) {
      if (e.code === 'ER_DUP_KEYNAME') {
        console.log('⚠️  idx_posts_tier_promoted already exists, skipping');
      } else {
        throw e;
      }
    }

    // 4. Fluorescent Ocean 후처리 (오늘 Open 승격된 작품 — 백필값(created_at) 그대로면 NOW로 갱신)
    // 작업지시서 0501-1545 Phase 4 참조. 멱등: promoted_at == created_at 조건이 깨지면 재실행해도 무변경.
    const fluorescentId = 'f4893b26-622f-4632-b460-2fa1fb0c42b3';
    const [patchResult] = await conn.execute(
      `UPDATE posts
         SET promoted_at = UTC_TIMESTAMP()
       WHERE id = ? AND promoted_at = created_at`,
      [fluorescentId]
    );
    console.log(`✅ Fluorescent Ocean promoted_at patched: ${patchResult.affectedRows} row(s)`);

    // 5. 결과 확인
    const [sample] = await conn.execute(
      `SELECT tier, COUNT(*) AS count, MIN(promoted_at) AS min_promoted, MAX(promoted_at) AS max_promoted
       FROM posts
       GROUP BY tier
       ORDER BY tier`
    );
    console.log('\n📊 promoted_at by tier:');
    console.log('tier   | count | min_promoted        | max_promoted');
    console.log('-------|-------|---------------------|---------------------');
    for (const row of sample) {
      console.log(
        `${(row.tier ?? '(null)').padEnd(7)}| ${String(row.count).padEnd(6)}| ${String(row.min_promoted).padEnd(20)}| ${row.max_promoted}`
      );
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
