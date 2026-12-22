import * as THREE from 'three';

export interface ProceduralTextureBundle {
  brushedBumpMap: THREE.CanvasTexture;
  stageDialMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  particleGlowMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureBundle {
  // 1. Brushed metallic micro-grain bump texture (linear / NoColorSpace)
  const brushedCanvas = document.createElement('canvas');
  brushedCanvas.width = 256;
  brushedCanvas.height = 256;
  const bCtx = brushedCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y++) {
    const shade = 112 + ((y * 37) % 36);
    bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bCtx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % 256;
    const y = (i * 41) % 256;
    const len = 18 + (i % 48);
    const val = i % 2 === 0 ? 156 : 96;
    bCtx.fillStyle = `rgba(${val},${val},${val},0.35)`;
    bCtx.fillRect(x, y, len, 1);
  }

  const brushedBumpMap = new THREE.CanvasTexture(brushedCanvas);
  brushedBumpMap.wrapS = THREE.RepeatWrapping;
  brushedBumpMap.wrapT = THREE.RepeatWrapping;
  brushedBumpMap.repeat.set(2, 2);
  brushedBumpMap.colorSpace = THREE.NoColorSpace;
  brushedBumpMap.anisotropy = maxAnisotropy;

  // 2. Stage calibration radial dial texture (SRGBColorSpace)
  const dialCanvas = document.createElement('canvas');
  dialCanvas.width = 1024;
  dialCanvas.height = 1024;
  const dCtx = dialCanvas.getContext('2d')!;
  const cx = 512;
  const cy = 512;

  const bgGrad = dCtx.createRadialGradient(cx, cy, 40, cx, cy, 500);
  bgGrad.addColorStop(0, '#1B2D4B');
  bgGrad.addColorStop(0.55, '#111D31');
  bgGrad.addColorStop(1, '#09101C');
  dCtx.fillStyle = bgGrad;
  dCtx.fillRect(0, 0, 1024, 1024);

  // Fine calibration rings
  const ringRadii = [145, 225, 315, 405, 468];
  ringRadii.forEach((r, idx) => {
    dCtx.beginPath();
    dCtx.arc(cx, cy, r, 0, Math.PI * 2);
    dCtx.strokeStyle = idx === 2 ? 'rgba(56, 189, 248, 0.48)' : 'rgba(148, 163, 184, 0.22)';
    dCtx.lineWidth = idx === 2 ? 3 : 1.5;
    dCtx.stroke();
  });

  // Degree tick marks around outer calibration track
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const isMid = deg % 15 === 0;
    const r0 = isMajor ? 382 : isMid ? 392 : 398;
    const r1 = 414;
    dCtx.beginPath();
    dCtx.moveTo(cx + Math.cos(rad) * r0, cy + Math.sin(rad) * r0);
    dCtx.lineTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
    dCtx.strokeStyle = isMajor ? 'rgba(56, 189, 248, 0.62)' : 'rgba(148, 163, 184, 0.26)';
    dCtx.lineWidth = isMajor ? 2.6 : 1.1;
    dCtx.stroke();
  }

  // Orthogonal crosshairs
  dCtx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
  dCtx.lineWidth = 1.5;
  dCtx.beginPath();
  dCtx.moveTo(cx - 460, cy);
  dCtx.lineTo(cx + 460, cy);
  dCtx.moveTo(cx, cy - 460);
  dCtx.lineTo(cx, cy + 460);
  dCtx.stroke();

  const stageDialMap = new THREE.CanvasTexture(dialCanvas);
  stageDialMap.colorSpace = THREE.SRGBColorSpace;
  stageDialMap.anisotropy = maxAnisotropy;

  // 3. Soft radial contact shadow texture (SRGBColorSpace)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(128, 128, 16, 128, 128, 124);
  sGrad.addColorStop(0, 'rgba(2, 6, 17, 0.85)');
  sGrad.addColorStop(0.45, 'rgba(2, 6, 17, 0.42)');
  sGrad.addColorStop(1, 'rgba(2, 6, 17, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 256, 256);

  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  // 4. Radial soft luminous spark sprite for rising energy motes
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 64;
  glowCanvas.height = 64;
  const gCtx = glowCanvas.getContext('2d')!;
  const pGrad = gCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  pGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.78)');
  pGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0.18)');
  pGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  gCtx.fillStyle = pGrad;
  gCtx.fillRect(0, 0, 64, 64);

  const particleGlowMap = new THREE.CanvasTexture(glowCanvas);
  particleGlowMap.colorSpace = THREE.SRGBColorSpace;

  return {
    brushedBumpMap,
    stageDialMap,
    contactShadowMap,
    particleGlowMap,
    dispose: () => {
      brushedBumpMap.dispose();
      stageDialMap.dispose();
      contactShadowMap.dispose();
      particleGlowMap.dispose();
    },
  };
}
