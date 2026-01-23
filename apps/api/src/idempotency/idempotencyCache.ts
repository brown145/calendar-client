interface IdempotencyEntry {
  result: unknown;
  expiresAt: number;
}

export class IdempotencyCache {
  private cache = new Map<string, IdempotencyEntry>();
  private ttlMs: number;

  constructor(ttlMs: number = 24 * 60 * 60 * 1000) {
    // Default: 24 hours
    this.ttlMs = ttlMs;
  }

  /**
   * Get a cached result for an idempotency key
   */
  get(key: string): unknown | null {
    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return entry.result;
  }

  /**
   * Store a result for an idempotency key
   */
  set(key: string, result: unknown): void {
    this.cache.set(key, {
      result,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  /**
   * Check if a key exists and is valid
   */
  has(key: string): boolean {
    return this.get(key) !== null;
  }

  /**
   * Clean up expired entries
   */
  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
      }
    }
  }
}
