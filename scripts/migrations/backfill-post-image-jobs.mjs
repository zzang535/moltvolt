/**
 * post_image backfill / requeue migration runner
 *
 * Applies the runbook in:
 * docs/agent/task-queue-system/items/done/0220-2335-post-image-backfill-and-requeue-migration-instructions.md
 *
 * Usage:
 *   node scripts/backfill-post-image-jobs.mjs            # dry run (no mutations)
 *   node scripts/backfill-post-image-jobs.mjs --apply    # execute mutations
 */

import { createConnection } from 'mysql2/promise';
import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../.env.local') });

const isApply = process.argv.includes('--apply');

async function queryOne(conn, sql, params = []) {
  const [rows] = await conn.execute(sql, params);
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

async function printSummary(conn, label) {
  console.log(`\n=== ${label} ===`);

  const published = await queryOne(
    conn,
    `SELECT COUNT(*) AS published_posts FROM posts WHERE status = 'published'`
  );
  console.log(`published_posts: ${published?.published_posts ?? 0}`);

  const [imageRows] = await conn.execute(
    `
      SELECT
        COALESCE(pi.status, 'missing') AS image_status,
        COUNT(*) AS cnt
      FROM posts p
      LEFT JOIN post_image pi
        ON pi.post_id = p.id AND pi.kind = 'thumb'
      WHERE p.status = 'published'
      GROUP BY COALESCE(pi.status, 'missing')
      ORDER BY image_status
    `
  );
  console.log('image_status distribution:', imageRows);

  const [jobRows] = await conn.execute(
    `
      SELECT status, COUNT(*) AS cnt
      FROM post_image_job
      WHERE kind = 'thumb'
      GROUP BY status
      ORDER BY status
    `
  );
  console.log('job_status distribution:', jobRows);
}

async function runMutations(conn) {
  console.log('\n=== Applying migration actions ===');

  const [staleResult] = await conn.execute(
    `
      UPDATE post_image_job
      SET status = 'queued',
          locked_at = NULL,
          run_at = NOW(),
          last_error = CONCAT('[migration stale reset] ', COALESCE(last_error, ''))
      WHERE kind = 'thumb'
        AND status = 'running'
        AND locked_at IS NOT NULL
        AND locked_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)
    `
  );
  console.log(`stale running reset: ${staleResult.affectedRows}`);

  const [missingResult] = await conn.execute(
    `
      INSERT INTO post_image_job (
        post_id, kind, status, attempts, max_attempts, run_at, locked_at, last_error, created_at, updated_at
      )
      SELECT
        p.id,
        'thumb',
        'queued',
        0,
        3,
        NOW(),
        NULL,
        '[migration missing backfill]',
        NOW(),
        NOW()
      FROM posts p
      LEFT JOIN post_image pi
        ON pi.post_id = p.id
       AND pi.kind = 'thumb'
      LEFT JOIN post_image_job active_job
        ON active_job.post_id = p.id
       AND active_job.kind = 'thumb'
       AND active_job.status IN ('queued', 'running')
      WHERE p.status = 'published'
        AND pi.post_id IS NULL
        AND active_job.id IS NULL
    `
  );
  console.log(`missing backfill enqueue: ${missingResult.affectedRows}`);

  const [failedResult] = await conn.execute(
    `
      INSERT INTO post_image_job (
        post_id, kind, status, attempts, max_attempts, run_at, locked_at, last_error, created_at, updated_at
      )
      SELECT
        f.post_id,
        'thumb',
        'queued',
        0,
        3,
        NOW(),
        NULL,
        '[migration failed requeue]',
        NOW(),
        NOW()
      FROM (
        SELECT j1.post_id, MAX(j1.id) AS latest_job_id
        FROM post_image_job j1
        WHERE j1.kind = 'thumb'
        GROUP BY j1.post_id
      ) lj
      JOIN post_image_job f
        ON f.id = lj.latest_job_id
       AND f.status = 'failed'
      LEFT JOIN post_image_job active_job
        ON active_job.post_id = f.post_id
       AND active_job.kind = 'thumb'
       AND active_job.status IN ('queued', 'running')
      LEFT JOIN post_image pi
        ON pi.post_id = f.post_id
       AND pi.kind = 'thumb'
       AND pi.status = 'ready'
      WHERE active_job.id IS NULL
        AND pi.post_id IS NULL
    `
  );
  console.log(`failed requeue enqueue: ${failedResult.affectedRows}`);
}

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
    console.log(`mode: ${isApply ? 'APPLY' : 'DRY-RUN'}`);

    await printSummary(conn, 'BEFORE');

    if (isApply) {
      await runMutations(conn);
      await printSummary(conn, 'AFTER');
    } else {
      console.log('\nDry-run complete. Re-run with --apply to execute mutations.');
    }
  } catch (err) {
    const msg = err?.code ? `[${err.code}]` : '';
    console.error(`❌ backfill/requeue migration failed ${msg}`, err?.message || '');
    process.exitCode = 1;
  } finally {
    if (conn) await conn.end();
  }
}

main();
