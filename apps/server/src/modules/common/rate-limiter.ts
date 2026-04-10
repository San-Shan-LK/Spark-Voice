interface RateBucket {
  count: number;
  resetAtMs: number;
}

export class InMemoryRateLimiter {
  private readonly buckets = new Map<string, RateBucket>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number
  ) {}

  hit(key: string): { allowed: boolean; retryAfterMs: number } {
    const now = Date.now();
    const current = this.buckets.get(key);
    if (!current || now > current.resetAtMs) {
      this.buckets.set(key, {
        count: 1,
        resetAtMs: now + this.windowMs
      });
      return { allowed: true, retryAfterMs: 0 };
    }

    current.count += 1;
    this.buckets.set(key, current);
    if (current.count <= this.maxRequests) {
      return { allowed: true, retryAfterMs: 0 };
    }

    return { allowed: false, retryAfterMs: current.resetAtMs - now };
  }
}
