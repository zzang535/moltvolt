/**
 * Thumbnail Generation Worker
 *
 * Polls job queue, processes thumbnail generation jobs, and handles retries.
 * Designed for deployment as a standalone background service.
 *
 * Features:
 * - 1-second polling interval (configurable via IMAGE_WORKER_POLL_MS)
 * - Row-level locking with FOR UPDATE SKIP LOCKED
 * - Exponential backoff retry logic
 * - Graceful shutdown on SIGTERM/SIGINT
 * - Stale job recovery on startup
 */

// Load environment variables
import dotenv from 'dotenv';
const result = dotenv.config({ path: '.env.local' });

if (result.error) {
  console.error('❌ Failed to load .env.local:', result.error);
} else {
  console.log('✅ Environment loaded from .env.local');
}

// Debug: Check DB connection variables
console.log('🔍 DB Config:', {
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USERNAME,
  database: process.env.DB_DATABASE,
  hasPassword: !!process.env.DB_PASSWORD
});

import { executeQuery, closeDB } from '../src/lib/db.ts';
import {
  pickNextImageJob,
  lockImageJob,
  completeImageJob,
  failImageJob,
} from '../src/lib/post-image.ts';
import { captureThumbForPost } from '../src/lib/capture/index.ts';

const POLL_INTERVAL_MS = parseInt(process.env.IMAGE_WORKER_POLL_MS || '1000', 10);
const STALE_TIMEOUT_MINUTES = 5;

let isShuttingDown = false;

/**
 * Fetch post with all payload data for rendering
 * @param {string} postId - Post ID
 * @returns {Promise<{renderModel: string, payload: object} | null>}
 */
async function fetchPostWithPayload(postId) {
  try {
    const query = `
      SELECT
        p.id,
        p.render_model,
        p.title,
        p.author,
        svg.svg_raw,
        svg.svg_sanitized,
        svg.svg_hash,
        svg.width AS svg_width,
        svg.height AS svg_height,
        svg.params_json AS svg_params,
        canvas.js_code AS canvas_code,
        canvas.canvas_width AS canvas_width,
        canvas.canvas_height AS canvas_height,
        canvas.params_json AS canvas_params,
        canvas.code_hash AS canvas_hash,
        three.js_code AS three_code,
        three.renderer_opts_json AS three_renderer_opts,
        three.params_json AS three_params,
        three.assets_json AS three_assets,
        three.code_hash AS three_hash,
        shader.fragment_code,
        shader.vertex_code,
        shader.uniforms_json AS uniforms,
        shader.shader_hash,
        shader.runtime
      FROM posts p
      LEFT JOIN post_svg svg ON p.id = svg.post_id
      LEFT JOIN post_canvas canvas ON p.id = canvas.post_id
      LEFT JOIN post_three three ON p.id = three.post_id
      LEFT JOIN post_shader shader ON p.id = shader.post_id
      WHERE p.id = ?
      LIMIT 1
    `;

    const rows = await executeQuery(query, [postId]);

    if (rows.length === 0) {
      console.error(`❌ Post ${postId} not found`);
      return null;
    }

    const row = rows[0];
    const renderModel = row.render_model;

    let payload = null;

    switch (renderModel) {
      case 'svg':
        payload = {
          svg_raw: row.svg_raw,
          svg_sanitized: row.svg_sanitized,
          svg_hash: row.svg_hash,
          width: row.svg_width,
          height: row.svg_height,
          params: row.svg_params,
        };
        break;

      case 'canvas':
        payload = {
          js_code: row.canvas_code,
          width: row.canvas_width,
          height: row.canvas_height,
          params: row.canvas_params,
          code_hash: row.canvas_hash,
        };
        break;

      case 'three':
        payload = {
          js_code: row.three_code,
          renderer_opts: row.three_renderer_opts,
          params: row.three_params,
          assets: row.three_assets,
          code_hash: row.three_hash,
        };
        break;

      case 'shader':
        payload = {
          fragment_code: row.fragment_code,
          vertex_code: row.vertex_code,
          uniforms: row.uniforms,
          shader_hash: row.shader_hash,
          runtime: row.runtime,
        };
        break;

      default:
        console.error(`❌ Unknown render_model: ${renderModel}`);
        return null;
    }

    return { renderModel, payload };
  } catch (error) {
    console.error('❌ Error fetching post with payload:', error);
    throw error;
  }
}

/**
 * Release stale jobs that have been stuck in 'running' state
 * Jobs older than STALE_TIMEOUT_MINUTES are reset to 'queued'
 */
async function releaseStaleJobs() {
  try {
    const query = `
      UPDATE post_image_job
      SET status = 'queued', locked_at = NULL
      WHERE status = 'running'
        AND locked_at < DATE_SUB(NOW(), INTERVAL ? MINUTE)
    `;
    const result = await executeQuery(query, [STALE_TIMEOUT_MINUTES]);

    if (result.affectedRows > 0) {
      console.log(`⚠️  Released ${result.affectedRows} stale job(s)`);
    }
  } catch (error) {
    console.error('❌ Error releasing stale jobs:', error);
  }
}

/**
 * Process a single job: fetch post data, generate thumbnail, complete or fail
 * @param {object} job - Job object from pickNextImageJob
 */
async function processJob(job) {
  const { id: jobId, post_id: postId, kind } = job;

  console.log(`🔄 Processing job ${jobId} for post ${postId} (${kind})`);

  try {
    // 1. Fetch post with payload
    const postData = await fetchPostWithPayload(postId);

    if (!postData) {
      await failImageJob(jobId, `Post ${postId} not found or invalid`);
      return;
    }

    const { renderModel, payload } = postData;

    // 2. Generate thumbnail
    console.log(`📸 Capturing ${kind} for ${renderModel} post ${postId}...`);

    const captureResult = await captureThumbForPost(
      postId,
      renderModel,
      payload,
      { width: 512, height: 512, quality: 80, timeout: 8000 }
    );

    // 3. Complete job with image data
    await completeImageJob(jobId, {
      data: captureResult.data,
      mime: captureResult.mime,
      width: captureResult.width,
      height: captureResult.height,
      sha256: captureResult.sha256,
    });

    console.log(`✅ Job ${jobId} completed successfully`);
  } catch (error) {
    console.error(`❌ Job ${jobId} failed:`, error);

    const errorMessage = error instanceof Error ? error.message : String(error);

    // Fail job and schedule retry if possible
    const result = await failImageJob(jobId, errorMessage);

    if (result.shouldRetry) {
      console.log(`🔁 Job ${jobId} will retry at ${result.nextRunAt?.toISOString()}`);
    } else {
      console.log(`❌ Job ${jobId} permanently failed after max attempts`);
    }
  }
}

/**
 * Main worker loop: poll for jobs and process them
 */
async function workerLoop() {
  console.log(`🚀 Worker started (polling every ${POLL_INTERVAL_MS}ms)`);

  while (!isShuttingDown) {
    try {
      // Pick next available job
      const job = await pickNextImageJob();

      if (!job) {
        // No jobs available, wait before next poll
        await sleep(POLL_INTERVAL_MS);
        continue;
      }

      // Lock job for processing
      const locked = await lockImageJob(job.id);

      if (!locked) {
        // Another worker grabbed it, continue polling
        continue;
      }

      // Process the job
      await processJob(job);
    } catch (error) {
      // Log error but don't crash - worker should keep running
      console.error('❌ Worker loop error:', error);
      await sleep(POLL_INTERVAL_MS);
    }
  }

  console.log('🛑 Worker loop ended');
}

/**
 * Graceful shutdown handler
 * @param {string} signal - Signal name (SIGTERM, SIGINT)
 */
async function shutdown(signal) {
  console.log(`\n⚠️  Received ${signal}, shutting down gracefully...`);

  isShuttingDown = true;

  // TODO: Close browser instance when browser-capture.ts is implemented
  // await closeBrowser();

  try {
    await closeDB();
  } catch (error) {
    console.error('❌ Error closing database:', error);
  }

  console.log('✅ Shutdown complete');
  process.exit(0);
}

/**
 * Sleep helper
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Register shutdown handlers
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Start worker
(async () => {
  try {
    console.log('🔧 Releasing stale jobs...');
    await releaseStaleJobs();

    console.log('🚀 Starting worker loop...');
    await workerLoop();
  } catch (error) {
    console.error('❌ Fatal worker error:', error);
    process.exit(1);
  }
})();
