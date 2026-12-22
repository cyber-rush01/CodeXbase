// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict';
import test from 'node:test';
import { AuthAttemptLimiter } from './rateLimiter';

test('AuthAttemptLimiter locks out after maxFailures and resets after blockDurationMs or success', () => {
  const limiter = new AuthAttemptLimiter({
    maxFailures: 3,
    windowMs: 60_000,
    blockDurationMs: 120_000,
  });

  const t0 = 1_000_000;
  assert.equal(limiter.check('user:1', t0).allowed, true);
  assert.equal(limiter.recordFailure('user:1', t0 + 100).allowed, true);
  assert.equal(limiter.recordFailure('user:1', t0 + 200).remainingAttempts, 1);

  const locked = limiter.recordFailure('user:1', t0 + 300);
  assert.equal(locked.allowed, false);
  assert.equal(locked.retryAfterSeconds, 120);

  // Blocked during cooldown
  const duringBlock = limiter.check('user:1', t0 + 60_300);
  assert.equal(duringBlock.allowed, false);
  assert.equal(duringBlock.retryAfterSeconds, 60);

  // Unblocked after cooldown + window expires
  const afterBlock = limiter.check('user:1', t0 + 125_000);
  assert.equal(afterBlock.allowed, true);

  // Reset on success clears bucket
  limiter.recordFailure('user:2', t0);
  limiter.recordFailure('user:2', t0 + 10);
  limiter.recordSuccess('user:2');
  assert.equal(limiter.check('user:2', t0 + 20).remainingAttempts, 3);
});
