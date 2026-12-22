import type { RelicDefinition, UnlockedRelic } from './types';

export interface FeaturedRelicOption {
  relic: RelicDefinition;
  unlocked: boolean;
  unlockedAt: string | null;
  timesCast: number;
  isFeatured: boolean;
}

export interface FeaturedRelicState {
  featuredRelic: RelicDefinition | null;
  featuredMeta: UnlockedRelic | null;
  unlockedCount: number;
  totalCount: number;
  options: FeaturedRelicOption[];
}

export type FeaturedRelicValidationResult =
  | { ok: true; normalizedSlug: string | null }
  | { ok: false; reason: 'UNKNOWN_RELIC' | 'RELIC_NOT_UNLOCKED'; message: string };

export function resolveFeaturedRelicState(
  allRelics: readonly RelicDefinition[],
  unlockedRelics: readonly UnlockedRelic[],
  featuredRelicSlug?: string | null,
): FeaturedRelicState {
  const ownedBySlug = new Map<string, UnlockedRelic>();
  for (const entry of unlockedRelics) {
    ownedBySlug.set(entry.slug, entry);
  }

  const normalizedRequested =
    typeof featuredRelicSlug === 'string' && featuredRelicSlug.trim().length > 0
      ? featuredRelicSlug.trim()
      : null;

  const validFeaturedDef =
    normalizedRequested && ownedBySlug.has(normalizedRequested)
      ? allRelics.find((r) => r.slug === normalizedRequested) ?? null
      : null;

  const featuredMeta = validFeaturedDef ? ownedBySlug.get(validFeaturedDef.slug) ?? null : null;

  const options: FeaturedRelicOption[] = allRelics.map((relic) => {
    const owned = ownedBySlug.get(relic.slug);
    return {
      relic,
      unlocked: Boolean(owned),
      unlockedAt: owned?.unlockedAt ?? null,
      timesCast: owned?.timesCast ?? 0,
      isFeatured: Boolean(validFeaturedDef && validFeaturedDef.slug === relic.slug),
    };
  });

  return {
    featuredRelic: validFeaturedDef,
    featuredMeta,
    unlockedCount: options.filter((opt) => opt.unlocked).length,
    totalCount: allRelics.length,
    options,
  };
}

export function validateFeaturedRelicSelection(
  requestedSlug: string | null | undefined,
  allRelics: readonly RelicDefinition[],
  unlockedRelics: readonly UnlockedRelic[],
): FeaturedRelicValidationResult {
  if (requestedSlug === null || requestedSlug === undefined) {
    return { ok: true, normalizedSlug: null };
  }

  const trimmed = requestedSlug.trim();
  if (trimmed.length === 0) {
    return { ok: true, normalizedSlug: null };
  }

  const relicDef = allRelics.find((r) => r.slug === trimmed);
  if (!relicDef) {
    return {
      ok: false,
      reason: 'UNKNOWN_RELIC',
      message: `Unknown Relic "${trimmed}".`,
    };
  }

  const isOwned = unlockedRelics.some((u) => u.slug === relicDef.slug);
  if (!isOwned) {
    return {
      ok: false,
      reason: 'RELIC_NOT_UNLOCKED',
      message: `Unlock ${relicDef.name} before featuring it on your profile.`,
    };
  }

  return { ok: true, normalizedSlug: relicDef.slug };
}
