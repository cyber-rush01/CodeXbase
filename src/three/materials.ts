import * as THREE from 'three';

export type RelicFinishPreset = 'originkit' | 'cobalt' | 'solar' | 'obsidian';

export interface RelicMaterialSet {
  plinthMat: THREE.MeshStandardMaterial;
  frameMetalMat: THREE.MeshPhysicalMaterial;
  accentMetalMat: THREE.MeshPhysicalMaterial;
  stormCrystalMat: THREE.MeshPhysicalMaterial;
  stormCoreGlowMat: THREE.MeshStandardMaterial;
  tidePrismMat: THREE.MeshPhysicalMaterial;
  tideWaveGlowMat: THREE.MeshStandardMaterial;
  emberGearMat: THREE.MeshPhysicalMaterial;
  emberCoreGlowMat: THREE.MeshStandardMaterial;
  orbitalHaloMat: THREE.MeshStandardMaterial;
  crystalEdgeMat: THREE.LineBasicMaterial;
  applyFinishPreset: (preset: RelicFinishPreset) => void;
  setGlowIntensity: (pct: number) => void;
  setPulseBoost: (boost: number) => void;
  dispose: () => void;
}

export function createRelicMaterials(
  isSoftwareGl: boolean,
  brushedBumpMap: THREE.Texture,
): RelicMaterialSet {
  // Deep obsidian charcoal recessed metal (inner cages, cradles, gear web)
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x0d1016,
    roughness: 0.48,
    metalness: 0.8,
    bumpMap: brushedBumpMap,
    bumpScale: 0.006,
  });

  // Primary precision dark obsidian / brushed gunmetal titanium
  const frameMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x181f29,
    metalness: 0.88,
    roughness: 0.3,
    anisotropy: 0.78,
    anisotropyRotation: 0.35,
    bumpMap: brushedBumpMap,
    bumpScale: 0.007,
    clearcoat: 0.24,
    clearcoatRoughness: 0.24,
  });

  // Secondary machined dark steel highlight trim (bezel edges, inner collars)
  const accentMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x2b3545,
    metalness: 0.9,
    roughness: 0.24,
    anisotropy: 0.75,
    bumpMap: brushedBumpMap,
    bumpScale: 0.004,
    clearcoat: 0.32,
    clearcoatRoughness: 0.18,
  });

  // Storm Core translucent faceted electric-blue crystal with subtle iridescence
  const stormCrystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x0077ee,
    emissive: 0x0050b8,
    emissiveIntensity: 0.62,
    metalness: 0.05,
    roughness: 0.09,
    flatShading: true,
    transmission: isSoftwareGl ? 0 : 0.78,
    transparent: true,
    opacity: isSoftwareGl ? 0.66 : 1,
    ior: 1.78,
    thickness: 1.4,
    attenuationColor: new THREE.Color(0x0047ab),
    attenuationDistance: 1.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    iridescence: isSoftwareGl ? 0 : 0.45,
    iridescenceIOR: 1.35,
    depthWrite: !isSoftwareGl,
  });

  // Storm Core saturated electric-cyan heart
  const stormCoreGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0088ff,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.12,
    flatShading: true,
  });

  // Tide Prism optical sapphire-cyan crystal
  const tidePrismMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    emissive: 0x0044aa,
    emissiveIntensity: 0.52,
    metalness: 0.05,
    roughness: 0.07,
    flatShading: true,
    transmission: isSoftwareGl ? 0 : 0.84,
    transparent: true,
    opacity: isSoftwareGl ? 0.6 : 1,
    ior: 1.72,
    thickness: 1.5,
    attenuationColor: new THREE.Color(0x004099),
    attenuationDistance: 1.4,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    iridescence: isSoftwareGl ? 0 : 0.55,
    iridescenceIOR: 1.38,
    depthWrite: !isSoftwareGl,
  });

  // Tide Prism inner refracted glowing sapphire-cyan core
  const tideWaveGlowMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x0099ff,
    emissiveIntensity: 1.25,
    roughness: 0.2,
    metalness: 0.16,
    flatShading: true,
  });

  // Ember Gear brushed dark gunmetal steel
  const emberGearMat = new THREE.MeshPhysicalMaterial({
    color: 0x222936,
    metalness: 0.88,
    roughness: 0.27,
    anisotropy: 0.84,
    anisotropyRotation: 0.2,
    bumpMap: brushedBumpMap,
    bumpScale: 0.007,
    clearcoat: 0.28,
    clearcoatRoughness: 0.2,
  });

  // Ember Gear molten orange-amber ring
  const emberCoreGlowMat = new THREE.MeshStandardMaterial({
    color: 0xff7b1a,
    emissive: 0xff4500,
    emissiveIntensity: 1.45,
    roughness: 0.2,
    metalness: 0.08,
  });

  // Luminous holographic halo ring shared across orbiting accents
  const orbitalHaloMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.05,
    roughness: 0.18,
    metalness: 0.65,
  });

  const crystalEdgeMat = new THREE.LineBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.42,
  });

  let currentGlowMul = 1;
  let currentPulseBoost = 0;
  let baseStormGlow = 1.35;
  let baseStormCrystal = 0.62;
  let baseTideGlow = 1.25;
  let baseTideCrystal = 0.52;
  let baseEmberGlow = 1.45;
  let baseHaloGlow = 1.05;

  const syncGlow = () => {
    const totalMul = currentGlowMul + currentPulseBoost;
    stormCoreGlowMat.emissiveIntensity = baseStormGlow * totalMul;
    stormCrystalMat.emissiveIntensity = baseStormCrystal * totalMul;
    tideWaveGlowMat.emissiveIntensity = baseTideGlow * totalMul;
    tidePrismMat.emissiveIntensity = baseTideCrystal * totalMul;
    emberCoreGlowMat.emissiveIntensity = baseEmberGlow * totalMul;
    orbitalHaloMat.emissiveIntensity = baseHaloGlow * totalMul;
  };

  const setGlowIntensity = (pct: number) => {
    const clamped = Math.max(0, Math.min(150, pct));
    currentGlowMul = 0.22 + (clamped / 100) * 0.88;
    syncGlow();
  };

  const setPulseBoost = (boost: number) => {
    currentPulseBoost = Math.max(0, Math.min(2, Number.isFinite(boost) ? boost : 0));
    syncGlow();
  };

  const applyFinishPreset = (preset: RelicFinishPreset) => {
    if (preset === 'cobalt') {
      frameMetalMat.color.setHex(0x273549);
      frameMetalMat.roughness = 0.28;
      accentMetalMat.color.setHex(0x47658a);
      emberGearMat.color.setHex(0x273549);
      plinthMat.color.setHex(0x131b26);
      stormCrystalMat.color.setHex(0x0284c7);
      stormCoreGlowMat.emissive.setHex(0x0ea5e9);
      tidePrismMat.color.setHex(0x0284c7);
      tideWaveGlowMat.emissive.setHex(0x06b6d4);
      emberCoreGlowMat.emissive.setHex(0xf97316);
      orbitalHaloMat.emissive.setHex(0x38bdf8);
      baseStormGlow = 1.38;
      baseTideGlow = 1.28;
      baseEmberGlow = 1.42;
      baseHaloGlow = 1.1;
    } else if (preset === 'solar') {
      frameMetalMat.color.setHex(0x382d20);
      frameMetalMat.roughness = 0.26;
      accentMetalMat.color.setHex(0x8c6838);
      emberGearMat.color.setHex(0x3a2e20);
      plinthMat.color.setHex(0x1b150f);
      stormCrystalMat.color.setHex(0x0284c7);
      stormCoreGlowMat.emissive.setHex(0x38bdf8);
      tidePrismMat.color.setHex(0x0088ee);
      tideWaveGlowMat.emissive.setHex(0x00b4ff);
      emberCoreGlowMat.emissive.setHex(0xff5500);
      orbitalHaloMat.emissive.setHex(0xfbbf24);
      baseStormGlow = 1.32;
      baseTideGlow = 1.22;
      baseEmberGlow = 1.55;
      baseHaloGlow = 1.18;
    } else if (preset === 'obsidian') {
      frameMetalMat.color.setHex(0x0f1218);
      frameMetalMat.roughness = 0.36;
      accentMetalMat.color.setHex(0x1e2531);
      emberGearMat.color.setHex(0x13171f);
      plinthMat.color.setHex(0x080a0e);
      stormCrystalMat.color.setHex(0x0066cc);
      stormCoreGlowMat.emissive.setHex(0x0088ff);
      tidePrismMat.color.setHex(0x0055bb);
      tideWaveGlowMat.emissive.setHex(0x00bbff);
      emberCoreGlowMat.emissive.setHex(0xff3b00);
      orbitalHaloMat.emissive.setHex(0x60a5fa);
      baseStormGlow = 1.42;
      baseTideGlow = 1.3;
      baseEmberGlow = 1.5;
      baseHaloGlow = 1.12;
    } else {
      frameMetalMat.color.setHex(0x181f29);
      frameMetalMat.roughness = 0.3;
      accentMetalMat.color.setHex(0x2b3545);
      emberGearMat.color.setHex(0x222936);
      plinthMat.color.setHex(0x0d1016);
      stormCrystalMat.color.setHex(0x0077ee);
      stormCoreGlowMat.emissive.setHex(0x0088ff);
      tidePrismMat.color.setHex(0x0284c7);
      tideWaveGlowMat.emissive.setHex(0x0099ff);
      emberCoreGlowMat.emissive.setHex(0xff4500);
      orbitalHaloMat.emissive.setHex(0x0ea5e9);
      baseStormGlow = 1.35;
      baseStormCrystal = 0.62;
      baseTideGlow = 1.25;
      baseTideCrystal = 0.52;
      baseEmberGlow = 1.45;
      baseHaloGlow = 1.05;
    }
    syncGlow();
  };

  const allMaterials: THREE.Material[] = [
    plinthMat,
    frameMetalMat,
    accentMetalMat,
    stormCrystalMat,
    stormCoreGlowMat,
    tidePrismMat,
    tideWaveGlowMat,
    emberGearMat,
    emberCoreGlowMat,
    orbitalHaloMat,
    crystalEdgeMat,
  ];

  return {
    plinthMat,
    frameMetalMat,
    accentMetalMat,
    stormCrystalMat,
    stormCoreGlowMat,
    tidePrismMat,
    tideWaveGlowMat,
    emberGearMat,
    emberCoreGlowMat,
    orbitalHaloMat,
    crystalEdgeMat,
    applyFinishPreset,
    setGlowIntensity,
    setPulseBoost,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
