export const MOTION_EASE_OUT = [0.16, 1, 0.3, 1] as const;
export const MOTION_EASE_IN_OUT = [0.4, 0, 0.2, 1] as const;

/**
 * Duration budget calibrated by interaction frequency:
 * - frequent: repeated nav switches, filters, button feedback (zero-drag crispness)
 * - standard: overlays, drawers, modal openings
 * - milestone: hero/section entrances, progress fills, celebration moments
 */
export const MOTION_TIMING = {
  frequentMs: 160,
  frequentSec: 0.16,
  standardMs: 240,
  standardSec: 0.24,
  milestoneMs: 420,
  milestoneSec: 0.42,
} as const;

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Computes capped stagger delay (seconds) so multi-card entrances guide focus
 * without slowing down lower items on large grids.
 */
export function computeStaggerDelay(
  index: number,
  stepSec = 0.045,
  maxSteps = 6,
): number {
  const safeIndex = Math.max(0, Math.floor(Number.isFinite(index) ? index : 0));
  const clampedIndex = Math.min(safeIndex, Math.max(0, maxSteps));
  return Number((clampedIndex * Math.max(0, stepSec)).toFixed(3));
}

/**
 * Computes vertical scroll-linked parallax displacement (in px) given
 * normalized scroll progress [0..1] and depth multiplier.
 * Center point (0.5) maps to 0px displacement so content rests aligned at midpoint.
 */
export function computeParallaxOffset(
  scrollProgress: number,
  rangePx = 36,
  depth = 1,
): number {
  const clamped = clamp(scrollProgress, 0, 1);
  return Number(((clamped - 0.5) * 2 * rangePx * depth).toFixed(2));
}

/**
 * Computes clamped 3D perspective tilt angles (deg) from normalized
 * pointer position [0..1] within a card bounds.
 */
export function compute3DTiltAngles(
  normX: number,
  normY: number,
  maxDegrees = 9,
): { rotateX: number; rotateY: number } {
  const nx = clamp(normX, 0, 1);
  const ny = clamp(normY, 0, 1);
  const rotateX = Number(((0.5 - ny) * 2 * maxDegrees).toFixed(2));
  const rotateY = Number(((nx - 0.5) * 2 * maxDegrees).toFixed(2));
  return { rotateX, rotateY };
}

/**
 * Computes damped magnetic pull offset (px) for CTA buttons given normalized
 * delta [-1..1] from button center.
 */
export function computeMagneticDelta(
  normalizedDx: number,
  normalizedDy: number,
  maxPullPx = 6,
): { x: number; y: number } {
  const dx = clamp(normalizedDx, -1, 1);
  const dy = clamp(normalizedDy, -1, 1);
  return {
    x: Number((dx * maxPullPx).toFixed(2)),
    y: Number((dy * maxPullPx).toFixed(2)),
  };
}
