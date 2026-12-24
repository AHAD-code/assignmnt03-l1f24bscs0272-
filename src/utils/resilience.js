/**
 * Resilience utilities:
 * - Idempotency key generation & deduplication
 * - Exponential backoff retries with jitter
 * - Sliding-window client-side rate limiter
 */

/**
 * Generate a collision-resistant idempotency key for write operations.
 */
export function createIdempotencyKey(prefix = 'op') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Determine if an error is transient and safe to retry.
 * Validation, permission, and rate-limit errors are NOT retried.
 */
export function isTransientError(error) {
  if (!error) return false;
  const code = String(error.code || '').toLowerCase();
  const message = String(error.message || '').toLowerCase();

  const nonRetryableCodes = [
    'permission-denied',
    'unauthenticated',
    'invalid-argument',
    'not-found',
    'already-exists',
    'failed-precondition',
    'rate-limited',
  ];

  if (nonRetryableCodes.some((c) => code.includes(c))) {
    return false;
  }

  return (
    code.includes('unavailable') ||
    code.includes('deadline-exceeded') ||
    code.includes('resource-exhausted') ||
    message.includes('network') ||
    message.includes('timeout') ||
    message.includes('fetch')
  );
}

/**
 * Execute an async operation with exponential backoff and random jitter.
 */
export async function retryWithBackoff(
  operation,
  { maxAttempts = 3, baseDelayMs = 300, shouldRetry = isTransientError, signal } = {}
) {
  let lastError;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (signal?.aborted) {
      throw new DOMException('Operation aborted', 'AbortError');
    }

    try {
      return await operation(attempt);
    } catch (error) {
      lastError = error;
      const canRetry = attempt < maxAttempts && shouldRetry(error);
      if (!canRetry) {
        throw error;
      }

      const exponentialDelay = baseDelayMs * 2 ** (attempt - 1);
      const jitter = Math.floor(Math.random() * 120);
      const waitMs = exponentialDelay + jitter;

      await new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, waitMs);
        if (signal) {
          signal.addEventListener(
            'abort',
            () => {
              clearTimeout(timer);
              reject(new DOMException('Operation aborted', 'AbortError'));
            },
            { once: true }
          );
        }
      });
    }
  }

  throw lastError;
}

/**
 * Sliding-window client-side rate limiter to prevent accidental write bursts.
 */
export class SlidingWindowRateLimiter {
  constructor({ maxRequests = 12, windowMs = 10000 } = {}) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.timestamps = [];
  }

  consume() {
    const now = Date.now();
    this.timestamps = this.timestamps.filter((ts) => now - ts < this.windowMs);

    if (this.timestamps.length >= this.maxRequests) {
      const oldest = this.timestamps[0];
      const retryAfterMs = Math.max(250, this.windowMs - (now - oldest));
      const err = new Error(
        `Too many actions. Please wait ${Math.ceil(retryAfterMs / 1000)}s and try again.`
      );
      err.code = 'rate-limited';
      throw err;
    }

    this.timestamps.push(now);
  }
}
