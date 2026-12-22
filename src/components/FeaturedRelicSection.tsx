import { CheckCircle2, Lock, Sparkles, Trophy, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MVP_RELICS } from '../core/curriculumData';
import { resolveFeaturedRelicState } from '../core/featuredRelic';
import type { LearnerStateSnapshot } from '../core/types';
import { api } from './api';
import { AnimatedRevealCard, InlineSpinner, ScrollRevealSection } from './MotionPrimitives';
import { RelicImage } from './RelicImage';
import type { AppTab } from './TopNav';

interface FeaturedRelicSectionProps {
  learner: LearnerStateSnapshot;
  onLearnerUpdated: (next: LearnerStateSnapshot) => void;
  onNavigateTab: (tab: AppTab) => void;
}

export function FeaturedRelicSection({
  learner,
  onLearnerUpdated,
  onNavigateTab,
}: FeaturedRelicSectionProps) {
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const featuredState = useMemo(
    () =>
      resolveFeaturedRelicState(
        MVP_RELICS,
        learner.unlockedRelics,
        learner.featuredRelicSlug,
      ),
    [learner.unlockedRelics, learner.featuredRelicSlug],
  );

  const handleSelectFeatured = async (slug: string | null, relicName?: string) => {
    setSavingSlug(slug ?? '__clear__');
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await api.setFeaturedRelic(slug);
      onLearnerUpdated(res.snapshot);
      setStatusMessage(
        slug && relicName
          ? `${relicName} is now featured prominently on your profile.`
          : 'Featured Relic cleared from your profile.',
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to update your Featured Relic.',
      );
    } finally {
      setSavingSlug(null);
    }
  };

  return (
    <ScrollRevealSection delay={0.03}>
      <section
        id="featured-relic-selector"
        aria-labelledby="featured-relic-heading"
        data-testid="featured-relic-section"
        className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3.5 dark:border-[#3F5859]/60">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <Sparkles
              className="mt-0.5 sm:mt-0 h-4 w-4 shrink-0 text-[#D11936] dark:text-[#E84366]"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2
                id="featured-relic-heading"
                className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100"
              >
                Featured Relic
              </h2>
              <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                Choose one of your unlocked Relics to display prominently on your profile.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-xs font-semibold text-zinc-800 tabular-nums dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200">
              {featuredState.unlockedCount} / {featuredState.totalCount} Unlocked
            </span>
            {featuredState.featuredRelic && (
              <button
                type="button"
                disabled={savingSlug !== null}
                onClick={() => handleSelectFeatured(null)}
                aria-label="Clear featured relic"
                className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#C8D5D6] dark:hover:bg-[#182528] cursor-pointer disabled:opacity-50"
              >
                {savingSlug === '__clear__' ? <InlineSpinner /> : <X className="h-3.5 w-3.5" />}
                Clear Featured
              </button>
            )}
          </div>
        </div>

        {statusMessage && (
          <p
            role="status"
            className="mt-3 text-xs font-medium text-[#059669] dark:text-emerald-400"
          >
            {statusMessage}
          </p>
        )}
        {errorMessage && (
          <p
            role="alert"
            className="mt-3 text-xs font-medium text-red-600 dark:text-red-400"
          >
            {errorMessage}
          </p>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {featuredState.options.map((option, idx) => {
            const { relic, unlocked, isFeatured } = option;
            const isSavingThis = savingSlug === relic.slug;
            return (
              <AnimatedRevealCard key={relic.slug} index={idx}>
                <div
                  data-testid={`featured-relic-option-${relic.slug}`}
                  data-featured={isFeatured ? 'true' : 'false'}
                  className={`flex h-full flex-col justify-between rounded-xl border p-4 transition-colors ${
                    isFeatured
                      ? 'border-[#D11936] bg-rose-50/40 dark:border-[#C02042] dark:bg-[#340F15]/80'
                      : unlocked
                        ? 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-[#3F5859]/60 dark:bg-[#10181A] dark:hover:border-[#90A7A8]/70'
                        : 'border-zinc-200/80 bg-zinc-50/60 opacity-80 dark:border-[#3F5859]/60/80 dark:bg-[#0C1315]'
                  }`}
                >
                  <div>
                    <div className="flex items-start gap-3.5">
                      <div className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-zinc-800/60 bg-[#09090B] dark:bg-[#020103] ${!unlocked ? 'opacity-65 grayscale-[35%]' : ''}`}>
                        <RelicImage
                          src={relic.imageUrl}
                          alt={`${relic.name} trophy`}
                          name={relic.name}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-[#D11936] dark:text-[#E84366]">
                            {relic.rarity} · Tier {relic.tier}
                          </span>
                          {isFeatured ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#D11936] dark:text-[#E84366]">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Featured
                            </span>
                          ) : unlocked ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#059669] dark:text-emerald-400">
                              <Trophy className="h-3 w-3" aria-hidden="true" />
                              Unlocked
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-zinc-500 dark:text-[#90A7A8]">
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              Locked
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
                          {relic.name}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-zinc-600 dark:text-[#90A7A8]">
                          Bonus: {relic.skillName}
                        </p>
                      </div>
                    </div>

                    <p className="mt-3 text-xs leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
                      {unlocked ? relic.lore : relic.unlockRequirement}
                    </p>
                  </div>

                  <div className="mt-4 border-t border-zinc-200/70 pt-3 dark:border-[#3F5859]/60">
                    {isFeatured ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#D11936] dark:text-[#E84366]">
                          Shown on your profile
                        </span>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('relics')}
                          className="text-xs font-semibold text-zinc-700 hover:text-zinc-950 dark:text-[#C8D5D6] dark:hover:text-white cursor-pointer"
                        >
                          View 3D
                        </button>
                      </div>
                    ) : unlocked ? (
                      <button
                        type="button"
                        disabled={savingSlug !== null}
                        onClick={() => handleSelectFeatured(relic.slug, relic.name)}
                        aria-label={`Set ${relic.name} as featured relic`}
                        className="tactile-press inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91530] dark:hover:bg-[#90132F] cursor-pointer disabled:opacity-50"
                      >
                        {isSavingThis && <InlineSpinner />}
                        {isSavingThis ? 'Updating...' : 'Feature on Profile'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('boss')}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:bg-[#182528] cursor-pointer"
                      >
                        <Lock className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                        Win in Final Tests
                      </button>
                    )}
                  </div>
                </div>
              </AnimatedRevealCard>
            );
          })}
        </div>
      </section>
    </ScrollRevealSection>
  );
}
