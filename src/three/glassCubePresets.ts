export type RelicSlug = 'storm-core' | 'tide-prism' | 'ember-gear';
export type GlassCubeFinishPreset = 'originkit' | 'cobalt' | 'solar' | 'obsidian';
export type GlassCubeAnglePreset = 'hero' | 'top' | 'side';

export interface GlassCubeAdvancedConfig {
  hotColor: string;
  pinkColor: string;
  magentaColor: string;
  violetColor: string;
  rimColor: string;
  rimAmount: number;
  veinStrength: number;
  warp: number;
  noiseScale: number;
  seed: number;
  brightness: number;
  diffuse: number;
  ambient: number;
  sphereSize: number;
  cubeSize: number;
  fov: number;
  offsetX: number;
  offsetY: number;
  spinY: number;
  phaseY: number;
  roll: number;
  rollSpeed: number;
  tilt: number;
  tiltSwing: number;
  tiltPeriod: number;
  warmAxisTilt: number;
  warmAxisAngle: number;
  edgeWidth: number;
  edgeGlint: number;
  innerEdge: number;
  reflectBoost: number;
  bounces: number;
  maxPixels: number;
  grain: number;
  vignette: number;
}

export interface GlassCubeConfig {
  relicStyle?: RelicSlug;
  speed: number;
  scale: number;
  ior: number;
  dispersion: number;
  dragSensitivity: number;
  speedBoost: number;
  hoverGlow: number;
  colorWarm: string;
  colorCool: string;
  background: string;
  advanced: GlassCubeAdvancedConfig;
}

export const ORIGINKIT_BASE_ADVANCED: GlassCubeAdvancedConfig = {
  hotColor: '#FF0000',
  pinkColor: '#FF003A',
  magentaColor: '#9200FF',
  violetColor: '#2700FF',
  rimColor: '#00E3FF',
  rimAmount: 35,
  veinStrength: 45,
  warp: 70,
  noiseScale: 160,
  seed: 7,
  brightness: 100,
  diffuse: 75,
  ambient: 45,
  sphereSize: 72,
  cubeSize: 46,
  fov: 38,
  offsetX: 50,
  offsetY: 50,
  spinY: -39,
  phaseY: 52,
  roll: -15,
  rollSpeed: 9,
  tilt: 20,
  tiltSwing: 8,
  tiltPeriod: 7000,
  warmAxisTilt: 50,
  warmAxisAngle: 20,
  edgeWidth: 2,
  edgeGlint: 70,
  innerEdge: 35,
  reflectBoost: 0,
  bounces: 5,
  maxPixels: 1600,
  grain: 0,
  vignette: 0,
};

export const RELIC_GLASS_CUBE_PRESETS: Record<RelicSlug, GlassCubeConfig> = {
  'storm-core': {
    relicStyle: 'storm-core',
    speed: 50,
    scale: 100,
    ior: 150,
    dispersion: 100,
    dragSensitivity: 55,
    speedBoost: 60,
    hoverGlow: 45,
    colorWarm: '#E0E542',
    colorCool: '#50FF00',
    background: '#020103',
    advanced: {
      ...ORIGINKIT_BASE_ADVANCED,
    },
  },
  'tide-prism': {
    relicStyle: 'tide-prism',
    speed: 44,
    scale: 100,
    ior: 162,
    dispersion: 92,
    dragSensitivity: 55,
    speedBoost: 55,
    hoverGlow: 45,
    colorWarm: '#38BDF8',
    colorCool: '#00FFA3',
    background: '#020103',
    advanced: {
      ...ORIGINKIT_BASE_ADVANCED,
      hotColor: '#E0F2FE',
      pinkColor: '#0EA5E9',
      magentaColor: '#3B82F6',
      violetColor: '#1E1B4B',
      rimColor: '#00E3FF',
      veinStrength: 62,
      warp: 85,
      noiseScale: 210,
      warmAxisTilt: 32,
      warmAxisAngle: -35,
      seed: 14,
      spinY: 34,
      phaseY: 28,
      roll: 12,
      tilt: 24,
      sphereSize: 70,
    },
  },
  'ember-gear': {
    relicStyle: 'ember-gear',
    speed: 54,
    scale: 100,
    ior: 146,
    dispersion: 112,
    dragSensitivity: 55,
    speedBoost: 65,
    hoverGlow: 45,
    colorWarm: '#E55F42',
    colorCool: '#4921A8',
    background: '#020103',
    advanced: {
      ...ORIGINKIT_BASE_ADVANCED,
      hotColor: '#F5A623',
      pinkColor: '#B43552',
      magentaColor: '#902FD9',
      violetColor: '#624BE1',
      rimColor: '#2EC5D8',
      veinStrength: 74,
      warp: 95,
      noiseScale: 135,
      warmAxisTilt: 68,
      warmAxisAngle: 48,
      seed: 21,
      spinY: -44,
      phaseY: 85,
      roll: -18,
      tilt: 18,
      sphereSize: 74,
    },
  },
};

export const ANGLE_PRESET_OFFSETS: Record<GlassCubeAnglePreset, { yaw: number; pitch: number }> = {
  hero: { yaw: 0, pitch: 0 },
  top: { yaw: 24, pitch: 58 },
  side: { yaw: 88, pitch: -8 },
};

const FINISH_PALETTE_OVERRIDES: Record<
  Exclude<GlassCubeFinishPreset, 'originkit'>,
  Partial<Pick<GlassCubeConfig, 'colorWarm' | 'colorCool'>> & {
    advanced: Partial<GlassCubeAdvancedConfig>;
  }
> = {
  cobalt: {
    colorWarm: '#38BDF8',
    colorCool: '#6366F1',
    advanced: {
      hotColor: '#E0F2FE',
      pinkColor: '#0284C7',
      magentaColor: '#2563EB',
      violetColor: '#312E81',
      rimColor: '#38BDF8',
    },
  },
  solar: {
    colorWarm: '#F59E0B',
    colorCool: '#EC4899',
    advanced: {
      hotColor: '#FEF08A',
      pinkColor: '#F97316',
      magentaColor: '#DB2777',
      violetColor: '#7C3AED',
      rimColor: '#FBBF24',
    },
  },
  obsidian: {
    colorWarm: '#94A3B8',
    colorCool: '#0EA5E9',
    advanced: {
      hotColor: '#F8FAFC',
      pinkColor: '#475569',
      magentaColor: '#334155',
      violetColor: '#0F172A',
      rimColor: '#38BDF8',
      ambient: 35,
      edgeGlint: 85,
    },
  },
};

export function resolveGlassCubeConfig(
  slug: RelicSlug,
  options?: {
    finish?: GlassCubeFinishPreset;
    dispersion?: number;
    ior?: number;
    angle?: GlassCubeAnglePreset;
    locked?: boolean;
  },
): GlassCubeConfig {
  const base = RELIC_GLASS_CUBE_PRESETS[slug] ?? RELIC_GLASS_CUBE_PRESETS['storm-core'];
  const finish = options?.finish ?? 'originkit';
  const angle = options?.angle ?? 'hero';
  const angleOffset = ANGLE_PRESET_OFFSETS[angle];

  let merged: GlassCubeConfig = {
    ...base,
    advanced: {
      ...base.advanced,
      phaseY: base.advanced.phaseY + angleOffset.yaw,
      tilt: base.advanced.tilt + angleOffset.pitch,
    },
  };

  if (finish !== 'originkit') {
    const override = FINISH_PALETTE_OVERRIDES[finish];
    merged = {
      ...merged,
      colorWarm: override.colorWarm ?? merged.colorWarm,
      colorCool: override.colorCool ?? merged.colorCool,
      advanced: {
        ...merged.advanced,
        ...override.advanced,
      },
    };
  }

  if (typeof options?.dispersion === 'number' && Number.isFinite(options.dispersion)) {
    merged.dispersion = Math.max(0, Math.min(200, options.dispersion));
  }

  if (typeof options?.ior === 'number' && Number.isFinite(options.ior)) {
    merged.ior = Math.max(105, Math.min(240, options.ior));
  }

  if (options?.locked) {
    merged.advanced = {
      ...merged.advanced,
      brightness: Math.round(merged.advanced.brightness * 0.78),
      edgeGlint: Math.round(merged.advanced.edgeGlint * 0.8),
    };
  }

  return merged;
}

export interface GlassCubeMotionState {
  yawRad: number;
  pitchRad: number;
  rollRad: number;
  floatX: number;
  floatY: number;
  floatZ: number;
}

export function computeGlassCubeMotion(
  config: GlassCubeConfig,
  elapsedSec: number,
  dragYawRad = 0,
  dragPitchRad = 0,
): GlassCubeMotionState {
  const adv = {
    ...ORIGINKIT_BASE_ADVANCED,
    ...config.advanced,
  };
  const deg2rad = Math.PI / 180;
  const t = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  const speedMul = Math.max(0, Number.isFinite(config.speed) ? config.speed : 0) / 50;

  const yawRad =
    adv.phaseY * deg2rad +
    adv.spinY * deg2rad * 0.45 * speedMul * t +
    dragYawRad;

  const tiltOsc =
    adv.tiltPeriod > 0 && speedMul > 0
      ? Math.sin((t * 1000 * 2 * Math.PI * Math.max(0.25, speedMul)) / adv.tiltPeriod) *
        adv.tiltSwing
      : 0;
  const pitchRad = (adv.tilt + tiltOsc) * deg2rad + dragPitchRad;
  const rollRad = (adv.roll + adv.rollSpeed * 0.35 * speedMul * t) * deg2rad;

  // Continuous gentle levitation & subtle parallax depth breath (returns 0 at rest t=0 or speed=0)
  const floatRate = speedMul > 0 ? 0.6 + speedMul * 0.4 : 0;
  const floatY =
    floatRate > 0
      ? Math.sin(t * 1.35 * floatRate) * 0.044 + Math.sin(t * 0.72 * floatRate) * 0.012
      : 0;
  const floatX = floatRate > 0 ? Math.sin(t * 0.65 * floatRate) * 0.016 : 0;
  const floatZ = floatRate > 0 ? Math.sin(t * 0.92 * floatRate) * 0.022 : 0;

  return {
    yawRad,
    pitchRad,
    rollRad,
    floatX,
    floatY,
    floatZ,
  };
}

export function parseColorRgb(input: string | undefined, fallback: string): [number, number, number] {
  let s = (input || fallback).trim();
  const varMatch = s.match(/^var\([^,]+,\s*(.+)\)$/);
  if (varMatch) s = varMatch[1].trim();
  if (s[0] === '#') {
    let h = s.slice(1);
    if (h.length === 3 || h.length === 4) {
      h = h
        .split('')
        .map((ch) => ch + ch)
        .join('');
    }
    const n = parseInt(h.slice(0, 6), 16);
    if (!Number.isNaN(n)) {
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    }
  }
  const rgbMatch = s.match(/rgba?\(([^)]+)\)/);
  if (rgbMatch) {
    const parts = rgbMatch[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(parseFloat);
    if (parts.length >= 3 && parts.every((x) => !Number.isNaN(x))) {
      return [parts[0] / 255, parts[1] / 255, parts[2] / 255];
    }
  }
  if (s === fallback) return [0, 0, 0];
  return parseColorRgb(fallback, fallback);
}

export function toLinearRgb(c: [number, number, number]): [number, number, number] {
  return [Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2)];
}

export interface RelicLoreDossier {
  originTitle: string;
  archivalNote: string;
  coreDynamics: string;
  opticalNotes: string;
}

export const RELIC_EXTENDED_LORE: Record<RelicSlug, RelicLoreDossier> = {
  'storm-core': {
    originTitle: 'First Breach Conduit · Foundry Sector 01',
    archivalNote:
      'Recovered from the primary voltage rupture that formed the Python Storm Realm, the Storm Core encases a faceted electric-blue crystal heart inside a precision-milled obsidian icosahedral cage.',
    coreDynamics:
      'Thirty beveled dark-titanium struts lock together around a radiant cyan core that pulses steadily in rhythm with clean loops, functions, and error-free conditionals.',
    opticalNotes:
      'Brushed obsidian metal frame paired with deep electric-sapphire crystal facets and a crisp cyan inner glow.',
  },
  'tide-prism': {
    originTitle: 'Deep Ledger Spire · SQL Data Citadel',
    archivalNote:
      'Milled from cryogenic sapphire quartz at the base of the SQL Data Citadel, the Tide Prism rests inside a square brushed-titanium cradle bezel to stabilize complex queries.',
    coreDynamics:
      'Layered translucent sapphire and cyan-aqua crystal facets refract light upward from the stepped metallic tray, mirroring clean joins, filters, and aggregate partitions.',
    opticalNotes:
      'Four-sided stepped sapphire crystal seated inside an anodized dark-titanium square bezel frame.',
  },
  'ember-gear': {
    originTitle: 'Perpetual Forge · JS Event Horizon',
    archivalNote:
      'Cast inside the recursive crucible of the JS Event Horizon, the Ember Gear converts asynchronous callback pressure and stack-frame heat into sustained angular momentum.',
    coreDynamics:
      'Twenty-eight precision-cut gunmetal teeth enclose a recessed molten orange-amber power ring that keeps firing smoothly across nested recursion and async chains.',
    opticalNotes:
      '28-tooth brushed gunmetal spur gear with four locking bridge tabs and an incandescent molten-orange inner ring.',
  },
};

