import { Box, CheckCircle2, Lock, Maximize2, Shield } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { MOTION_EASE_OUT, computeStaggerDelay } from '../core/motionMath';
import type { RelicAuditEntry, RelicDefinition, UnlockedRelic } from '../core/types';
import type { GlassCubeFinishPreset, RelicSlug } from '../three/glassCubePresets';
import { api } from './api';
import {
  CodeXShimmerSkeleton,
  ScrambleText,
  ScrollRevealSection,
  SpotlightCard,
  TiltRelicFrame,
} from './MotionPrimitives';
import { RelicImage } from './RelicImage';
import { RelicInspectionModal } from './RelicInspectionModal';
import { RelicThreeCanvas } from './RelicThreeCanvas';
import { RelicThreeStage } from './RelicThreeStage';

interface RelicVaultViewProps {
  onGoToBoss: () => void;
}

export function RelicVaultView({ onGoToBoss }: RelicVaultViewProps) {
  const reducedMotion = useReducedMotion();
  const [relics, setRelics] = useState<RelicDefinition[]>([]);
  const [unlocked, setUnlocked] = useState<UnlockedRelic[]>([]);
  const [auditLedger, setAuditLedger] = useState<RelicAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSlug, setActiveSlug] = useState<RelicSlug>('storm-core');
  const [inspectedSlug, setInspectedSlug] = useState<RelicSlug | null>(null);
  const [cardFinishes, setCardFinishes] = useState<Record<string, GlassCubeFinishPreset>>({});
  const stageContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getRelics()
      .then((res) => {
        if (!active) return;
        setRelics(res.relics);
        setUnlocked(res.unlockedRelics);
        setAuditLedger(res.auditLedger);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const unlockedMap = new Map(unlocked.map((u) => [u.slug, u]));
  const ownedSlugs = unlocked.map((u) => u.slug);

  const handleInspectRelic = (slug: RelicSlug) => {
    setActiveSlug(slug);
    setInspectedSlug(slug);
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-10 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-zinc-200 pb-6 dark:border-[#3F5859]/60">
        <div className="max-w-xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#D11936] dark:text-[#E84366]">
            Your Interactive 3D Prizes
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl text-balance dark:text-zinc-100">
            <ScrambleText text="3D Trophy Room" />
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
            Click any 3D trophy below to inspect it up close. Win new trophies by passing Final Tests!
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToBoss}
          className="tactile-press btn-sheen w-full sm:w-auto rounded-lg bg-[#D11936] dark:bg-[#C02042] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#E11D48] cursor-pointer"
        >
          Take a Final Test
        </button>
      </div>

      {loading ? (
        <div>
          <CodeXShimmerSkeleton variant="cards" />
        </div>
      ) : (
        <>
          {relics.length > 0 && (
            <div ref={stageContainerRef}>
              <RelicThreeStage
                relics={relics}
                ownedSlugs={ownedSlugs}
                activeSlug={activeSlug}
                onSelectSlug={setActiveSlug}
                onExpandInspect={handleInspectRelic}
              />
            </div>
          )}

          <div
            aria-label="Relic Collection Grid"
            className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3"
          >
            {relics.map((relic, idx) => {
              const owned = unlockedMap.get(relic.slug);
              const slug = relic.slug as RelicSlug;
              const isInspecting = activeSlug === slug;
              const cardFinish = cardFinishes[slug] ?? 'originkit';
              return (
                <motion.div
                  key={relic.slug}
                  initial={reducedMotion ? false : { opacity: 0, y: 22, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  whileHover={reducedMotion ? undefined : { y: -3 }}
                  transition={{
                    duration: 0.36,
                    delay: reducedMotion ? 0 : computeStaggerDelay(idx, 0.095, 6),
                    ease: MOTION_EASE_OUT,
                  }}
                  className="h-full origin-top"
                >
                  <SpotlightCard
                    accent={owned ? 'emerald' : 'cobalt'}
                    className={`h-full rounded-xl border bg-white p-6 transition-colors dark:bg-[#080D0F] ${
                      isInspecting
                        ? 'border-[#D11936] dark:border-[#C02042]'
                        : 'border-zinc-200 dark:border-[#3F5859]/60'
                    }`}
                  >
                    <article
                      data-testid={
                        owned
                          ? `collected-relic-card-${relic.slug}`
                          : `locked-relic-card-${relic.slug}`
                      }
                      className="flex h-full flex-col justify-between"
                    >
                      <div>
                        {owned ? (
                          <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-zinc-800 bg-[#181F28]">
                            <RelicThreeCanvas
                              compact
                              slug={slug}
                              finish={cardFinish}
                              testId={`collected-relic-cube-${relic.slug}`}
                              onQuickClick={() => handleInspectRelic(slug)}
                              ariaLabel={`Interactive 3D trophy for collected relic ${relic.name}. Click to expand inspection mode.`}
                            />
                            <span className="pointer-events-none absolute top-2.5 left-2.5 rounded border border-zinc-700/80 bg-[#141418]/90 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FB374F]">
                              Live 3D · Click to Zoom
                            </span>
                            <button
                              type="button"
                              onClick={() => handleInspectRelic(slug)}
                              aria-label={`Expand ${relic.name} in inspection mode`}
                              className="absolute top-2.5 right-2.5 rounded border border-zinc-700/80 bg-[#141418]/90 p-1 text-zinc-300 hover:border-[#FB374F]/60 hover:text-white cursor-pointer"
                            >
                              <Maximize2 className="h-3.5 w-3.5" />
                            </button>
                            <span className="pointer-events-none absolute right-2.5 bottom-2.5 rounded border border-zinc-700/80 bg-[#141418]/90 px-2 py-0.5 font-mono text-[10px] tabular-nums text-zinc-300">
                              Drag to Orbit
                            </span>
                          </div>
                        ) : (
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => handleInspectRelic(slug)}
                              aria-label={`Inspect ${relic.name} blueprint and lore`}
                              className="block w-full text-left cursor-pointer"
                            >
                              <TiltRelicFrame
                                ambientFloat
                                floatPhase={idx * 1.65}
                                className="aspect-square w-full rounded-lg bg-[#181F28]"
                              >
                                <RelicImage
                                  src={relic.imageUrl}
                                  alt={`${relic.name} — locked blueprint preview`}
                                  name={relic.name}
                                />
                              </TiltRelicFrame>
                            </button>
                            <span className="pointer-events-none absolute top-2.5 left-2.5 rounded border border-zinc-700/80 bg-[#141418]/90 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                              Preview 3D
                            </span>
                            <span className="pointer-events-none absolute top-2.5 right-2.5 rounded border border-zinc-700/80 bg-[#141418]/90 p-1 text-zinc-300">
                              <Maximize2 className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        )}

                        {owned && (
                          <div
                            className="mt-2.5 flex items-center justify-between gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] dark:border-[#3F5859]/60 dark:bg-[#10181A]"
                            role="group"
                            aria-label={`${relic.name} finish`}
                          >
                            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#90A7A8]">
                              Finish
                            </span>
                            <div className="flex items-center gap-1">
                              {(
                                [
                                  { id: 'originkit', label: 'Studio' },
                                  { id: 'cobalt', label: 'Cobalt' },
                                  { id: 'solar', label: 'Solar' },
                                  { id: 'obsidian', label: 'Obsidian' },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    setCardFinishes((prev) => ({ ...prev, [slug]: opt.id }))
                                  }
                                  className={`rounded px-1.5 py-0.5 font-medium transition-colors cursor-pointer ${
                                    cardFinish === opt.id
                                      ? 'bg-[#D11936] dark:bg-[#C02042] text-white'
                                      : 'text-zinc-600 hover:bg-zinc-200 dark:text-[#C8D5D6] dark:hover:bg-[#182528]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="mt-4 flex items-center justify-between text-xs">
                          <span className="text-zinc-500 dark:text-[#90A7A8]">
                            {relic.rarity} · Trophy #{relic.tier}
                          </span>
                          {owned ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#059669] dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Unlocked
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-medium text-zinc-500 dark:text-[#90A7A8]">
                              <Lock className="h-3.5 w-3.5" />
                              Locked
                            </span>
                          )}
                        </div>

                        <h2 className="mt-1.5 font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                          <ScrambleText text={relic.name} durationMs={320} />
                        </h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
                          {relic.lore}
                        </p>

                        <div className="mt-4 border-t border-zinc-100 pt-3 dark:border-[#3F5859]/60">
                          <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-100">
                            Lesson Bonus: {relic.skillName}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
                            {relic.skillDescription}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3 text-xs text-zinc-500 tabular-nums dark:border-[#3F5859]/60 dark:text-[#90A7A8]">
                        <span>
                          {owned
                            ? `Won on ${new Date(owned.unlockedAt).toLocaleDateString()} · Hints used: ${owned.timesCast}`
                            : relic.unlockRequirement}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleInspectRelic(relic.slug as RelicSlug)}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                            isInspecting
                              ? 'bg-[#D11936] dark:bg-[#C02042] text-white'
                              : 'border border-zinc-200 bg-zinc-50 text-zinc-800 hover:bg-zinc-100 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:bg-[#182528]'
                          }`}
                        >
                          <Box className="h-3 w-3" aria-hidden="true" />
                          {isInspecting ? 'Inspecting 3D' : 'Inspect 3D'}
                        </button>
                      </div>
                    </article>
                  </SpotlightCard>
                </motion.div>
              );
            })}
          </div>

          {/* Trophy History Ledger */}
          <ScrollRevealSection>
            <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
            <div className="flex items-center gap-2 border-b border-zinc-100 pb-3 dark:border-[#3F5859]/60">
              <Shield className="h-4 w-4 text-[#D11936] dark:text-[#E84366]" />
              <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                Your Trophy History
              </h2>
            </div>

            {auditLedger.length === 0 ? (
              <p className="mt-4 text-sm text-zinc-600 dark:text-[#90A7A8]">
                No 3D trophies unlocked yet. Pass a 3-question Final Test to win your first trophy!
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500 dark:border-[#3F5859]/60 dark:text-[#90A7A8]">
                      <th className="py-2 pr-4 font-medium">Trophy</th>
                      <th className="py-2 pr-4 font-medium">Test ID</th>
                      <th className="py-2 pr-4 font-medium">Won At</th>
                      <th className="py-2 font-medium">Verification Code</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 font-mono tabular-nums text-zinc-700 dark:divide-[#3F5859]/45 dark:text-[#C8D5D6]">
                    {auditLedger.map((entry, idx) => (
                      <motion.tr
                        key={entry.id}
                        initial={reducedMotion ? false : { opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          duration: 0.28,
                          delay: reducedMotion ? 0 : computeStaggerDelay(idx, 0.055, 8),
                          ease: MOTION_EASE_OUT,
                        }}
                      >
                        <td className="py-2.5 pr-4 font-sans font-semibold text-zinc-950 dark:text-zinc-100">
                          {entry.relicName}
                        </td>
                        <td className="py-2.5 pr-4">{entry.bossSessionId.slice(0, 12)}...</td>
                        <td className="py-2.5 pr-4">
                          {new Date(entry.mintedAt).toLocaleTimeString()}
                        </td>
                        <td
                          title={entry.auditHash}
                          className="py-2.5 text-zinc-600 dark:text-[#90A7A8]"
                        >
                          {entry.auditHash.slice(0, 16)}...
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            </section>
          </ScrollRevealSection>
        </>
      )}

      <RelicInspectionModal
        relics={relics}
        inspectedSlug={inspectedSlug}
        ownedMap={unlockedMap}
        cardFinishes={cardFinishes}
        onFinishChange={(slug, finish) =>
          setCardFinishes((prev) => ({ ...prev, [slug]: finish }))
        }
        onSelectRelic={(slug) => {
          setActiveSlug(slug);
          setInspectedSlug(slug);
        }}
        onClose={() => setInspectedSlug(null)}
      />
    </div>
  );
}
