import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Layers,
  Lock,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { MOTION_EASE_OUT, MOTION_TIMING } from '../core/motionMath';
import type { RelicDefinition, UnlockedRelic } from '../core/types';
import {
  type GlassCubeAnglePreset,
  type GlassCubeFinishPreset,
  RELIC_EXTENDED_LORE,
  RELIC_GLASS_CUBE_PRESETS,
  type RelicSlug,
} from '../three/glassCubePresets';
import { playRelicPulseChime } from '../three/relicAudio';
import { RelicThreeCanvas } from './RelicThreeCanvas';

interface RelicInspectionModalProps {
  relics: RelicDefinition[];
  inspectedSlug: RelicSlug | null;
  ownedMap: Map<string, UnlockedRelic>;
  cardFinishes: Record<string, GlassCubeFinishPreset>;
  onFinishChange: (slug: RelicSlug, finish: GlassCubeFinishPreset) => void;
  onSelectRelic: (slug: RelicSlug) => void;
  onClose: () => void;
}

export function RelicInspectionModal({
  relics,
  inspectedSlug,
  ownedMap,
  cardFinishes,
  onFinishChange,
  onSelectRelic,
  onClose,
}: RelicInspectionModalProps) {
  const reducedMotion = useReducedMotion();
  const [angle, setAngle] = useState<GlassCubeAnglePreset>('hero');
  const [dispersionPct, setDispersionPct] = useState<number>(100);
  const [explodePct, setExplodePct] = useState<number>(0);
  const [autoSpin, setAutoSpin] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [pulseNonce, setPulseNonce] = useState<number>(0);
  const [resetNonce, setResetNonce] = useState(0);

  const activeIndex = inspectedSlug
    ? relics.findIndex((r) => r.slug === inspectedSlug)
    : -1;
  const relic = activeIndex >= 0 ? relics[activeIndex] : null;

  useEffect(() => {
    if (!inspectedSlug) return;
    setAngle('hero');
    setDispersionPct(RELIC_GLASS_CUBE_PRESETS[inspectedSlug]?.dispersion ?? 100);
    setExplodePct(0);
    setAutoSpin(true);
    setResetNonce((n) => n + 1);
  }, [inspectedSlug]);

  useEffect(() => {
    if (!inspectedSlug) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && relics.length > 1 && activeIndex >= 0) {
        const prevIdx = (activeIndex - 1 + relics.length) % relics.length;
        onSelectRelic(relics[prevIdx].slug as RelicSlug);
      } else if (e.key === 'ArrowRight' && relics.length > 1 && activeIndex >= 0) {
        const nextIdx = (activeIndex + 1) % relics.length;
        onSelectRelic(relics[nextIdx].slug as RelicSlug);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [inspectedSlug, activeIndex, relics, onClose, onSelectRelic]);

  const slug = (relic?.slug || 'storm-core') as RelicSlug;
  const finish = cardFinishes[slug] ?? 'originkit';
  const owned = relic ? ownedMap.get(relic.slug) : undefined;
  const dossier = RELIC_EXTENDED_LORE[slug];

  const triggerPulse = useCallback(() => {
    setPulseNonce((n) => n + 1);
    if (soundEnabled) {
      playRelicPulseChime(slug);
    }
  }, [slug, soundEnabled]);

  const finishLabel =
    finish === 'cobalt'
      ? 'Cobalt Alloy'
      : finish === 'solar'
        ? 'Solar Bronze'
        : finish === 'obsidian'
          ? 'Obsidian Matte'
          : 'Studio Titanium';

  if (!inspectedSlug || !relic) return null;

  const handleStep = (delta: number) => {
    if (relics.length === 0 || activeIndex < 0) return;
    const nextIdx = (activeIndex + delta + relics.length) % relics.length;
    onSelectRelic(relics[nextIdx].slug as RelicSlug);
  };

  const handleReset = () => {
    setAngle('hero');
    setDispersionPct(RELIC_GLASS_CUBE_PRESETS[slug]?.dispersion ?? 100);
    setExplodePct(0);
    setAutoSpin(true);
    onFinishChange(slug, 'originkit');
    setResetNonce((n) => n + 1);
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="relic-inspection-title"
      data-testid="relic-inspection-modal"
      data-inspected-relic={slug}
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: MOTION_TIMING.frequentSec, ease: MOTION_EASE_OUT }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6"
    >
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: MOTION_TIMING.standardSec, ease: MOTION_EASE_OUT }}
        className="relative flex max-h-[92vh] w-full max-w-5xl origin-center flex-col overflow-hidden rounded-2xl border border-[#3F5859]/70 bg-[#080D0F] text-zinc-100 shadow-2xl"
      >
        {/* Top Inspection Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3F5859]/60 bg-[#05090A] px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E84366]">
              Inspection Mode
            </span>
            <span className="text-[#3F5859]" aria-hidden="true">
              /
            </span>
            <span className="text-xs text-[#C8D5D6]">
              {relic.rarity} · Tier {relic.tier} {relic.form}
            </span>
            {owned ? (
              <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                Unlocked
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded border border-[#3F5859] bg-[#10181A] px-2 py-0.5 text-[11px] font-medium text-[#C8D5D6]">
                <Lock className="h-3 w-3" />
                Locked Blueprint
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {relics.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => handleStep(-1)}
                  aria-label="Previous relic"
                  className="rounded-lg border border-[#3F5859] bg-[#10181A] p-1.5 text-[#C8D5D6] hover:bg-[#182528] hover:text-white cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStep(1)}
                  aria-label="Next relic"
                  className="rounded-lg border border-[#3F5859] bg-[#10181A] p-1.5 text-[#C8D5D6] hover:bg-[#182528] hover:text-white cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close inspection mode"
              data-testid="close-inspection-modal"
              className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-[#3F5859] bg-[#10181A] px-2.5 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-[#182528] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
              Close
            </button>
          </div>
        </header>

        {/* Body: Expanded 3D Canvas + Detailed Lore Dossier */}
        <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[1.2fr_1fr]">
          {/* Left: Expanded Sculpted 3D Relic Viewer */}
          <div className="flex flex-col border-b border-[#3F5859]/60 bg-[#020103] lg:border-r lg:border-b-0">
            <div className="relative h-[300px] w-full sm:h-[400px] lg:h-[450px]">
              <RelicThreeCanvas
                slug={slug}
                finish={finish}
                glowPct={dispersionPct}
                explodePct={explodePct}
                autoSpin={autoSpin}
                pulseNonce={pulseNonce}
                cameraPreset={angle}
                resetNonce={resetNonce}
                onQuickClick={triggerPulse}
                testId="inspection-modal-cube"
                ariaLabel={`Expanded 3D inspection view of ${relic.name}`}
              />
              <span className="pointer-events-none absolute top-3 left-3 rounded border border-[#3F5859]/80 bg-[#05090A]/90 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#E84366]">
                Drag to Orbit · Click Trophy to Pulse
              </span>
            </div>

            {/* Inline Optical & Mechanical Inspector Bar */}
            <div className="space-y-2.5 border-t border-[#3F5859]/60 bg-[#05090A] px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={triggerPulse}
                    data-testid="modal-pulse-button"
                    className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded bg-sky-500/20 border border-sky-400/50 px-2.5 py-1 font-semibold text-sky-200 hover:bg-sky-500/30 hover:text-white cursor-pointer"
                  >
                    <Zap className="h-3.5 w-3.5 text-sky-300" />
                    Pulse Surge
                  </button>

                  <div className="flex items-center gap-1.5 rounded bg-[#10181A] px-2 py-1">
                    <button
                      type="button"
                      onClick={() => setExplodePct((prev) => (prev > 50 ? 0 : 100))}
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-zinc-200 hover:text-white cursor-pointer"
                    >
                      <Layers className="h-3.5 w-3.5 text-amber-400" />
                      Explode
                    </button>
                    <input
                      id="modal-explode-slider"
                      aria-label="Modal explode assembly percentage"
                      data-testid="modal-explode-slider"
                      type="range"
                      min={0}
                      max={100}
                      value={explodePct}
                      onChange={(e) => setExplodePct(Number(e.target.value))}
                      className="h-1.5 w-20 accent-amber-400 cursor-pointer"
                    />
                    <span className="w-8 font-mono text-[11px] tabular-nums text-[#90A7A8]">
                      {explodePct}%
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAutoSpin((s) => !s)}
                    aria-pressed={autoSpin}
                    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-2 py-1 font-medium cursor-pointer ${
                      autoSpin
                        ? 'bg-[#10181A] text-zinc-200 hover:bg-[#182528]'
                        : 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                    }`}
                  >
                    {autoSpin ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {autoSpin ? 'Spinning' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSoundEnabled((s) => !s)}
                    aria-pressed={soundEnabled}
                    aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-[#10181A] px-2 py-1 text-[#C8D5D6] hover:bg-[#182528] hover:text-white cursor-pointer"
                  >
                    {soundEnabled ? (
                      <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5 text-[#90A7A8]" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#3F5859]/50 pt-2">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="modal-dispersion-slider"
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-[#C8D5D6]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#E84366]" />
                    Core Glow
                  </label>
                  <input
                    id="modal-dispersion-slider"
                    type="range"
                    min={0}
                    max={150}
                    value={dispersionPct}
                    onChange={(e) => setDispersionPct(Number(e.target.value))}
                    className="h-1.5 w-20 accent-[#C02042] cursor-pointer"
                  />
                  <span className="w-9 font-mono text-[11px] tabular-nums text-[#90A7A8]">
                    {dispersionPct}%
                  </span>
                </div>

                <div className="flex items-center gap-1" role="group" aria-label="Inspection camera angle">
                  <Eye className="mr-0.5 h-3.5 w-3.5 text-[#90A7A8]" aria-hidden="true" />
                  {(['hero', 'top', 'side'] as GlassCubeAnglePreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAngle(preset)}
                      className={`shrink-0 whitespace-nowrap rounded px-2 py-1 capitalize transition-colors cursor-pointer ${
                        angle === preset
                          ? 'bg-[#90A7A8] text-[#020103] font-semibold'
                          : 'bg-[#10181A] text-[#C8D5D6] hover:bg-[#182528] hover:text-white'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Inspection finish">
                  <Palette className="mr-0.5 h-3.5 w-3.5 text-[#90A7A8]" aria-hidden="true" />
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
                      onClick={() => onFinishChange(slug, opt.id)}
                      className={`shrink-0 whitespace-nowrap rounded px-2 py-1 transition-colors cursor-pointer ${
                        finish === opt.id
                          ? 'bg-[#C02042] text-white font-semibold'
                          : 'bg-[#10181A] text-[#C8D5D6] hover:bg-[#182528] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleReset}
                    aria-label="Reset inspection view"
                    title="Reset inspection view"
                    className="ml-0.5 shrink-0 rounded bg-[#10181A] p-1 text-[#C8D5D6] hover:bg-[#182528] hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Detailed Artifact Lore Dossier */}
          <div className="flex flex-col justify-between p-5 sm:p-6">
            <div className="space-y-4">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E84366]">
                  {dossier.originTitle}
                </p>
                <h2
                  id="relic-inspection-title"
                  className="mt-1 font-display text-2xl font-bold tracking-tight text-white"
                >
                  {relic.name}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-zinc-200">{relic.lore}</p>
              </div>

              <div className="space-y-3 border-t border-[#3F5859]/60 pt-4 text-xs leading-relaxed text-[#C8D5D6]">
                <div>
                  <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#90A7A8]">
                    Archival Lore
                  </h3>
                  <p className="mt-1">{dossier.archivalNote}</p>
                </div>
                <div>
                  <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#90A7A8]">
                    Sculpted Core Dynamics
                  </h3>
                  <p className="mt-1">{dossier.coreDynamics}</p>
                </div>
                <div>
                  <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#90A7A8]">
                    Material & Craft Profile
                  </h3>
                  <p className="mt-1">{dossier.opticalNotes}</p>
                </div>
              </div>

              {/* 3D Trophy Matrix Readout */}
              <div className="grid grid-cols-2 gap-2.5 border-t border-[#3F5859]/60 pt-4 sm:grid-cols-4 lg:grid-cols-2">
                <div className="rounded-lg border border-[#3F5859]/60 bg-[#10181A] px-3 py-2">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-[#90A7A8]">
                    Metal Finish
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-white">
                    {finishLabel}
                  </p>
                </div>
                <div className="rounded-lg border border-[#3F5859]/60 bg-[#10181A] px-3 py-2">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-[#90A7A8]">
                    Core Radiance
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-white">
                    {dispersionPct}% · Tier {relic.tier}
                  </p>
                </div>
              </div>

              {/* Trophy Bonus */}
              <div className="rounded-xl border border-[#C02042]/40 bg-[#340F15]/60 p-3.5">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#E84366]">
                  Trophy Bonus · {relic.skillName}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#C8D5D6]">
                  {relic.skillDescription}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#3F5859]/60 pt-4 text-xs text-[#90A7A8] tabular-nums">
              <span>
                {owned
                  ? `Won on ${new Date(owned.unlockedAt).toLocaleDateString()} · Hints used: ${owned.timesCast}`
                  : relic.unlockRequirement}
              </span>
              <span className="font-mono text-[11px] text-[#90A7A8]">
                ESC to close · ←/→ switch
              </span>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
