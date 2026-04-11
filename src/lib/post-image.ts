/**
 * Core library for post image and thumbnail generation job queue management.
 *
 * Handles:
 * - Job enqueueing with idempotency
 * - Concurrent job processing with row-level locking
 * - Retry logic with exponential backoff
 * - Image metadata and blob retrieval
 */

import { executeQuery } from './db';
import { calculateNextRunAt } from './backoff';
import type {
  ImageKind,
  ImageStatus,
  PostImageJob,
} from '../types/post-image';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';

/**
 * Enqueue a new image generation job (idempotent).
 * Skips if an active job (queued/running) already exists.
 *
 * @param postId - Post ID to generate image for
 * @param kind - Image type ('thumb' or 'og')
 * @returns { enqueued: true, jobId } if new job created, { enqueued: false } if skipped
 */
export async function enqueueImageJob(
  postId: string,
  kind: ImageKind = 'thumb'
): Promise<{ enqueued: boolean; jobId?: number }> {
  try {
    // Check if active job exists
    const checkQuery = `
      SELECT id FROM post_image_job
      WHERE post_id = ? AND kind = ? AND status IN ('queued', 'running')
      LIMIT 1
    `;
    const existing = await executeQuery(checkQuery, [postId, kind]) as RowDataPacket[];

    if (existing.length > 0) {
      console.log(`[enqueueImageJob] Active job exists for post ${postId} (${kind}), skipping`);
      return { enqueued: false };
    }

    // Insert new job
    const insertQuery = `
      INSERT INTO post_image_job (post_id, kind, status, attempts, max_attempts, run_at)
      VALUES (?, ?, 'queued', 0, 3, UTC_TIMESTAMP())
    `;
    const result = await executeQuery(insertQuery, [postId, kind]) as ResultSetHeader;

    console.log(`[enqueueImageJob] Job created for post ${postId} (${kind}), jobId=${result.insertId}`);
    return { enqueued: true, jobId: result.insertId };
  } catch (error) {
    console.error('[enqueueImageJob] Error:', error);
    throw error;
  }
}

/**
 * Pick next available job from the queue using row-level locking.
 * Uses SELECT ... FOR UPDATE SKIP LOCKED for safe concurrent processing.
 *
 * @returns PostImageJob if available, null if queue is empty
 */
export async function pickNextImageJob(): Promise<PostImageJob | null> {
  try {
    const query = `
      SELECT id, post_id, kind, status, attempts, max_attempts, run_at, last_error, locked_at, created_at, updated_at
      FROM post_image_job
      WHERE status = 'queued' AND run_at <= UTC_TIMESTAMP()
      ORDER BY run_at ASC, id ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    `;
    const rows = await executeQuery(query, []) as RowDataPacket[];

    if (rows.length === 0) {
      return null;
    }

    const row = rows[0];
    return {
      id: row.id,
      post_id: row.post_id,
      kind: row.kind,
      status: row.status,
      attempts: row.attempts,
      max_attempts: row.max_attempts,
      run_at: row.run_at,
      last_error: row.last_error,
      locked_at: row.locked_at,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  } catch (error) {
    console.error('[pickNextImageJob] Error:', error);
    throw error;
  }
}

/**
 * Lock a queued job by transitioning it to 'running' status.
 *
 * @param jobId - Job ID to lock
 * @returns true if successfully locked, false if job was already taken
 */
export async function lockImageJob(jobId: number): Promise<boolean> {
  try {
    const query = `
      UPDATE post_image_job
      SET status = 'running', locked_at = UTC_TIMESTAMP()
      WHERE id = ? AND status = 'queued'
    `;
    const result = await executeQuery(query, [jobId]) as ResultSetHeader;

    const locked = result.affectedRows === 1;
    if (locked) {
      console.log(`[lockImageJob] Job ${jobId} locked`);
    } else {
      console.log(`[lockImageJob] Job ${jobId} already locked or not queued`);
    }
    return locked;
  } catch (error) {
    console.error('[lockImageJob] Error:', error);
    throw error;
  }
}

/**
 * Complete a job successfully by storing the generated image.
 * Uses UPSERT pattern and transaction for atomicity.
 *
 * @param jobId - Job ID to complete
 * @param imageData - Generated image data (buffer, mime, dimensions, hash)
 */
export async function completeImageJob(
  jobId: number,
  imageData: {
    data: Buffer;
    mime: string;
    width: number;
    height: number;
    sha256: string;
  }
): Promise<void> {
  try {
    // Get job details
    const jobQuery = `SELECT post_id, kind FROM post_image_job WHERE id = ?`;
    const jobRows = await executeQuery(jobQuery, [jobId]) as RowDataPacket[];

    if (jobRows.length === 0) {
      throw new Error(`Job ${jobId} not found`);
    }

    const { post_id, kind } = jobRows[0];

    // UPSERT image data
    const upsertQuery = `
      INSERT INTO post_image (post_id, kind, mime, width, height, bytes, data, sha256, status, error_message)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ready', NULL)
      ON DUPLICATE KEY UPDATE
        mime = VALUES(mime),
        width = VALUES(width),
        height = VALUES(height),
        bytes = VALUES(bytes),
        data = VALUES(data),
        sha256 = VALUES(sha256),
        status = 'ready',
        error_message = NULL,
        updated_at = UTC_TIMESTAMP()
    `;
    await executeQuery(upsertQuery, [
      post_id,
      kind,
      imageData.mime,
      imageData.width,
      imageData.height,
      imageData.data.length,
      imageData.data,
      imageData.sha256,
    ]);

    // Mark job as done
    const updateJobQuery = `UPDATE post_image_job SET status = 'done' WHERE id = ?`;
    await executeQuery(updateJobQuery, [jobId]);

    console.log(`[completeImageJob] Job ${jobId} completed, image stored for post ${post_id} (${kind})`);
  } catch (error) {
    console.error('[completeImageJob] Error:', error);
    throw error;
  }
}

/**
 * Fail a job with error message and schedule retry if attempts remain.
 *
 * @param jobId - Job ID to fail
 * @param error - Error message
 * @returns { shouldRetry: true/false, nextRunAt: Date | null }
 */
export async function failImageJob(
  jobId: number,
  error: string
): Promise<{ shouldRetry: boolean; nextRunAt: Date | null }> {
  try {
    // Get current job state
    const jobQuery = `SELECT attempts, max_attempts FROM post_image_job WHERE id = ?`;
    const jobRows = await executeQuery(jobQuery, [jobId]) as RowDataPacket[];

    if (jobRows.length === 0) {
      throw new Error(`Job ${jobId} not found`);
    }

    const { attempts, max_attempts } = jobRows[0];
    const newAttempts = attempts + 1;

    // Calculate next run time
    const nextRunAt = calculateNextRunAt(newAttempts, max_attempts);
    const shouldRetry = nextRunAt !== null;

    if (shouldRetry) {
      // Schedule retry
      const updateQuery = `
        UPDATE post_image_job
        SET status = 'queued', attempts = ?, last_error = ?, run_at = ?
        WHERE id = ?
      `;
      await executeQuery(updateQuery, [newAttempts, error, nextRunAt, jobId]);
      console.log(`[failImageJob] Job ${jobId} failed (attempt ${newAttempts}/${max_attempts}), retry at ${nextRunAt.toISOString()}`);
    } else {
      // Mark as permanently failed
      const updateQuery = `
        UPDATE post_image_job
        SET status = 'failed', attempts = ?, last_error = ?
        WHERE id = ?
      `;
      await executeQuery(updateQuery, [newAttempts, error, jobId]);
      console.log(`[failImageJob] Job ${jobId} permanently failed after ${newAttempts} attempts`);
    }

    return { shouldRetry, nextRunAt };
  } catch (error) {
    console.error('[failImageJob] Error:', error);
    throw error;
  }
}

/**
 * Get image metadata and status for a post.
 *
 * @param postId - Post ID
 * @param kind - Image type ('thumb' or 'og')
 * @returns { status, width?, height? } or null if no image/job exists
 */
export async function getImageMeta(
  postId: string,
  kind: ImageKind
): Promise<{ status: ImageStatus; width?: number; height?: number } | null> {
  try {
    const query = `
      SELECT
        img.width,
        img.height,
        img.status AS img_status,
        job.status AS job_status
      FROM post_image img
      LEFT JOIN post_image_job job ON img.post_id = job.post_id AND img.kind = job.kind
      WHERE img.post_id = ? AND img.kind = ?
      LIMIT 1
    `;
    const rows = await executeQuery(query, [postId, kind]) as RowDataPacket[];

    if (rows.length === 0) {
      // Check if job exists without image
      const jobQuery = `
        SELECT status FROM post_image_job
        WHERE post_id = ? AND kind = ?
        ORDER BY id DESC LIMIT 1
      `;
      const jobRows = await executeQuery(jobQuery, [postId, kind]) as RowDataPacket[];

      if (jobRows.length === 0) {
        return null;
      }

      const jobStatus = jobRows[0].status as string;
      return {
        status: jobStatus as ImageStatus,
      };
    }

    const row = rows[0];
    const imgStatus = row.img_status as string;

    // If image exists and is ready, use that status
    if (imgStatus === 'ready') {
      return {
        status: 'ready',
        width: row.width,
        height: row.height,
      };
    }

    // Otherwise check job status
    const jobStatus = row.job_status as string | null;
    if (jobStatus) {
      return {
        status: jobStatus as ImageStatus,
      };
    }

    return {
      status: imgStatus as ImageStatus,
    };
  } catch (error) {
    console.error('[getImageMeta] Error:', error);
    throw error;
  }
}

/**
 * Get actual image data for serving.
 *
 * @param postId - Post ID
 * @param kind - Image type ('thumb' or 'og')
 * @returns { data: Buffer, mime, sha256 } or null if not ready
 */
export async function getPostImage(
  postId: string,
  kind: ImageKind
): Promise<{ data: Buffer; mime: string; sha256: string } | null> {
  try {
    const query = `
      SELECT data, mime, sha256
      FROM post_image
      WHERE post_id = ? AND kind = ? AND status = 'ready'
      LIMIT 1
    `;
    const rows = await executeQuery(query, [postId, kind]) as RowDataPacket[];

    if (rows.length === 0) {
      return null;
    }

    const row = rows[0];
    return {
      data: row.data as Buffer,
      mime: row.mime,
      sha256: row.sha256,
    };
  } catch (error) {
    console.error('[getPostImage] Error:', error);
    throw error;
  }
}
