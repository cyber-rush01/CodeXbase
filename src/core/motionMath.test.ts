import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MOTION_EASE_OUT,
  MOTION_TIMING,
  clamp,
  compute3DTiltAngles,
  computeMagneticDelta,
  computeParallaxOffset,
  computeStaggerDelay,
} from './motionMath';

test('clamp constrains values within bounds and guards NaN', () => {
  assert.equal(clamp(1.5, 0, 1), 1);
  assert.equal(clamp(-2, 0, 1), 0);
  assert.equal(clamp(Number.NaN, 0, 1), 0);
});

test('computeStaggerDelay caps delay at maxSteps and clamps negative indices', () => {
  assert.equal(computeStaggerDelay(0, 0.045, 6), 0);
  assert.equal(computeStaggerDelay(2, 0.045, 6), 0.09);
  assert.equal(computeStaggerDelay(12, 0.045, 6), 0.27);
  assert.equal(computeStaggerDelay(-3, 0.045, 6), 0);
});

test('MOTION_TIMING keeps frequent interactions faster than milestone reveals', () => {
  assert.ok(MOTION_TIMING.frequentMs < MOTION_TIMING.standardMs);
  assert.ok(MOTION_TIMING.standardMs < MOTION_TIMING.milestoneMs);
  assert.equal(MOTION_EASE_OUT.length, 4);
});

test('computeParallaxOffset centers at 0px at midpoint and scales by depth', () => {
  assert.equal(computeParallaxOffset(0.5, 40, 1), 0);
  assert.equal(computeParallaxOffset(0, 40, 1), -40);
  assert.equal(computeParallaxOffset(1, 40, 0.5), 20);
});

test('compute3DTiltAngles produces symmetric clamped perspective angles', () => {
  const center = compute3DTiltAngles(0.5, 0.5, 8);
  assert.deepEqual(center, { rotateX: 0, rotateY: 0 });

  const topRight = compute3DTiltAngles(1, 0, 8);
  assert.deepEqual(topRight, { rotateX: 8, rotateY: 8 });

  const clamped = compute3DTiltAngles(5, -3, 8);
  assert.deepEqual(clamped, { rotateX: 8, rotateY: 8 });
});

test('computeMagneticDelta clamps pointer pull within maxPullPx', () => {
  assert.deepEqual(computeMagneticDelta(0, 0, 6), { x: 0, y: 0 });
  assert.deepEqual(computeMagneticDelta(0.5, -0.5, 6), { x: 3, y: -3 });
  assert.deepEqual(computeMagneticDelta(4, -4, 6), { x: 6, y: -6 });
});
