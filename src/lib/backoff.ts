/**
 * Exponential backoff utility for job retry scheduling.
 *
 * Retry schedule:
 * - Attempt 1: 30 seconds
 * - Attempt 2: 2 minutes (120 seconds)
 * - Attempt 3: 10 minutes (600 seconds)
 * - Attempt 4+: Failed (max attempts exceeded)
 */

/**
 * Calculate next run_at timestamp for a failed job.
 *
 * @param attempts - Current attempt count (1-based)
 * @param maxAttempts - Maximum allowed attempts before giving up (default: 3)
 * @returns Date for next run, or null if max attempts exceeded
 *
 * @example
 * const nextRun = calculateNextRunAt(1); // 30 seconds from now
 * const nextRun = calculateNextRunAt(2); // 120 seconds from now
 * const nextRun = calculateNextRunAt(3); // 600 seconds from now
 * const nextRun = calculateNextRunAt(4); // null (max attempts reached)
 */
export function calculateNextRunAt(attempts: number, maxAttempts: number = 3): Date | null {
  // Validate input
  if (attempts < 1 || !Number.isInteger(attempts)) {
    return null;
  }

  // Check if max attempts exceeded
  if (attempts >= maxAttempts) {
    return null;
  }

  // Backoff delays in milliseconds
  const delayMs: Record<number, number> = {
    1: 30 * 1000,    // 30 seconds
    2: 120 * 1000,   // 2 minutes
    3: 600 * 1000,   // 10 minutes
  };

  const delay = delayMs[attempts];

  // If no delay defined for this attempt, return null (shouldn't happen with maxAttempts=3)
  if (delay === undefined) {
    return null;
  }

  return new Date(Date.now() + delay);
}
