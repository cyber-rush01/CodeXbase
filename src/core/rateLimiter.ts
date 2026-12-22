// SPDX-License-Identifier: Apache-2.0

export interface RateLimitCheckResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remainingAttempts: number;
}

interface AttemptBucket {
  failures: number[];
  blockedUntilMs: number;
}

export interface AuthAttemptLimiterOptions {
  maxFailures?: number;
  windowMs?: number;
  blockDurationMs?: number;
  maxBuckets?: number;
}

export class AuthAttemptLimiter {
  private readonly maxFailures: number;
  private readonly windowMs: number;
  private readonly blockDurationMs: number;
  private readonly maxBuckets: number;
  private readonly buckets = new Map<string, AttemptBucket>();

  constructor(options: AuthAttemptLimiterOptions = {}) {
    this.maxFailures = Math.max(1, options.maxFailures ?? 5);
    this.windowMs = Math.max(1000, options.windowMs ?? 15 * 60 * 1000);
    this.blockDurationMs = Math.max(1000, options.blockDurationMs ?? 15 * 60 * 1000);
    this.maxBuckets = Math.max(100, options.maxBuckets ?? 5000);
  }

  private pruneExpired(nowMs: number) {
    if (this.buckets.size < this.maxBuckets) {
      return;
    }
    const cutoff = nowMs - this.windowMs;
    for (const [key, bucket] of this.buckets.entries()) {
      const recent = bucket.failures.filter((ts) => ts > cutoff);
      if (recent.length === 0 && bucket.blockedUntilMs <= nowMs) {
        this.buckets.delete(key);
      } else {
        bucket.failures = recent;
      }
    }
  }

  public check(key: string, nowMs = Date.now()): RateLimitCheckResult {
    const bucket = this.buckets.get(key);
    if (!bucket) {
      return {
        allowed: true,
        retryAfterSeconds: 0,
        remainingAttempts: this.maxFailures,
      };
    }

    if (bucket.blockedUntilMs > nowMs) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((bucket.blockedUntilMs - nowMs) / 1000)),
        remainingAttempts: 0,
      };
    }

    const cutoff = nowMs - this.windowMs;
    bucket.failures = bucket.failures.filter((ts) => ts > cutoff);
    if (bucket.failures.length === 0) {
      this.buckets.delete(key);
      return {
        allowed: true,
        retryAfterSeconds: 0,
        remainingAttempts: this.maxFailures,
      };
    }

    return {
      allowed: true,
      retryAfterSeconds: 0,
      remainingAttempts: Math.max(0, this.maxFailures - bucket.failures.length),
    };
  }

  public recordFailure(key: string, nowMs = Date.now()): RateLimitCheckResult {
    this.pruneExpired(nowMs);
    const cutoff = nowMs - this.windowMs;
    const bucket = this.buckets.get(key) ?? { failures: [], blockedUntilMs: 0 };
    bucket.failures = bucket.failures.filter((ts) => ts > cutoff);
    bucket.failures.push(nowMs);

    if (bucket.failures.length >= this.maxFailures) {
      bucket.blockedUntilMs = nowMs + this.blockDurationMs;
      this.buckets.set(key, bucket);
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil(this.blockDurationMs / 1000)),
        remainingAttempts: 0,
      };
    }

    this.buckets.set(key, bucket);
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remainingAttempts: Math.max(0, this.maxFailures - bucket.failures.length),
    };
  }

  public recordSuccess(key: string) {
    this.buckets.delete(key);
  }
}
