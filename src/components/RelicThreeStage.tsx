import {
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
  Maximize2,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { RelicDefinition } from '../core/types';
import {
  type GlassCubeAnglePreset,
  type GlassCubeFinishPreset,
  type RelicSlug,
  RELIC_GLASS_CUBE_PRESETS,
} from '../three/glassCubePresets';
import { playRelicPulseChime } from '../three/relicAudio';
import { RelicThreeCanvas } from './RelicThreeCanvas';

export type CameraPresetKey = GlassCubeAnglePreset;

interface RelicThreeStageProps {
  relics: RelicDefinition[];
  ownedSlugs: string[];
  activeSlug: RelicSlug;
  onSelectSlug: (slug: RelicSlug) => void;
  onExpandInspect?: (slug: RelicSlug) => void;
}

export function RelicThreeStage({
  relics,
  ownedSlugs,
  activeSlug,
  onSelectSlug,
  onExpandInspect,
}: RelicThreeStageProps) {
  const defaultDispersion = RELIC_GLASS_CUBE_PRESETS[activeSlug]?.dispersion ?? 100;
  const [dispersionPct, setDispersionPct] = useState<number>(defaultDispersion);
  const [explodePct, setExplodePct] = useState<number>(0);
  const [autoSpin, setAutoSpin] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [pulseNonce, setPulseNonce] = useState<number>(0);
  const [finishPreset, setFinishPreset] = useState<GlassCubeFinishPreset>('originkit');
  const [cameraPreset, setCameraPreset] = useState<GlassCubeAnglePreset>('hero');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [resetNonce, setResetNonce] = useState(0);

  // Sync slider to each relic's canonical dispersion preset when switching relics
  useEffect(() => {
    const presetDispersion = RELIC_GLASS_CUBE_PRESETS[activeSlug]?.dispersion ?? 100;
    setDispersionPct(presetDispersion);
  }, [activeSlug]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeRelic = relics.find((r) => r.slug === activeSlug) || relics[0];
  const isOwned = activeRelic ? ownedSlugs.includes(activeRelic.slug) : false;

  const triggerPulse = useCallback(() => {
    setPulseNonce((n) => n + 1);
    if (soundEnabled) {
      playRelicPulseChime(activeSlug);
    }
  }, [activeSlug, soundEnabled]);

  const handleSelectRelic = (slug: RelicSlug) => {
    onSelectSlug(slug);
    if (soundEnabled) {
      playRelicPulseChime(slug);
    }
  };

  const resetView = () => {
    setFinishPreset('originkit');
    setCameraPreset('hero');
    setDispersionPct(RELIC_GLASS_CUBE_PRESETS[activeSlug]?.dispersion ?? 100);
    setExplodePct(0);
    setAutoSpin(true);
    setResetNonce((n) => n + 1);
  };

  return (
    <section
      aria-labelledby="relic-3d-heading"
      data-testid="relic-3d-stage"
      data-active-relic={activeSlug}
      data-dispersion={dispersionPct}
      data-explode={explodePct}
      data-finish={finishPreset}
      className="relative mt-6 overflow-hidden rounded-xl border border-zinc-200 bg-[#020103] dark:border-[#3F5859]/60"
    >
      {/* Dedicated Sculpted 3D Relic viewport */}
      <div className="relative h-[360px] w-full sm:h-[460px] lg:h-[500px]">
        <RelicThreeCanvas
          slug={activeSlug}
          finish={finishPreset}
          glowPct={dispersionPct}
          explodePct={explodePct}
          autoSpin={autoSpin}
          pulseNonce={pulseNonce}
          cameraPreset={cameraPreset}
          resetNonce={resetNonce}
          onQuickClick={triggerPulse}
          ariaLabel={`Interactive 3D trophy model displaying ${activeRelic?.name || activeSlug}`}
        />

        {/* Minimal Top-Left Spec Badge */}
        <div className="pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-4 z-10 max-w-[calc(100%-6.5rem)] sm:max-w-[330px] rounded-lg border border-[#3F5859]/80 bg-[#05090A]/90 px-3.5 py-2.5 text-white">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E84366]">
            3D Trophy Showcase
          </p>
          <h2 id="relic-3d-heading" className="mt-0.5 font-display text-base font-bold text-white">
            {activeRelic?.name || 'Storm Core'}
          </h2>
          <p className="mt-0.5 text-xs text-[#C8D5D6]">
            {isOwned
              ? 'Unlocked in Vault · Drag to orbit, click trophy to pulse'
              : 'Locked preview · Drag to orbit, click trophy to pulse'}
          </p>
        </div>

        {onExpandInspect && (
          <button
            type="button"
            onClick={() => onExpandInspect(activeSlug)}
            aria-label={`Expand ${activeRelic?.name || activeSlug} inspection mode`}
            className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#3F5859]/80 bg-[#05090A]/90 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 hover:border-[#C02042]/80 hover:bg-[#182528] hover:text-white cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5 text-[#E84366]" />
            <span className="hidden sm:inline">Expand Lore</span>
          </button>
        )}
      </div>

      {/* Collapsible Unified Bottom Control Dock cleanly below the 3D pedestal */}
      <div className="relative z-10 flex flex-col items-center border-t border-[#3F5859]/60 bg-[#05090A] px-3 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          aria-expanded={!dockCollapsed}
          aria-label={dockCollapsed ? 'Show 3D Controls' : 'Hide 3D Controls'}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#3F5859] bg-[#10181A] px-3 py-1 text-xs font-medium text-zinc-200 hover:bg-[#182528] hover:text-white cursor-pointer ${
            dockCollapsed ? '' : 'mb-2.5'
          }`}
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              Show Controls (H)
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              Hide Controls (H)
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="w-full max-w-[1060px] space-y-2 rounded-xl border border-[#3F5859]/60 bg-[#080D0F] px-3.5 py-2.5 text-xs text-zinc-200">
            {/* Row 1: Trophy Selector + Interactive Action Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#3F5859]/50 pb-2">
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Select 3D Relic">
                {relics.map((relic) => {
                  const slug = relic.slug as RelicSlug;
                  const selected = slug === activeSlug;
                  return (
                    <button
                      key={relic.slug}
                      type="button"
                      onClick={() => handleSelectRelic(slug)}
                      className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#C02042] text-white'
                          : 'bg-[#10181A] text-[#C8D5D6] hover:bg-[#182528] hover:text-white'
                      }`}
                    >
                      {relic.name}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={triggerPulse}
                  data-testid="relic-pulse-button"
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-sky-500/20 border border-sky-400/50 px-2.5 py-1 font-semibold text-sky-200 transition-colors hover:bg-sky-500/30 hover:text-white cursor-pointer"
                >
                  <Zap className="h-3.5 w-3.5 text-sky-300" />
                  Pulse Surge
                </button>

                <div className="flex items-center gap-1.5 rounded-md bg-[#10181A] px-2 py-1">
                  <button
                    type="button"
                    onClick={() => setExplodePct((prev) => (prev > 50 ? 0 : 100))}
                    title="Toggle Exploded View"
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-zinc-200 hover:text-white cursor-pointer"
                  >
                    <Layers className="h-3.5 w-3.5 text-amber-400" />
                    Explode
                  </button>
                  <input
                    id="relic-explode-slider"
                    aria-label="Explode assembly percentage"
                    data-testid="relic-explode-slider"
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

                <button
                  type="button"
                  onClick={() => setAutoSpin((s) => !s)}
                  aria-pressed={autoSpin}
                  aria-label={autoSpin ? 'Pause trophy auto-spin' : 'Play trophy auto-spin'}
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 font-medium transition-colors cursor-pointer ${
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
                  aria-label={soundEnabled ? 'Mute trophy sound effects' : 'Enable trophy sound effects'}
                  title={soundEnabled ? 'Sound On' : 'Sound Muted'}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-[#10181A] px-2 py-1 text-[#C8D5D6] hover:bg-[#182528] hover:text-white cursor-pointer"
                >
                  {soundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5 text-[#90A7A8]" />
                  )}
                  <span className="hidden md:inline">{soundEnabled ? 'SFX On' : 'Muted'}</span>
                </button>
              </div>
            </div>

            {/* Row 2: Glow, Camera Angles, Finishes & Reset */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Optical Chromatic Dispersion Slider */}
              <div className="flex items-center gap-2">
                <label
                  htmlFor="relic-dispersion-slider"
                  className="inline-flex shrink-0 items-center gap-1 font-medium text-[#C8D5D6] whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#E84366]" />
                  Core Glow
                </label>
                <input
                  id="relic-dispersion-slider"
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

              {/* Angle Presets */}
              <div className="flex items-center gap-1" role="group" aria-label="Camera Presets">
                <Eye className="mr-0.5 h-3.5 w-3.5 text-[#90A7A8]" aria-hidden="true" />
                {(['hero', 'top', 'side'] as GlassCubeAnglePreset[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCameraPreset(preset)}
                    className={`shrink-0 whitespace-nowrap rounded-md px-2 py-1 capitalize transition-colors cursor-pointer ${
                      cameraPreset === preset
                        ? 'bg-[#90A7A8] text-[#020103] font-semibold'
                        : 'bg-[#10181A] text-[#C8D5D6] hover:bg-[#182528] hover:text-white'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              {/* Glass Finish Swatches + Reset */}
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Glass Finish">
                <Palette className="mr-0.5 h-3.5 w-3.5 text-[#90A7A8]" aria-hidden="true" />
                {(
                  [
                    { id: 'originkit', label: 'Studio' },
                    { id: 'cobalt', label: 'Cobalt' },
                    { id: 'solar', label: 'Solar' },
                    { id: 'obsidian', label: 'Obsidian' },
                  ] as const
                ).map((finish) => (
                  <button
                    key={finish.id}
                    type="button"
                    onClick={() => setFinishPreset(finish.id)}
                    className={`shrink-0 whitespace-nowrap rounded-md px-2 py-1 transition-colors cursor-pointer ${
                      finishPreset === finish.id
                        ? 'bg-[#C02042] text-white font-semibold'
                        : 'bg-[#10181A] text-[#C8D5D6] hover:bg-[#182528] hover:text-white'
                    }`}
                  >
                    {finish.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={resetView}
                  aria-label="Reset 3D view"
                  title="Reset 3D view"
                  className="ml-0.5 shrink-0 rounded-md bg-[#10181A] p-1 text-[#C8D5D6] hover:bg-[#182528] hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
