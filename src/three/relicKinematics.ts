export interface PulseEnvelopeState {
  active: boolean;
  /** 0..1 normalized progress through the pulse wave */
  progress: number;
  /** Multiplier added to trophy spin speed during surge */
  spinBoostRadPerSec: number;
  /** Extra emissive glow multiplier (0..1.4) */
  glowBoost: number;
  /** Shockwave ring scale (from 0.55 to 2.55) */
  ringScale: number;
  /** Shockwave ring opacity (peaks fast then fades smoothly to 0) */
  ringOpacity: number;
  /** Particle vertical lift boost multiplier */
  particleSpeedMul: number;
}

export const PULSE_DURATION_SEC = 1.15;

export function clampExplodeAmount(explodePct: number): number {
  if (!Number.isFinite(explodePct)) return 0;
  return Math.max(0, Math.min(1, explodePct / 100));
}

export function computePulseEnvelope(ageSec: number): PulseEnvelopeState {
  if (!Number.isFinite(ageSec) || ageSec < 0 || ageSec >= PULSE_DURATION_SEC) {
    return {
      active: false,
      progress: 0,
      spinBoostRadPerSec: 0,
      glowBoost: 0,
      ringScale: 0.55,
      ringOpacity: 0,
      particleSpeedMul: 1,
    };
  }

  const p = ageSec / PULSE_DURATION_SEC;
  // Fast attack (0..0.15) and smooth exponential tail
  const envelope = Math.sin(Math.min(1, p / 0.16) * (Math.PI / 2)) * Math.pow(1 - p, 1.85);
  const waveProgress = 1 - Math.pow(1 - p, 2.4);

  return {
    active: true,
    progress: p,
    spinBoostRadPerSec: envelope * 4.8,
    glowBoost: envelope * 1.35,
    ringScale: 0.55 + waveProgress * 2.1,
    ringOpacity: Math.max(0, Math.min(0.88, (1 - p) * Math.sin(Math.min(1, p * 5) * (Math.PI / 2)) * 0.92)),
    particleSpeedMul: 1 + envelope * 2.8,
  };
}

export interface PartMotionSample {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
}

export function computePartTransform(
  basePos: { x: number; y: number; z: number },
  explodeVec: { x: number; y: number; z: number },
  explodeFactor: number,
  spinAxis: 'x' | 'y' | 'z' | undefined,
  spinSpeed: number,
  elapsedSec: number,
  baseRot: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 },
): PartMotionSample {
  const f = Math.max(0, Math.min(1.25, Number.isFinite(explodeFactor) ? explodeFactor : 0));
  const t = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  const angleOffset = spinAxis && spinSpeed ? spinSpeed * t : 0;

  return {
    x: basePos.x + explodeVec.x * f,
    y: basePos.y + explodeVec.y * f,
    z: basePos.z + explodeVec.z * f,
    rotX: baseRot.x + (spinAxis === 'x' ? angleOffset : 0),
    rotY: baseRot.y + (spinAxis === 'y' ? angleOffset : 0),
    rotZ: baseRot.z + (spinAxis === 'z' ? angleOffset : 0),
  };
}
