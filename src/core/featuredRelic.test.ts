import assert from 'node:assert/strict';
import test from 'node:test';
import { MVP_RELICS } from './curriculumData';
import {
  resolveFeaturedRelicState,
  validateFeaturedRelicSelection,
} from './featuredRelic';
import type { UnlockedRelic } from './types';

test('resolveFeaturedRelicState handles locked accounts, valid featured selection, and stale locked slugs', () => {
  const emptyState = resolveFeaturedRelicState(MVP_RELICS, [], null);
  assert.equal(emptyState.featuredRelic, null);
  assert.equal(emptyState.featuredMeta, null);
  assert.equal(emptyState.unlockedCount, 0);
  assert.equal(emptyState.totalCount, MVP_RELICS.length);
  assert.ok(emptyState.options.every((opt) => !opt.unlocked && !opt.isFeatured));

  const owned: UnlockedRelic[] = [
    { slug: 'storm-core', unlockedAt: '2026-11-27T10:00:00.000Z', timesCast: 2 },
    { slug: 'ember-gear', unlockedAt: '2026-11-27T11:00:00.000Z', timesCast: 1 },
  ];

  // Valid unlocked slug becomes featured
  const selected = resolveFeaturedRelicState(MVP_RELICS, owned, 'ember-gear');
  assert.equal(selected.featuredRelic?.slug, 'ember-gear');
  assert.equal(selected.featuredMeta?.timesCast, 1);
  assert.equal(selected.unlockedCount, 2);
  assert.equal(selected.options.find((o) => o.relic.slug === 'ember-gear')?.isFeatured, true);
  assert.equal(selected.options.find((o) => o.relic.slug === 'storm-core')?.isFeatured, false);

  // Unowned slug (tide-prism) must NOT resolve as featured
  const invalidSelected = resolveFeaturedRelicState(MVP_RELICS, owned, 'tide-prism');
  assert.equal(invalidSelected.featuredRelic, null);
  assert.equal(invalidSelected.featuredMeta, null);
  assert.ok(invalidSelected.options.every((opt) => !opt.isFeatured));
});

test('validateFeaturedRelicSelection enforces ownership and supports clearing selection', () => {
  const owned: UnlockedRelic[] = [
    { slug: 'storm-core', unlockedAt: '2026-11-27T10:00:00.000Z', timesCast: 0 },
  ];

  assert.deepEqual(validateFeaturedRelicSelection(null, MVP_RELICS, owned), {
    ok: true,
    normalizedSlug: null,
  });
  assert.deepEqual(validateFeaturedRelicSelection('   ', MVP_RELICS, owned), {
    ok: true,
    normalizedSlug: null,
  });

  assert.deepEqual(validateFeaturedRelicSelection('storm-core', MVP_RELICS, owned), {
    ok: true,
    normalizedSlug: 'storm-core',
  });

  const lockedAttempt = validateFeaturedRelicSelection('tide-prism', MVP_RELICS, owned);
  assert.equal(lockedAttempt.ok, false);
  if (!lockedAttempt.ok) {
    assert.equal(lockedAttempt.reason, 'RELIC_NOT_UNLOCKED');
  }

  const unknownAttempt = validateFeaturedRelicSelection('fake-relic', MVP_RELICS, owned);
  assert.equal(unknownAttempt.ok, false);
  if (!unknownAttempt.ok) {
    assert.equal(unknownAttempt.reason, 'UNKNOWN_RELIC');
  }
});
