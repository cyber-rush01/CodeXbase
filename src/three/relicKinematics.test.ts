import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PULSE_DURATION_SEC,
  clampExplodeAmount,
  computePartTransform,
  computePulseEnvelope,
} from './relicKinematics';

test('clampExplodeAmount normalizes 0-100 percentages cleanly into [0, 1]', () => {
  assert.equal(clampExplodeAmount(-20), 0);
  assert.equal(clampExplodeAmount(0), 0);
  assert.equal(clampExplodeAmount(50), 0.5);
  assert.equal(clampExplodeAmount(100), 1);
  assert.equal(clampExplodeAmount(220), 1);
  assert.equal(clampExplodeAmount(Number.NaN), 0);
});

test('computePulseEnvelope peaks early and decays smoothly to rest at PULSE_DURATION_SEC', () => {
  const inactiveBefore = computePulseEnvelope(-0.1);
  assert.equal(inactiveBefore.active, false);
  assert.equal(inactiveBefore.spinBoostRadPerSec, 0);
  assert.equal(inactiveBefore.ringOpacity, 0);

  const early = computePulseEnvelope(0.15);
  const mid = computePulseEnvelope(0.55);
  const late = computePulseEnvelope(1.0);
  const ended = computePulseEnvelope(PULSE_DURATION_SEC);

  assert.equal(early.active, true);
  assert.ok(early.spinBoostRadPerSec > mid.spinBoostRadPerSec);
  assert.ok(mid.spinBoostRadPerSec > late.spinBoostRadPerSec);
  assert.ok(early.glowBoost > 0.7);
  assert.ok(late.ringScale > early.ringScale);
  assert.ok(early.ringOpacity > late.ringOpacity);

  assert.equal(ended.active, false);
  assert.equal(ended.spinBoostRadPerSec, 0);
  assert.equal(ended.ringOpacity, 0);
  assert.equal(ended.particleSpeedMul, 1);
});

test('computePartTransform computes exploded displacement and axis rotation accurately', () => {
  const sample = computePartTransform(
    { x: 0.2, y: -0.4, z: 0.1 },
    { x: 0.5, y: 0.8, z: -0.3 },
    0.5,
    'y',
    1.2,
    2.0,
    { x: 0.1, y: 0.3, z: 0 },
  );

  assert.ok(Math.abs(sample.x - 0.45) < 1e-6);
  assert.ok(Math.abs(sample.y - 0.0) < 1e-6);
  assert.ok(Math.abs(sample.z - -0.05) < 1e-6);
  assert.ok(Math.abs(sample.rotX - 0.1) < 1e-6);
  assert.ok(Math.abs(sample.rotY - 2.7) < 1e-6);
  assert.ok(Math.abs(sample.rotZ - 0) < 1e-6);
});
