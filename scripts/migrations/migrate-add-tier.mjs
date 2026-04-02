/**
 * 마이그레이션: posts 테이블에 작품 계층 구조 추가
 * - tier: ENUM('draft', 'open', 'collection') - 공개 계층
 * - collection_no: SMALLINT UNSIGNED - 컬렉션 번호 (1~999, nullable)
 * - 인덱스 및 유니크 제약 추가
 * - 백필: 기존 is_collectible, status 기반으로 tier 값 설정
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

    // 1. Add tier column
    try {
      await conn.execute(
        `ALTER TABLE posts
          ADD COLUMN tier ENUM('draft', 'open', 'collection') NOT NULL DEFAULT 'draft'
          AFTER is_collectible`
      );
      console.log('✅ tier column added');
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME') {
        console.log('⚠️  tier already exists, skipping');
      } else {
        throw e;
      }
    }

    // 2. Add collection_no column
    try {
      await conn.execute(
        `ALTER TABLE posts
          ADD COLUMN collection_no SMALLINT UNSIGNED DEFAULT NULL
          AFTER tier`
      );
      console.log('✅ collection_no column added');
    } catch (e) {
      if (e.code === 'ER_DUP_FIELDNAME') {
        console.log('⚠️  collection_no already exists, skipping');
      } else {
        throw e;
      }
    }

    // 3. Add unique index for collection_no
    try {
      await conn.execute(
        `ALTER TABLE posts
          ADD UNIQUE INDEX uq_collection_no (collection_no)`
      );
      console.log('✅ uq_collection_no unique index added');
    } catch (e) {
      if (e.code === 'ER_DUP_KEYNAME') {
        console.log('⚠️  uq_collection_no already exists, skipping');
      } else {
        throw e;
      }
    }

    // 4. Add index on tier
    try {
      await conn.execute(
        `ALTER TABLE posts
          ADD INDEX idx_tier (tier)`
      );
      console.log('✅ idx_tier index added');
    } catch (e) {
      if (e.code === 'ER_DUP_KEYNAME') {
        console.log('⚠️  idx_tier already exists, skipping');
      } else {
        throw e;
      }
    }

    // 5. Add composite index on tier + status
    try {
      await conn.execute(
        `ALTER TABLE posts
          ADD INDEX idx_tier_status (tier, status)`
      );
      console.log('✅ idx_tier_status index added');
    } catch (e) {
      if (e.code === 'ER_DUP_KEYNAME') {
        console.log('⚠️  idx_tier_status already exists, skipping');
      } else {
        throw e;
      }
    }

    // 6. Backfill: is_collectible=1 AND status=published → collection
    const [collectionResult] = await conn.execute(
      `UPDATE posts SET tier = 'collection'
       WHERE is_collectible = 1 AND status = 'published'`
    );
    console.log(`✅ Backfill collection: ${collectionResult.affectedRows} rows updated`);

    // 7. Backfill: is_collectible=0 AND status=published → open
    const [openResult] = await conn.execute(
      `UPDATE posts SET tier = 'open'
       WHERE is_collectible = 0 AND status = 'published'`
    );
    console.log(`✅ Backfill open: ${openResult.affectedRows} rows updated`);

    // 8. deleted/quarantined → draft (DEFAULT 'draft'이므로 이미 처리됨)
    console.log('✅ Backfill draft: handled by DEFAULT value (status != published)');

    // 9. 백필 결과 확인
    const [tierCounts] = await conn.execute(
      `SELECT tier, COUNT(*) AS count FROM posts GROUP BY tier ORDER BY tier`
    );
    console.log('\n📊 Backfill result:');
    console.log('tier              | count');
    console.log('------------------|------');
    for (const row of tierCounts) {
      console.log(`${row.tier.padEnd(18)}| ${row.count}`);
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
