import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeGlassCubeMotion,
  parseColorRgb,
  RELIC_EXTENDED_LORE,
  RELIC_GLASS_CUBE_PRESETS,
  type RelicSlug,
  resolveGlassCubeConfig,
  toLinearRgb,
} from './glassCubePresets';

test('RELIC_GLASS_CUBE_PRESETS defines distinct ray-traced glass cube presets for all 3 relics', () => {
  const storm = RELIC_GLASS_CUBE_PRESETS['storm-core'];
  const tide = RELIC_GLASS_CUBE_PRESETS['tide-prism'];
  const ember = RELIC_GLASS_CUBE_PRESETS['ember-gear'];

  assert.equal(storm.colorWarm, '#E0E542');
  assert.equal(storm.colorCool, '#50FF00');
  assert.equal(storm.advanced.hotColor, '#FF0000');
  assert.equal(storm.advanced.rimColor, '#00E3FF');
  assert.equal(storm.advanced.bounces, 5);

  assert.notEqual(tide.colorWarm, storm.colorWarm);
  assert.notEqual(ember.colorWarm, tide.colorWarm);
  assert.notEqual(ember.advanced.seed, tide.advanced.seed);
  assert.notEqual(storm.advanced.noiseScale, tide.advanced.noiseScale);
  assert.notEqual(tide.advanced.noiseScale, ember.advanced.noiseScale);
  assert.notEqual(storm.advanced.veinStrength, ember.advanced.veinStrength);
  assert.notEqual(storm.ior, tide.ior);
  assert.notEqual(tide.dispersion, ember.dispersion);
  assert.equal(storm.relicStyle, 'storm-core');
  assert.equal(tide.relicStyle, 'tide-prism');
  assert.equal(ember.relicStyle, 'ember-gear');
});

test('RELIC_EXTENDED_LORE provides detailed origin, dynamics, and optical dossiers for all relics', () => {
  const slugs: RelicSlug[] = ['storm-core', 'tide-prism', 'ember-gear'];
  for (const slug of slugs) {
    const lore = RELIC_EXTENDED_LORE[slug];
    assert.ok(lore.originTitle.length > 10);
    assert.ok(lore.archivalNote.length > 40);
    assert.ok(lore.coreDynamics.length > 40);
    assert.ok(lore.opticalNotes.length > 30);
  }
});

test('resolveGlassCubeConfig applies finish overrides, angle offsets, dispersion, and clamping', () => {
  const baseStorm = resolveGlassCubeConfig('storm-core');
  const cobaltStorm = resolveGlassCubeConfig('storm-core', {
    finish: 'cobalt',
    dispersion: 140,
    ior: 180,
    angle: 'top',
  });

  assert.equal(cobaltStorm.colorWarm, '#38BDF8');
  assert.equal(cobaltStorm.dispersion, 140);
  assert.equal(cobaltStorm.ior, 180);
  assert.ok(cobaltStorm.advanced.tilt > baseStorm.advanced.tilt);
  assert.ok(cobaltStorm.advanced.phaseY > baseStorm.advanced.phaseY);

  // Clamping guards extreme values
  const clamped = resolveGlassCubeConfig('ember-gear', { dispersion: 999, ior: 10 });
  assert.equal(clamped.dispersion, 200);
  assert.equal(clamped.ior, 105);
});

test('parseColorRgb and toLinearRgb handle 3-digit hex, 6-digit hex, rgb(), and invalid fallbacks', () => {
  assert.deepEqual(parseColorRgb('#FF0000', '#000000'), [1, 0, 0]);
  assert.deepEqual(parseColorRgb('#0f0', '#000000'), [0, 1, 0]);
  const rgb = parseColorRgb('rgb(255, 128, 0)', '#000000');
  assert.equal(rgb[0], 1);
  assert.ok(Math.abs(rgb[1] - 128 / 255) < 1e-6);
  assert.equal(rgb[2], 0);

  // Invalid falls back cleanly
  assert.deepEqual(parseColorRgb('not-a-color', '#0000FF'), [0, 0, 1]);

  const lin = toLinearRgb([1, 0.5, 0]);
  assert.equal(lin[0], 1);
  assert.ok(lin[1] < 0.25 && lin[1] > 0.2);
  assert.equal(lin[2], 0);
});

test('computeGlassCubeMotion drives continuous gentle floating and multi-axis rotation without pedestal clipping', () => {
  const storm = resolveGlassCubeConfig('storm-core');
  const rest = computeGlassCubeMotion(storm, 0);
  assert.equal(rest.floatX, 0);
  assert.equal(rest.floatY, 0);
  assert.equal(rest.floatZ, 0);

  // Sample across a full cycle to verify bounded float & monotonic yaw/roll progression
  let minY = Infinity;
  let maxY = -Infinity;
  let prevYaw = rest.yawRad;
  let prevRoll = rest.rollRad;
  for (let i = 1; i <= 20; i++) {
    const t = i * 0.35;
    const m = computeGlassCubeMotion(storm, t);
    minY = Math.min(minY, m.floatY);
    maxY = Math.max(maxY, m.floatY);
    // Storm spinY is negative (-39), rollSpeed is positive (+9)
    assert.ok(m.yawRad < prevYaw);
    assert.ok(m.rollRad > prevRoll);
    prevYaw = m.yawRad;
    prevRoll = m.rollRad;
  }

  assert.ok(maxY > 0.03 && maxY <= 0.065);
  assert.ok(minY < -0.03 && minY >= -0.065);

  // Speed=0 disables ambient floating & rotation while preserving manual drag offsets
  const paused = computeGlassCubeMotion({ ...storm, speed: 0 }, 4.2, 0.5, -0.25);
  assert.equal(paused.floatX, 0);
  assert.equal(paused.floatY, 0);
  assert.equal(paused.floatZ, 0);
  assert.ok(Math.abs(paused.yawRad - (rest.yawRad + 0.5)) < 1e-6);
  assert.ok(Math.abs(paused.pitchRad - (rest.pitchRad - 0.25)) < 1e-6);
});
