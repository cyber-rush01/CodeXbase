import type { CSSProperties } from 'react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { GlassCubeAnglePreset, GlassCubeFinishPreset, RelicSlug } from '../three/glassCubePresets';
import { createRelicMaterials } from '../three/materials';
import { createProceduralTextures } from '../three/proceduralTextures';
import {
  PULSE_DURATION_SEC,
  clampExplodeAmount,
  computePartTransform,
  computePulseEnvelope,
} from '../three/relicKinematics';
import { type BuiltRelicAssembly, buildRelicAssembly } from '../three/relicModels';

export interface RelicThreeCanvasProps {
  slug: RelicSlug;
  finish?: GlassCubeFinishPreset;
  glowPct?: number;
  explodePct?: number;
  autoSpin?: boolean;
  pulseNonce?: number;
  cameraPreset?: GlassCubeAnglePreset;
  resetNonce?: number;
  compact?: boolean;
  testId?: string;
  onQuickClick?: () => void;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
}

const CAMERA_PRESET_POS: Record<GlassCubeAnglePreset, [number, number, number]> = {
  hero: [0, 1.0, 5.15],
  top: [0.1, 4.75, 1.4],
  side: [4.9, 0.82, 0.98],
};

const PARTICLE_COUNT = 48;

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function RelicThreeCanvas({
  slug,
  finish = 'originkit',
  glowPct = 100,
  explodePct = 0,
  autoSpin = true,
  pulseNonce = 0,
  cameraPreset = 'hero',
  resetNonce = 0,
  compact = false,
  testId = 'relic-3d-canvas',
  onQuickClick,
  className = '',
  style,
  ariaLabel = 'Interactive 3D Relic model viewer',
}: RelicThreeCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onQuickClickRef = useRef(onQuickClick);
  onQuickClickRef.current = onQuickClick;

  const slugRef = useRef(slug);
  const finishRef = useRef(finish);
  const glowPctRef = useRef(glowPct);
  const explodePctRef = useRef(explodePct);
  const autoSpinRef = useRef(autoSpin);
  const cameraPresetRef = useRef(cameraPreset);
  const compactRef = useRef(compact);

  slugRef.current = slug;
  finishRef.current = finish;
  glowPctRef.current = glowPct;
  explodePctRef.current = explodePct;
  autoSpinRef.current = autoSpin;
  cameraPresetRef.current = cameraPreset;
  compactRef.current = compact;

  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const hoveredRef = useRef(false);
  const userInteractingRef = useRef(false);
  const dragTravelRef = useRef(0);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);

  const hooksRef = useRef<{
    setRelic?: (nextSlug: RelicSlug) => void;
    setFinish?: (nextFinish: GlassCubeFinishPreset) => void;
    setGlow?: (nextGlow: number) => void;
    setExplodeTarget?: (nextExplodePct: number) => void;
    triggerPulse?: () => void;
    setCameraTarget?: (preset: GlassCubeAnglePreset, instant?: boolean) => void;
  }>({});

  useEffect(() => {
    hooksRef.current.setRelic?.(slug);
  }, [slug]);

  useEffect(() => {
    hooksRef.current.setFinish?.(finish);
  }, [finish]);

  useEffect(() => {
    hooksRef.current.setGlow?.(glowPct);
  }, [glowPct]);

  useEffect(() => {
    hooksRef.current.setExplodeTarget?.(explodePct);
  }, [explodePct]);

  useEffect(() => {
    if (pulseNonce > 0) {
      hooksRef.current.triggerPulse?.();
    }
  }, [pulseNonce]);

  useEffect(() => {
    hooksRef.current.setCameraTarget?.(cameraPreset, false);
  }, [cameraPreset]);

  useEffect(() => {
    hooksRef.current.setCameraTarget?.(cameraPresetRef.current, true);
  }, [resetNonce]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.dataset.testid = testId;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    const handleContextRestored = () => {
      setWebglUnavailable(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const bgHex = 0x131a24;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.038);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.54;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const width = Math.max(240, container.clientWidth || 480);
    const height = Math.max(200, container.clientHeight || 420);
    renderer.setSize(width, height, false);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    const [ix, iy, iz] = CAMERA_PRESET_POS[cameraPresetRef.current];
    camera.position.set(ix, iy, iz);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableZoom = !compactRef.current;
    controls.minDistance = 2.6;
    controls.maxDistance = 6.2;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.target.set(0, -0.1, 0);
    controls.update();

    // 3-Point Studio Lighting + Studio Softboxes (GPU) + Core Glow Point Light
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0b0f17, 0.56);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e8, 1.75);
    keyLight.position.set(4.5, 5.5, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 18;
      keyLight.shadow.camera.left = -2.6;
      keyLight.shadow.camera.right = 2.6;
      keyLight.shadow.camera.top = 2.6;
      keyLight.shadow.camera.bottom = -2.6;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x60a5fa, 0.78);
    fillLight.position.set(-4.5, 2.2, 3.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rimLight.position.set(-1.5, 3.6, -4.8);
    scene.add(rimLight);

    const rectLights: THREE.RectAreaLight[] = [];
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const topSoftbox = new THREE.RectAreaLight(0xe0f2fe, 2.2, 4.2, 1.8);
      topSoftbox.position.set(0, 4.2, 1.8);
      topSoftbox.lookAt(0, 0, 0);
      scene.add(topSoftbox);
      rectLights.push(topSoftbox);

      const sideSoftbox = new THREE.RectAreaLight(0xfde68a, 1.3, 2.4, 3.0);
      sideSoftbox.position.set(3.8, 1.4, -1.5);
      sideSoftbox.lookAt(0, 0, 0);
      scene.add(sideSoftbox);
      rectLights.push(sideSoftbox);
    }

    const corePointLight = new THREE.PointLight(0x0088ff, 2.0, 8, 1.5);
    corePointLight.position.set(0, 0.15, 0.2);
    scene.add(corePointLight);

    // Optional GPU Bloom Composer (skipped cleanly on software WebGL)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftwareGl && !compactRef.current) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.36, 0.45, 0.84);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAniso);
    const materials = createRelicMaterials(isSoftwareGl, textures.brushedBumpMap);
    materials.applyFinishPreset(finishRef.current);
    materials.setGlowIntensity(glowPctRef.current);

    // Sculpted Holographic Display Pedestal + Rotating Calibration Dial (non-Z-fighting Y offsets)
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(0, -1.36, 0);
    scene.add(pedestalGroup);

    const plinthBaseGeo = new THREE.CylinderGeometry(1.52, 1.66, 0.12, 64);
    const plinthBaseMat = new THREE.MeshStandardMaterial({
      color: 0x0b1019,
      metalness: 0.86,
      roughness: 0.34,
    });
    const plinthBase = new THREE.Mesh(plinthBaseGeo, plinthBaseMat);
    plinthBase.receiveShadow = true;
    pedestalGroup.add(plinthBase);

    const dialDiscGeo = new THREE.CircleGeometry(1.48, 64);
    dialDiscGeo.rotateX(-Math.PI / 2);
    const dialDiscMat = new THREE.MeshStandardMaterial({
      map: textures.stageDialMap,
      roughness: 0.38,
      metalness: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dialDisc = new THREE.Mesh(dialDiscGeo, dialDiscMat);
    dialDisc.position.y = 0.065;
    dialDisc.receiveShadow = true;
    pedestalGroup.add(dialDisc);

    const plinthNeonRingGeo = new THREE.TorusGeometry(1.5, 0.016, 12, 72);
    plinthNeonRingGeo.rotateX(Math.PI / 2);
    const plinthNeonRingMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.1,
      roughness: 0.2,
      metalness: 0.5,
    });
    const plinthNeonRing = new THREE.Mesh(plinthNeonRingGeo, plinthNeonRingMat);
    plinthNeonRing.position.y = 0.066;
    pedestalGroup.add(plinthNeonRing);

    // Grounded contact shadow plane offset safely above dial disc (Y gap >= 0.025)
    const shadowPlaneGeo = new THREE.PlaneGeometry(2.8, 2.8);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.position.set(0, -1.26, 0);
    scene.add(shadowPlane);

    // Expanding kinetic shockwave ring triggered on Pulse Surge
    const shockwaveGeo = new THREE.TorusGeometry(1.0, 0.026, 12, 64);
    shockwaveGeo.rotateX(Math.PI / 2);
    const shockwaveMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shockwaveMesh = new THREE.Mesh(shockwaveGeo, shockwaveMat);
    shockwaveMesh.position.set(0, -1.16, 0);
    shockwaveMesh.visible = false;
    scene.add(shockwaveMesh);

    // Swirling rising energy particle aura (pre-allocated typed arrays, zero per-frame GC)
    const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
    const particleRadii = new Float32Array(PARTICLE_COUNT);
    const particleAngles = new Float32Array(PARTICLE_COUNT);
    const particleSpeeds = new Float32Array(PARTICLE_COUNT);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const r = 1.05 + ((i * 37) % 100) / 115;
      const a = (i / PARTICLE_COUNT) * Math.PI * 2 + (i % 5) * 0.4;
      const y = -1.1 + ((i * 53) % 100) / 42;
      particleRadii[i] = r;
      particleAngles[i] = a;
      particleSpeeds[i] = 0.35 + ((i * 19) % 45) / 100;
      particlePositions[i * 3] = Math.cos(a) * r;
      particlePositions[i * 3 + 1] = y;
      particlePositions[i * 3 + 2] = Math.sin(a) * r;
    }
    const particleGeo = new THREE.BufferGeometry();
    const particlePosAttr = new THREE.BufferAttribute(particlePositions, 3);
    particleGeo.setAttribute('position', particlePosAttr);
    const particleMat = new THREE.PointsMaterial({
      size: compactRef.current ? 0.14 : 0.16,
      map: textures.particleGlowMap,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    const relicAnchor = new THREE.Group();
    scene.add(relicAnchor);

    let currentAssembly: BuiltRelicAssembly | null = null;
    let basePointLightIntensity = 2.0;

    const mountRelic = (targetSlug: RelicSlug) => {
      if (currentAssembly) {
        relicAnchor.remove(currentAssembly.group);
        currentAssembly.dispose();
        currentAssembly = null;
      }
      currentAssembly = buildRelicAssembly(targetSlug, materials);
      relicAnchor.add(currentAssembly.group);

      if (targetSlug === 'ember-gear') {
        corePointLight.color.setHex(0xff7700);
        rimLight.color.setHex(0xff9f43);
        plinthNeonRingMat.color.setHex(0xfb923c);
        plinthNeonRingMat.emissive.setHex(0xf97316);
        shockwaveMat.color.setHex(0xfb923c);
        particleMat.color.setHex(0xfdba74);
        corePointLight.position.set(0, 0.25, 0.25);
      } else if (targetSlug === 'tide-prism') {
        corePointLight.color.setHex(0x00d8ff);
        rimLight.color.setHex(0x38bdf8);
        plinthNeonRingMat.color.setHex(0x22d3ee);
        plinthNeonRingMat.emissive.setHex(0x06b6d4);
        shockwaveMat.color.setHex(0x22d3ee);
        particleMat.color.setHex(0x67e8f9);
        corePointLight.position.set(0, 0.1, 0.2);
      } else {
        corePointLight.color.setHex(0x00b4ff);
        rimLight.color.setHex(0x7dd3fc);
        plinthNeonRingMat.color.setHex(0x38bdf8);
        plinthNeonRingMat.emissive.setHex(0x0ea5e9);
        shockwaveMat.color.setHex(0x38bdf8);
        particleMat.color.setHex(0x7dd3fc);
        corePointLight.position.set(0, 0, 0);
      }
    };

    mountRelic(slugRef.current);

    // Pre-allocated state & helpers for zero-GC animation loop
    const targetCamPos = new THREE.Vector3(ix, iy, iz);
    let camTransitionActive = false;
    let disposed = false;
    let frameId = 0;
    let inView = true;
    let simElapsed = 0;
    let partElapsed = 0;
    let anchorYaw = 0;
    let currentExplodeFactor = clampExplodeAmount(explodePctRef.current);
    let targetExplodeFactor = currentExplodeFactor;
    let pulseAgeSec = PULSE_DURATION_SEC + 1;
    let lastTimeMs = performance.now();

    const reducedMotionQuery =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    const onControlsStart = () => {
      userInteractingRef.current = true;
      camTransitionActive = false;
    };
    const onControlsEnd = () => {
      userInteractingRef.current = false;
    };
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('end', onControlsEnd);

    const applyGlowToLight = (pct: number, pulseBoost = 0) => {
      const glowScale = 0.22 + (Math.max(0, Math.min(150, pct)) / 100) * 0.88;
      basePointLightIntensity = 2.0 * glowScale;
      corePointLight.intensity = basePointLightIntensity + pulseBoost * 1.9;
    };
    applyGlowToLight(glowPctRef.current, 0);

    hooksRef.current.setRelic = (nextSlug) => {
      mountRelic(nextSlug);
      anchorYaw = 0;
      relicAnchor.rotation.set(0, 0, 0);
      simElapsed = 0;
      partElapsed = 0;
      pulseAgeSec = 0;
    };
    hooksRef.current.setFinish = (nextFinish) => {
      materials.applyFinishPreset(nextFinish);
    };
    hooksRef.current.setGlow = (nextGlow) => {
      materials.setGlowIntensity(nextGlow);
      applyGlowToLight(nextGlow, 0);
    };
    hooksRef.current.setExplodeTarget = (nextExplodePct) => {
      targetExplodeFactor = clampExplodeAmount(nextExplodePct);
    };
    hooksRef.current.triggerPulse = () => {
      pulseAgeSec = 0;
    };
    hooksRef.current.setCameraTarget = (preset, instant) => {
      const [px, py, pz] = CAMERA_PRESET_POS[preset] ?? CAMERA_PRESET_POS.hero;
      targetCamPos.set(px, py, pz);
      if (instant) {
        camera.position.copy(targetCamPos);
        controls.target.set(0, -0.1, 0);
        controls.update();
        anchorYaw = 0;
        relicAnchor.rotation.set(0, 0, 0);
        camTransitionActive = false;
      } else {
        camTransitionActive = true;
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      if (disposed) return;
      const w = Math.max(200, container.clientWidth);
      const h = Math.max(180, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      composer?.setSize(w, h);
      bloomPass?.setSize(w, h);
    });
    resizeObserver.observe(container);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                inView = entry.isIntersecting;
                if (inView) {
                  lastTimeMs = performance.now();
                }
              }
            },
            { threshold: 0.05 },
          )
        : null;
    intersectionObserver?.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 85);
        return;
      }
      const startedAt = performance.now();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        gl.flush();
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED && performance.now() - startedAt < 400) {
          frameId = window.setTimeout(poll, 16);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, compactRef.current ? 160 : 85);
        }
      };
      frameId = window.setTimeout(poll, 16);
    }

    function tick() {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - lastTimeMs) / 1000));
      lastTimeMs = now;

      const prefersReduced = reducedMotionQuery?.matches ?? false;

      // Update Pulse Surge Envelope
      if (pulseAgeSec < PULSE_DURATION_SEC) {
        pulseAgeSec += dt;
      }
      const pulse = computePulseEnvelope(pulseAgeSec);
      materials.setPulseBoost(pulse.glowBoost);
      applyGlowToLight(glowPctRef.current, pulse.glowBoost);
      if (bloomPass) {
        bloomPass.strength = 0.36 + pulse.glowBoost * 0.24;
      }

      if (pulse.active && pulse.ringOpacity > 0.01) {
        shockwaveMesh.visible = true;
        shockwaveMesh.scale.setScalar(pulse.ringScale);
        shockwaveMat.opacity = pulse.ringOpacity;
      } else {
        shockwaveMesh.visible = false;
      }

      // Smoothly damp Exploded View separation even while user orbits
      currentExplodeFactor = THREE.MathUtils.damp(currentExplodeFactor, targetExplodeFactor, 7.5, dt);

      if (inView && !prefersReduced) {
        const hoverBoost = hoveredRef.current ? 1.8 : 1.0;
        if (!userInteractingRef.current && autoSpinRef.current) {
          simElapsed += dt * hoverBoost;
          anchorYaw += dt * (0.36 * hoverBoost + pulse.spinBoostRadPerSec);
          relicAnchor.position.y = Math.sin(simElapsed * 1.45) * 0.062;
          relicAnchor.rotation.y = anchorYaw;
          shadowPlane.scale.setScalar(1 - relicAnchor.position.y * 0.85);
        }

        // Sub-part independent mechanical & crystal kinematics (runs even when hovering/orbiting!)
        partElapsed += dt * (autoSpinRef.current ? hoverBoost : 0.25) * (1 + pulse.glowBoost * 0.8);
        dialDisc.rotation.y -= dt * 0.16;

        // Advance swirling rising energy motes
        const posArr = particlePosAttr.array as Float32Array;
        for (let i = 0; i < PARTICLE_COUNT; i++) {
          let py = posArr[i * 3 + 1] + dt * particleSpeeds[i] * pulse.particleSpeedMul;
          if (py > 1.55) {
            py = -1.12;
          }
          const ang = particleAngles[i] + partElapsed * 0.28 + i * 0.02;
          const radialBreath = particleRadii[i] + currentExplodeFactor * 0.35;
          posArr[i * 3] = Math.cos(ang) * radialBreath;
          posArr[i * 3 + 1] = py;
          posArr[i * 3 + 2] = Math.sin(ang) * radialBreath;
        }
        particlePosAttr.needsUpdate = true;
      }

      if (currentAssembly) {
        for (const part of currentAssembly.parts) {
          const sample = computePartTransform(
            part.basePos,
            part.explodeVec,
            currentExplodeFactor,
            part.spinAxis,
            part.spinSpeed ?? 0,
            partElapsed,
            part.baseRot,
          );
          part.mesh.position.set(sample.x, sample.y, sample.z);
          if (part.spinAxis) {
            part.mesh.rotation.set(sample.rotX, sample.rotY, sample.rotZ);
          }
        }
      }

      if (camTransitionActive) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamPos.x, 7, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamPos.y, 7, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamPos.z, 7, dt);
        if (camera.position.distanceToSquared(targetCamPos) < 0.0004) {
          camera.position.copy(targetCamPos);
          camTransitionActive = false;
        }
      }

      controls.update();
      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      hooksRef.current = {};
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      intersectionObserver?.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('end', onControlsEnd);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      if (currentAssembly) {
        currentAssembly.dispose();
        currentAssembly = null;
      }
      plinthBaseGeo.dispose();
      plinthBaseMat.dispose();
      dialDiscGeo.dispose();
      dialDiscMat.dispose();
      plinthNeonRingGeo.dispose();
      plinthNeonRingMat.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      shockwaveGeo.dispose();
      shockwaveMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      composer?.dispose();
      materials.dispose();
      textures.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [testId]);

  return (
    <div
      ref={mountRef}
      role="img"
      aria-label={ariaLabel}
      onPointerEnter={() => {
        hoveredRef.current = true;
        setHovered(true);
      }}
      onPointerLeave={() => {
        hoveredRef.current = false;
        setHovered(false);
        setDragging(false);
        lastPointerRef.current = null;
      }}
      onPointerDown={(e) => {
        dragTravelRef.current = 0;
        setDragging(true);
        lastPointerRef.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!lastPointerRef.current) return;
        dragTravelRef.current += Math.hypot(
          e.clientX - lastPointerRef.current.x,
          e.clientY - lastPointerRef.current.y,
        );
        lastPointerRef.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={() => {
        const wasQuickClick = dragTravelRef.current < 6;
        lastPointerRef.current = null;
        setDragging(false);
        if (wasQuickClick) {
          hooksRef.current.triggerPulse?.();
          onQuickClickRef.current?.();
        }
      }}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        touchAction: 'none',
        cursor: dragging ? 'grabbing' : hovered ? 'grab' : 'pointer',
        backgroundColor: '#131a24',
        ...style,
      }}
      className={className}
    >
      {webglUnavailable && (
        <div className="flex h-full w-full items-center justify-center bg-[#131a24] text-xs text-zinc-400">
          3D Relic Viewer Ready
        </div>
      )}
    </div>
  );
}
