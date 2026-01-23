/**
 * Calculate exponential backoff delay
 * @param attemptCount - Number of attempts (0-indexed)
 * @param baseDelayMs - Base delay in milliseconds (default: 1000)
 * @param maxDelayMs - Maximum delay in milliseconds (default: 60000)
 * @returns Delay in milliseconds
 */
export function calculateBackoff(
  attemptCount: number,
  baseDelayMs: number = 1000,
  maxDelayMs: number = 60000
): number {
  const delay = Math.min(baseDelayMs * Math.pow(2, attemptCount), maxDelayMs);
  // Add jitter to prevent thundering herd
  const jitter = Math.random() * 0.3 * delay;
  return Math.floor(delay + jitter);
}

/**
 * Calculate next attempt time
 */
export function calculateNextAttempt(
  attemptCount: number,
  baseDelayMs: number = 1000,
  maxDelayMs: number = 60000
): Date {
  const delayMs = calculateBackoff(attemptCount, baseDelayMs, maxDelayMs);
  return new Date(Date.now() + delayMs);
}
