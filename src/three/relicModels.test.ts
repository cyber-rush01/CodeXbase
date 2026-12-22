import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createRelicMaterials } from './materials';
import { buildRelicAssembly, type RelicSlug } from './relicModels';

test('buildRelicAssembly constructs multi-part sculpted Three.js assemblies for all 3 relics', () => {
  const dummyBump = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  const mats = createRelicMaterials(true, dummyBump);

  const slugs: RelicSlug[] = ['storm-core', 'tide-prism', 'ember-gear'];
  for (const slug of slugs) {
    const assembly = buildRelicAssembly(slug, mats);
    assert.equal(assembly.slug, slug);
    assert.ok(assembly.parts.length >= 6, `${slug} should have at least 6 composite parts`);
    assert.ok(assembly.group.children.length >= 6, `${slug} group should contain sculpted meshes`);
    assert.ok(
      assembly.parts.some((p) => p.spinAxis && (p.spinSpeed ?? 0) !== 0),
      `${slug} should expose kinetic sub-parts with spinAxis and spinSpeed`,
    );
    assert.ok(
      assembly.parts.every((p) => p.baseRot instanceof THREE.Euler),
      `${slug} parts should record initial baseRot`,
    );
    assembly.dispose();
  }

  mats.applyFinishPreset('cobalt');
  mats.applyFinishPreset('solar');
  mats.applyFinishPreset('obsidian');
  mats.applyFinishPreset('originkit');
  mats.setGlowIntensity(50);
  const lowGlow = mats.emberCoreGlowMat.emissiveIntensity;
  mats.setGlowIntensity(140);
  assert.ok(mats.emberCoreGlowMat.emissiveIntensity > lowGlow);
  assert.ok(mats.emberCoreGlowMat.emissiveIntensity > 1.5);

  const prePulse = mats.stormCoreGlowMat.emissiveIntensity;
  mats.setPulseBoost(1.0);
  assert.ok(mats.stormCoreGlowMat.emissiveIntensity > prePulse);
  mats.setPulseBoost(0);
  assert.equal(mats.stormCoreGlowMat.emissiveIntensity, prePulse);

  mats.dispose();
  dummyBump.dispose();
});
