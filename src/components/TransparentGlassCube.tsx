import type { CSSProperties } from 'react';
import { useEffect, useRef, useState } from 'react';
import {
  computeGlassCubeMotion,
  type GlassCubeAdvancedConfig,
  type GlassCubeConfig,
  type GlassCubeMotionState,
  ORIGINKIT_BASE_ADVANCED,
  parseColorRgb,
  toLinearRgb,
} from '../three/glassCubePresets';

const VERT = `#version 300 es
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform mat3 uRot;
uniform float uFocal, uDist, uS, uR;
uniform float uIor, uDisp;
uniform vec3 uBg;
uniform vec3 uC0, uC1, uC2, uC3, uC4, uC5;
uniform vec3 uRim;
uniform float uRimAmt, uVein, uWarp, uNoiseScale, uSeed, uBright, uDiffuse, uAmbient;
uniform vec3 uWarmAxis;
uniform vec3 uLightDir;
uniform float uEdgeW, uEdgeAmt, uInnerEdge, uReflBoost;
uniform int uBounces;
uniform int uRelicStyle;
uniform float uGrain, uVignette, uTime;
uniform vec3 uFloatPos;

float hash3(vec3 p){
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float vnoise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s;
}
vec3 pal(float t){
  t = clamp(t, 0.0, 1.0) * 5.0;
  if (t < 1.0) return mix(uC0, uC1, t);
  if (t < 2.0) return mix(uC1, uC2, t - 1.0);
  if (t < 3.0) return mix(uC2, uC3, t - 2.0);
  if (t < 4.0) return mix(uC3, uC4, t - 3.0);
  return mix(uC4, uC5, t - 4.0);
}

vec3 studioEnv(vec3 dirW){
  vec3 d = normalize(dirW);
  float horizon = exp(-abs(d.y) * 3.6);
  vec3 sky = mix(uBg * 0.55, uBg * 1.45 + vec3(0.018, 0.036, 0.072), horizon);
  sky += mix(uRim, uC3, 0.35) * 0.045 * horizon;

  // Warm key studio softbox (upper-right-front)
  vec3 keyAxis = normalize(vec3(0.58, 0.68, 0.45));
  float keyDot = max(dot(d, keyAxis), 0.0);
  float keyBox = smoothstep(0.84, 0.94, keyDot);
  sky += vec3(1.35, 1.24, 1.08) * keyBox + vec3(0.24, 0.21, 0.17) * pow(keyDot, 9.0);

  // Cool cyan/sapphire studio strip (left-back)
  vec3 rimAxis = normalize(vec3(-0.78, 0.32, -0.52));
  float rimDot = max(dot(d, rimAxis), 0.0);
  float rimBox = smoothstep(0.82, 0.93, rimDot);
  sky += mix(vec3(0.28, 0.88, 1.38), uRim, 0.55) * rimBox + uRim * 0.28 * pow(rimDot, 7.0);

  // Overhead studio crown ring
  float topRing = smoothstep(0.82, 0.94, d.y);
  sky += vec3(0.32, 0.42, 0.58) * topRing;
  return sky;
}

vec3 renderBackdrop(vec3 roW, vec3 rdW, bool directBg){
  float horizon = exp(-abs(rdW.y) * 3.6);
  vec3 col = directBg
    ? mix(uBg * 0.55, uBg * 1.35 + vec3(0.016, 0.032, 0.064), horizon)
    : studioEnv(rdW);

  // Centered volumetric crystal aura tracking floating prism
  if (directBg){
    float auraDist = length(cross(roW - uFloatPos, rdW));
    float aura = exp(-auraDist * auraDist * 1.9);
    col += mix(uRim, uC0, 0.38) * aura * 0.18 * uBright;
  }

  // Grounded studio calibration pedestal at y = -0.82
  if (rdW.y < -0.002){
    float tf = (-0.82 - roW.y) / rdW.y;
    if (tf > 0.0 && tf < 22.0){
      vec3 fp = roW + rdW * tf;
      float r = length(fp.xz);
      float rs = length(fp.xz - uFloatPos.xz * 0.72);
      vec3 slate = mix(uBg * 1.25 + vec3(0.014, 0.022, 0.036), uBg * 0.65, smoothstep(0.4, 3.8, r));

      // Etched concentric calibration rings & 12 radial ticks
      float ring1 = smoothstep(0.014, 0.002, abs(r - 0.68));
      float ring2 = smoothstep(0.012, 0.002, abs(r - 1.04));
      float ring3 = smoothstep(0.016, 0.002, abs(r - 1.48));
      float ang = atan(fp.z, fp.x);
      float tickMask = smoothstep(0.92, 0.985, cos(ang * 12.0)) * smoothstep(0.72, 0.84, r) * (1.0 - smoothstep(1.36, 1.46, r));
      vec3 metalTrim = mix(vec3(0.22, 0.34, 0.48), uRim, 0.45);
      slate += metalTrim * (ring1 * 0.45 + ring2 * 0.38 + ring3 * 0.30 + tickMask * 0.32);

      // Soft contact shadow directly underneath floating cube (expands & softens with elevation)
      float shadowEdge = clamp(0.88 + uFloatPos.y * 1.4, 0.72, 1.08);
      float shadowDepth = clamp(0.24 + uFloatPos.y * 0.85, 0.16, 0.38);
      float contactShadow = mix(shadowDepth, 1.0, smoothstep(0.14, shadowEdge, rs));
      slate *= contactShadow;

      // Chromatic caustic light pool around the shadow perimeter (breathes with levitation altitude)
      float causticR = 0.60 + uFloatPos.y * 0.45;
      float causticBand = exp(-pow((rs - causticR) * 3.1, 2.0));
      float causticWave = 0.55 + 0.45 * sin(ang * 4.0 + uTime * 0.65);
      float causticStrength = clamp(1.0 - uFloatPos.y * 2.2, 0.80, 1.22);
      vec3 causticTint = mix(uC0, uRim, 0.5 + 0.5 * sin(ang * 2.0 - uTime * 0.4));
      slate += causticTint * causticBand * causticWave * 0.24 * causticStrength * uBright;

      // Horizon fade into studio sky
      float fog = smoothstep(2.2, 8.2, r);
      col = mix(slate, col, fog);
    }
  }
  return col;
}

vec3 marble(vec3 n, vec3 rd){
  vec3 p = n * uNoiseScale + vec3(uSeed * 1.37, uSeed * 2.11, uSeed * 0.73);
  float w = fbm(p);
  vec3 q = p + uWarp * vec3(w, -w * 0.8, w * 0.6) * 2.0;
  float v = fbm(q * 1.7);
  float g = dot(n, uWarmAxis);
  float tc = 0.5 - 0.5 * g + (v - 0.45) * 0.5 * uWarp;
  vec3 base = pal(tc);
  float bands = 0.5 + 0.5 * sin(q.y * 5.0 + q.x * 1.5 + v * 12.0);
  float vein = smoothstep(0.72, 0.97, bands) * uVein;
  vec3 col = mix(base, pal(tc + 0.18) * 0.55, vein);
  col += base * 0.28 * uVein * smoothstep(0.78, 1.0, 1.0 - bands);
  vec3 nw = normalize(uRot * n);
  vec3 vw = normalize(-(uRot * rd));
  float diff = max(dot(nw, uLightDir), 0.0);
  vec3 H = normalize(uLightDir + vw);
  float spec = pow(max(dot(nw, H), 0.0), 54.0);
  col *= uAmbient + 0.12 + uDiffuse * diff;
  col += mix(vec3(1.0), base, 0.35) * spec * 0.58;
  float f = pow(1.0 - abs(dot(n, rd)), 2.8);
  col += mix(uRim, uC1, smoothstep(-0.3, 0.3, g)) * f * (uRimAmt * 1.15);
  return col * uBright;
}

void makeRingBasis(vec3 rn, out vec3 tu, out vec3 tv){
  vec3 up = abs(rn.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  tu = normalize(cross(up, rn));
  tv = cross(rn, tu);
}

bool hitSingleRing(vec3 ro, vec3 rd, float maxT, vec3 rn, float rIn, float rOut, int mode, out float outT, out vec3 outCol){
  float denom = dot(rd, rn);
  if (abs(denom) < 1e-4) return false;
  float t = -dot(ro, rn) / denom;
  if (t <= 1e-4 || t >= maxT) return false;
  vec3 hp = ro + rd * t;
  float r = length(hp);
  if (r < rIn || r > rOut) return false;

  vec3 tu, tv;
  makeRingBasis(rn, tu, tv);
  float ang = atan(dot(hp, tv), dot(hp, tu));

  vec3 nw = normalize(uRot * (denom < 0.0 ? rn : -rn));
  vec3 vw = normalize(-(uRot * rd));
  vec3 H = normalize(uLightDir + vw);
  float diff = 0.28 + 0.72 * max(dot(nw, uLightDir), 0.0);
  float spec = pow(max(dot(nw, H), 0.0), 72.0);
  float radialT = clamp((r - rIn) / max(rOut - rIn, 1e-4), 0.0, 1.0);
  float bevel = smoothstep(0.0, 0.16, radialT) * (1.0 - smoothstep(0.84, 1.0, radialT));

  if (mode == 2){
    // Ember Gear: 12-tooth precision machined titanium-gold cog ring
    float spinAng = ang + uTime * 0.55;
    float toothWave = cos(spinAng * 12.0);
    float toothMask = smoothstep(-0.18, 0.18, toothWave);
    float maxToothR = mix(rIn + (rOut - rIn) * 0.58, rOut, toothMask);
    if (r > maxToothR) return false;

    float brush = 0.88 + 0.12 * sin(r * 190.0 + spinAng * 3.0);
    vec3 goldMetal = mix(vec3(0.42, 0.24, 0.14), vec3(0.95, 0.68, 0.28), bevel) * brush;
    vec3 envRef = studioEnv(reflect(-vw, nw));
    vec3 c = goldMetal * diff * 0.75 + envRef * 0.45 + vec3(1.0, 0.88, 0.65) * spec * 1.1;
    // Molten inner ember rim glow
    float innerGlow = exp(-pow(radialT * 4.5, 2.0));
    c += mix(uC0, uC1, 0.5) * innerGlow * 0.95;
    outT = t;
    outCol = c;
    return true;
  } else if (mode == 1){
    // Tide Prism: hexagonal chamfered cryo-sapphire lattice ring
    float hexShape = 0.88 + 0.12 * abs(cos((ang - uTime * 0.35) * 3.0));
    float maxHexR = rIn + (rOut - rIn) * hexShape;
    if (r > maxHexR) return false;

    vec3 chrome = mix(vec3(0.18, 0.42, 0.68), vec3(0.78, 0.94, 1.0), bevel);
    vec3 envRef = studioEnv(reflect(-vw, nw));
    float energyBand = 0.5 + 0.5 * sin(ang * 6.0 - uTime * 1.8);
    vec3 c = chrome * diff * 0.55 + envRef * 0.65 + vec3(0.85, 0.98, 1.0) * spec * 1.25;
    c += mix(uRim, uC5, energyBand) * (1.0 - bevel) * 0.65;
    outT = t;
    outCol = c;
    return true;
  } else {
    // Storm Core: brushed titanium gyro collar with energized arc pulse
    vec3 metal = mix(vec3(0.16, 0.20, 0.28), vec3(0.62, 0.72, 0.86), bevel);
    vec3 envRef = studioEnv(reflect(-vw, nw));
    float arc = pow(0.5 + 0.5 * sin(ang * 3.0 + uTime * 2.4), 4.0);
    vec3 c = metal * diff * 0.60 + envRef * 0.55 + vec3(0.92, 0.97, 1.0) * spec * 1.15;
    c += mix(uRim, uC0, 0.35) * (arc * 0.75 + (1.0 - bevel) * 0.55);
    outT = t;
    outCol = c;
    return true;
  }
}

bool hitRelicRings(vec3 ro, vec3 rd, float maxT, out float outT, out vec3 outCol){
  float bestT = maxT;
  bool anyHit = false;
  vec3 bestCol = vec3(0.0);

  float rBase = min(uS * 0.92, uR * 1.30);
  float a1 = uTime * 0.45;
  vec3 n1 = uRelicStyle == 2
    ? normalize(vec3(0.28 + sin(a1) * 0.18, 0.54, 0.78 + cos(a1) * 0.12))
    : normalize(vec3(sin(a1) * 0.45, 0.86, cos(a1) * 0.35));

  float t1; vec3 c1;
  if (hitSingleRing(ro, rd, bestT, n1, uR * 1.04, rBase, uRelicStyle, t1, c1)){
    bestT = t1;
    bestCol = c1;
    anyHit = true;
  }

  float a2 = -uTime * 0.32 + 1.1;
  vec3 n2 = uRelicStyle == 2
    ? normalize(vec3(0.86, sin(a2) * 0.35, -0.34))
    : normalize(vec3(0.84, sin(a2) * 0.42, cos(a2) * 0.38));
  float t2; vec3 c2;
  if (hitSingleRing(ro, rd, bestT, n2, uR * 1.08, uRelicStyle == 2 ? uR * 1.18 : rBase * 0.96, uRelicStyle, t2, c2)){
    bestT = t2;
    bestCol = c2;
    anyHit = true;
  }

  outT = bestT;
  outCol = bestCol;
  return anyHit;
}

float sgn(float x){ return x >= 0.0 ? 1.0 : -1.0; }
vec3 sinv(vec3 d){
  vec3 s = vec3(sgn(d.x), sgn(d.y), sgn(d.z));
  return 1.0 / (s * max(abs(d), vec3(1e-6)));
}
bool boxEnter(vec3 ro, vec3 rd, out float t, out vec3 n){
  vec3 inv = sinv(rd);
  vec3 t1 = (-uS - ro) * inv, t2 = (uS - ro) * inv;
  vec3 tn = min(t1, t2), tf = max(t1, t2);
  float tN = max(max(tn.x, tn.y), tn.z);
  float tF = min(min(tf.x, tf.y), tf.z);
  if (tN > tF || tF < 0.0) return false;
  t = tN;
  if (tN == tn.x) n = vec3(-sgn(rd.x), 0.0, 0.0);
  else if (tN == tn.y) n = vec3(0.0, -sgn(rd.y), 0.0);
  else n = vec3(0.0, 0.0, -sgn(rd.z));
  return true;
}
float boxExit(vec3 ro, vec3 rd, out vec3 n){
  vec3 inv = sinv(rd);
  vec3 tf = max((-uS - ro) * inv, (uS - ro) * inv);
  float t = min(min(tf.x, tf.y), tf.z);
  if (t == tf.x) n = vec3(sgn(rd.x), 0.0, 0.0);
  else if (t == tf.y) n = vec3(0.0, sgn(rd.y), 0.0);
  else n = vec3(0.0, 0.0, sgn(rd.z));
  return t;
}
float edgeDist(vec3 p, vec3 n){
  vec3 d = uS - abs(p) + abs(n) * 1000.0;
  return min(min(d.x, d.y), d.z);
}
vec3 trace(vec3 ro, vec3 rd, float ior){
  float t; vec3 n;
  if (!boxEnter(ro, rd, t, n)) return renderBackdrop(uRot * ro + uFloatPos, uRot * rd, true);
  vec3 p = ro + rd * t;
  float ci = clamp(-dot(rd, n), 0.0, 1.0);
  float F0 = pow((ior - 1.0) / (ior + 1.0), 2.0);
  float F = F0 + (1.0 - F0) * pow(1.0 - ci, 5.0);

  vec3 nw = normalize(uRot * n);
  vec3 rdw = normalize(uRot * rd);
  vec3 reflW = reflect(rdw, nw);
  vec3 col = studioEnv(reflW) * (F * 1.15);

  // Polished glass specular highlights on outer crystal face
  vec3 vw = -rdw;
  vec3 H1 = normalize(uLightDir + vw);
  vec3 H2 = normalize(normalize(vec3(-0.78, 0.34, -0.52)) + vw);
  float glassSpec = pow(max(dot(nw, H1), 0.0), 150.0) * 1.35;
  float rimSpec = pow(max(dot(nw, H2), 0.0), 90.0) * 0.55;
  col += vec3(1.0, 0.98, 0.95) * glassSpec + uRim * rimSpec;

  // Micro-bevel edge glint
  float lit = 0.38 + 0.62 * max(dot(nw, uLightDir), 0.0);
  float ed = 1.0 - smoothstep(0.0, uEdgeW, edgeDist(p, n));
  col += mix(vec3(0.95, 0.98, 1.0), uRim, 0.25) * ed * uEdgeAmt * lit;

  vec3 thr = vec3(1.0 - F);
  rd = refract(rd, n, 1.0 / ior);
  ro = p - n * 1e-4;
  vec3 glassAbsorb = uRelicStyle == 1 ? vec3(0.11, 0.05, 0.02) : (uRelicStyle == 2 ? vec3(0.03, 0.07, 0.10) : vec3(0.05, 0.04, 0.03));

  for (int i = 0; i < 8; i++){
    if (i >= uBounces) break;
    vec3 m;
    float tx = boxExit(ro, rd, m);
    float hitMax = tx;

    float b = dot(ro, rd);
    float c = dot(ro, ro) - uR * uR;
    float h = b * b - c;
    float ts = -1.0;
    if (h > 0.0){
      float cand = -b - sqrt(h);
      if (cand > 1e-4 && cand < hitMax){
        ts = cand;
        hitMax = cand;
      }
    }

    float tr; vec3 ringCol;
    if (hitRelicRings(ro, rd, hitMax, tr, ringCol)){
      thr *= exp(-glassAbsorb * tr);
      col += thr * ringCol;
      return col;
    }

    if (ts > 0.0){
      vec3 q = ro + rd * ts;
      thr *= exp(-glassAbsorb * ts);
      col += thr * marble(normalize(q), rd);
      return col;
    }

    thr *= exp(-glassAbsorb * tx);
    p = ro + rd * tx;
    col += thr * (1.0 - smoothstep(0.0, uEdgeW, edgeDist(p, m))) * uEdgeAmt * uInnerEdge;
    vec3 rt = refract(rd, -m, ior);
    vec3 rr = reflect(rd, m);
    if (dot(rt, rt) > 1e-6){
      float c2 = clamp(dot(rt, m), 0.0, 1.0);
      float Fi = F0 + (1.0 - F0) * pow(1.0 - c2, 5.0);
      Fi = mix(Fi, 1.0, uReflBoost);
      col += thr * (1.0 - Fi) * renderBackdrop(uRot * p + uFloatPos, uRot * rt, false);
      thr *= Fi;
    }
    rd = rr;
    ro = p - m * 1e-4;
  }
  return col + thr * renderBackdrop(uRot * ro + uFloatPos, uRot * rd, false);
}
float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 acesFilm(vec3 x){
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main(){
  vec2 uv = (gl_FragCoord.xy - uCenter * uRes) / max(uRes.y, 1.0);
  vec3 roW = vec3(0.0, 0.08, uDist);
  vec3 rdW = normalize(vec3(uv, -uFocal));
  mat3 inv = transpose(uRot);
  vec3 ro = inv * (roW - uFloatPos);
  vec3 rd = inv * rdW;
  vec3 col;
  float b = dot(ro, rd);
  float c = dot(ro, ro) - 3.0 * uS * uS;
  if (b * b - c < 0.0) col = renderBackdrop(roW, rdW, true);
  else if (uDisp < 0.0005) col = trace(ro, rd, uIor);
  else {
    col.r = trace(ro, rd, uIor - uDisp).r;
    col.g = trace(ro, rd, uIor).g;
    col.b = trace(ro, rd, uIor + uDisp).b;
  }
  vec2 sc = gl_FragCoord.xy / max(uRes, vec2(1.0)) - 0.5;
  sc.x *= uRes.x / max(uRes.y, 1.0);
  col *= 1.0 - uVignette * smoothstep(0.25, 0.95, length(sc));
  col = acesFilm(max(col, vec3(0.0)));
  col = pow(col, vec3(1.0 / 2.2));
  col += (h2(gl_FragCoord.xy + fract(uTime * 7.31) * 113.0) - 0.5) * uGrain * 0.18;
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const UNIFORMS = [
  'uRes',
  'uCenter',
  'uRot',
  'uFocal',
  'uDist',
  'uS',
  'uR',
  'uIor',
  'uDisp',
  'uBg',
  'uC0',
  'uC1',
  'uC2',
  'uC3',
  'uC4',
  'uC5',
  'uRim',
  'uRimAmt',
  'uVein',
  'uWarp',
  'uNoiseScale',
  'uSeed',
  'uBright',
  'uDiffuse',
  'uAmbient',
  'uWarmAxis',
  'uLightDir',
  'uEdgeW',
  'uEdgeAmt',
  'uInnerEdge',
  'uReflBoost',
  'uBounces',
  'uRelicStyle',
  'uGrain',
  'uVignette',
  'uTime',
  'uFloatPos',
] as const;

type UniformName = (typeof UNIFORMS)[number];
type UniformLocations = Record<UniformName, WebGLUniformLocation | null>;

function mul3(a: number[][], b: number[][]): number[][] {
  const r = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      r[i][j] = a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j];
    }
  }
  return r;
}

function rotX(a: number): number[][] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [
    [1, 0, 0],
    [0, c, -s],
    [0, s, c],
  ];
}

function rotY(a: number): number[][] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [
    [c, 0, s],
    [0, 1, 0],
    [-s, 0, c],
  ];
}

function rotZ(a: number): number[][] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [
    [c, -s, 0],
    [s, c, 0],
    [0, 0, 1],
  ];
}

function detectSoftwareWebGL(gl?: WebGL2RenderingContext | null): boolean {
  if (typeof document === 'undefined') return true;
  let probeCanvas: HTMLCanvasElement | null = null;
  let targetGl = gl ?? null;
  if (!targetGl) {
    probeCanvas = document.createElement('canvas');
    targetGl = probeCanvas.getContext('webgl2');
  }
  if (!targetGl) return true;
  const ext = targetGl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : targetGl.RENDERER;
  const gpu = String(targetGl.getParameter(param) || '');
  if (probeCanvas) {
    targetGl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

interface CompiledShaderProgram {
  program: WebGLProgram;
  vao: WebGLVertexArrayObject;
  vs: WebGLShader;
  fs: WebGLShader;
  locs: UniformLocations;
}

function compileShaderProgram(gl: WebGL2RenderingContext): CompiledShaderProgram | null {
  const compile = (type: number, source: string): WebGLShader | null => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };

  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  const vao = gl.createVertexArray();
  if (!vao) {
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  const locs = {} as UniformLocations;
  for (const name of UNIFORMS) {
    locs[name] = gl.getUniformLocation(program, name);
  }

  return { program, vao, vs, fs, locs };
}

function drawGlassCubeFrame(
  gl: WebGL2RenderingContext,
  compiled: CompiledShaderProgram,
  widthPx: number,
  heightPx: number,
  config: GlassCubeConfig,
  elapsedSec: number,
  dragYawRad: number,
  dragPitchRad: number,
): GlassCubeMotionState {
  const adv: GlassCubeAdvancedConfig = {
    ...ORIGINKIT_BASE_ADVANCED,
    ...config.advanced,
  };

  gl.viewport(0, 0, widthPx, heightPx);
  gl.useProgram(compiled.program);
  gl.bindVertexArray(compiled.vao);

  const deg2rad = Math.PI / 180;
  const motion = computeGlassCubeMotion(config, elapsedSec, dragYawRad, dragPitchRad);

  const rotMat = mul3(rotY(motion.yawRad), mul3(rotX(motion.pitchRad), rotZ(motion.rollRad)));
  const flatColMajor = new Float32Array([
    rotMat[0][0],
    rotMat[1][0],
    rotMat[2][0],
    rotMat[0][1],
    rotMat[1][1],
    rotMat[2][1],
    rotMat[0][2],
    rotMat[1][2],
    rotMat[2][2],
  ]);

  const warmTiltRad = adv.warmAxisTilt * deg2rad;
  const warmAngRad = adv.warmAxisAngle * deg2rad;
  const wx = Math.sin(warmTiltRad) * Math.cos(warmAngRad);
  const wy = Math.cos(warmTiltRad);
  const wz = Math.sin(warmTiltRad) * Math.sin(warmAngRad);
  const wLen = Math.hypot(wx, wy, wz) || 1;

  const lx = 0.55;
  const ly = 0.72;
  const lz = 0.65;
  const lLen = Math.hypot(lx, ly, lz);

  const fovRad = Math.max(15, Math.min(85, adv.fov)) * deg2rad;
  const focal = 0.5 / Math.tan(fovRad * 0.5);
  const cubeHalf = Math.max(0.15, (adv.cubeSize / 100) * (config.scale / 100));
  const sphereR = Math.max(0.05, Math.min(cubeHalf * 0.78, cubeHalf * (adv.sphereSize / 100)));
  const aspect = Math.max(0.4, widthPx / Math.max(1, heightPx));
  const dist = aspect < 1 ? 2.62 / Math.max(0.68, aspect * 0.92) : 2.62;
  const ior = Math.max(1.02, config.ior / 100);
  const disp = Math.max(0, (config.dispersion / 100) * 0.036);
  const relicStyleId =
    config.relicStyle === 'tide-prism' ? 1 : config.relicStyle === 'ember-gear' ? 2 : 0;

  const c0 = toLinearRgb(parseColorRgb(config.colorWarm, '#E0E542'));
  const c1 = toLinearRgb(parseColorRgb(adv.hotColor, '#FF0000'));
  const c2 = toLinearRgb(parseColorRgb(adv.pinkColor, '#FF003A'));
  const c3 = toLinearRgb(parseColorRgb(adv.magentaColor, '#9200FF'));
  const c4 = toLinearRgb(parseColorRgb(adv.violetColor, '#2700FF'));
  const c5 = toLinearRgb(parseColorRgb(config.colorCool, '#50FF00'));
  const rim = toLinearRgb(parseColorRgb(adv.rimColor, '#00E3FF'));
  const bg = toLinearRgb(parseColorRgb(config.background, '#09090B'));

  const L = compiled.locs;
  gl.uniform2f(L.uRes, widthPx, heightPx);
  gl.uniform2f(L.uCenter, adv.offsetX / 100, (adv.offsetY + 2) / 100);
  gl.uniformMatrix3fv(L.uRot, false, flatColMajor);
  gl.uniform1f(L.uFocal, focal);
  gl.uniform1f(L.uDist, dist);
  gl.uniform1f(L.uS, cubeHalf);
  gl.uniform1f(L.uR, sphereR);
  gl.uniform1f(L.uIor, ior);
  gl.uniform1f(L.uDisp, disp);
  gl.uniform3f(L.uBg, bg[0], bg[1], bg[2]);
  gl.uniform3f(L.uC0, c0[0], c0[1], c0[2]);
  gl.uniform3f(L.uC1, c1[0], c1[1], c1[2]);
  gl.uniform3f(L.uC2, c2[0], c2[1], c2[2]);
  gl.uniform3f(L.uC3, c3[0], c3[1], c3[2]);
  gl.uniform3f(L.uC4, c4[0], c4[1], c4[2]);
  gl.uniform3f(L.uC5, c5[0], c5[1], c5[2]);
  gl.uniform3f(L.uRim, rim[0], rim[1], rim[2]);
  gl.uniform1f(L.uRimAmt, (adv.rimAmount / 100) * 1.35);
  gl.uniform1f(L.uVein, adv.veinStrength / 100);
  gl.uniform1f(L.uWarp, adv.warp / 100);
  gl.uniform1f(L.uNoiseScale, adv.noiseScale / 100);
  gl.uniform1f(L.uSeed, adv.seed);
  gl.uniform1f(L.uBright, adv.brightness / 100);
  gl.uniform1f(L.uDiffuse, adv.diffuse / 100);
  gl.uniform1f(L.uAmbient, adv.ambient / 100);
  gl.uniform3f(L.uWarmAxis, wx / wLen, wy / wLen, wz / wLen);
  gl.uniform3f(L.uLightDir, lx / lLen, ly / lLen, lz / lLen);
  gl.uniform1f(L.uEdgeW, Math.max(0.002, (adv.edgeWidth / 100) * cubeHalf * 1.4));
  gl.uniform1f(L.uEdgeAmt, (adv.edgeGlint / 100) * 1.15);
  gl.uniform1f(L.uInnerEdge, adv.innerEdge / 100);
  gl.uniform1f(L.uReflBoost, adv.reflectBoost / 100);
  gl.uniform1i(L.uBounces, Math.max(1, Math.min(8, Math.round(adv.bounces))));
  gl.uniform1i(L.uRelicStyle, relicStyleId);
  gl.uniform1f(L.uGrain, adv.grain / 100);
  gl.uniform1f(L.uVignette, adv.vignette / 100);
  gl.uniform1f(L.uTime, elapsedSec);
  gl.uniform3f(L.uFloatPos, motion.floatX, motion.floatY, motion.floatZ);

  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return motion;
}

/**
 * Renders offscreen ray-traced PNG snapshots for multiple Glass Cube presets using
 * a single temporary WebGL2 context, then immediately releases the GPU context.
 */
export function renderGlassCubeSnapshots(
  items: Array<{ key: string; config: GlassCubeConfig }>,
  sizePx = 320,
): Record<string, string> {
  const results: Record<string, string> = {};
  if (typeof document === 'undefined' || items.length === 0) return results;

  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;

  const gl = canvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  if (!gl) return results;

  const compiled = compileShaderProgram(gl);
  if (!compiled) {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return results;
  }

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    drawGlassCubeFrame(gl, compiled, sizePx, sizePx, item.config, 0.35 + i * 0.45, 0, 0);
    gl.finish();
    try {
      results[item.key] = canvas.toDataURL('image/png');
    } catch {
      // Ignore snapshot encoding failures
    }
  }

  gl.deleteVertexArray(compiled.vao);
  gl.deleteProgram(compiled.program);
  gl.deleteShader(compiled.vs);
  gl.deleteShader(compiled.fs);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return results;
}

export interface TransparentGlassCubeProps {
  config: GlassCubeConfig;
  resetNonce?: number;
  compact?: boolean;
  testId?: string;
  onQuickClick?: () => void;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
}

export function TransparentGlassCube({
  config,
  resetNonce = 0,
  compact = false,
  testId = 'glass-cube-canvas',
  onQuickClick,
  className = '',
  style,
  ariaLabel = 'Interactive WebGL2 ray-traced transparent glass cube',
}: TransparentGlassCubeProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const configRef = useRef<GlassCubeConfig>(config);
  const compactRef = useRef<boolean>(compact);
  const scheduleRenderRef = useRef<(() => void) | null>(null);

  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const hoveredRef = useRef(false);
  const draggingRef = useRef(false);
  const dragYawRef = useRef(0);
  const dragPitchRef = useRef(0);
  const dragTravelRef = useRef(0);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const simTimeRef = useRef(0);

  configRef.current = config;
  compactRef.current = compact;

  useEffect(() => {
    dragYawRef.current = 0;
    dragPitchRef.current = 0;
    simTimeRef.current = 0;
    scheduleRenderRef.current?.();
  }, [resetNonce]);

  useEffect(() => {
    scheduleRenderRef.current?.();
  }, [config]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });

    if (!gl) {
      setWebglUnavailable(true);
      return;
    }

    const compiled = compileShaderProgram(gl);
    if (!compiled) {
      setWebglUnavailable(true);
      return;
    }

    const isSoftware = detectSoftwareWebGL(gl);
    const reducedMotionQuery =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    let disposed = false;
    let rafId = 0;
    let timeoutId = 0;
    let dirty = true;
    let rendering = false;
    let inView = true;
    let lastTickMs = performance.now();

    const syncCanvasSize = () => {
      const rect = wrapper.getBoundingClientRect();
      const maxPixels = compactRef.current
        ? Math.min(420, configRef.current.advanced.maxPixels || 420)
        : configRef.current.advanced.maxPixels || 1600;
      const dpr = isSoftware ? (compactRef.current ? 0.7 : 0.8) : Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.min(maxPixels, Math.max(200, Math.round(rect.width * dpr)));
      const targetH = Math.min(maxPixels, Math.max(200, Math.round(rect.height * dpr)));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        dirty = true;
      }
    };

    const scheduleFrame = () => {
      if (disposed) return;
      dirty = true;
      if (rendering) return;
      rendering = true;
      rafId = window.requestAnimationFrame(runFrame);
    };

    scheduleRenderRef.current = scheduleFrame;

    const runFrame = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0, (now - lastTickMs) / 1000));
      lastTickMs = now;

      const prefersReduced = reducedMotionQuery?.matches ?? false;
      const activeConfig = configRef.current;
      const hoverMul = hoveredRef.current ? 1 + (activeConfig.speedBoost / 100) * 1.5 : 1;

      if (!prefersReduced && !draggingRef.current && inView) {
        simTimeRef.current += dt * hoverMul;
      }

      syncCanvasSize();
      const motion = drawGlassCubeFrame(
        gl,
        compiled,
        canvas.width,
        canvas.height,
        activeConfig,
        simTimeRef.current,
        dragYawRef.current,
        dragPitchRef.current,
      );
      canvas.dataset.floatY = motion.floatY.toFixed(4);
      canvas.dataset.yawDeg = ((motion.yawRad * 180) / Math.PI).toFixed(2);
      dirty = false;

      const keepAnimating = inView && !prefersReduced && activeConfig.speed > 0;
      const finishCycle = () => {
        rendering = false;
        if (!disposed && (dirty || keepAnimating)) {
          if (isSoftware && !dirty) {
            const idleDelay = compactRef.current ? 180 : 85;
            timeoutId = window.setTimeout(() => {
              if (!disposed) {
                rendering = true;
                rafId = window.requestAnimationFrame(runFrame);
              }
            }, idleDelay);
          } else {
            rendering = true;
            rafId = window.requestAnimationFrame(runFrame);
          }
        }
      };

      if (isSoftware) {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            timeoutId = window.setTimeout(poll, 6);
          } else {
            if (sync) gl.deleteSync(sync);
            finishCycle();
          }
        };
        timeoutId = window.setTimeout(poll, 4);
      } else {
        finishCycle();
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      syncCanvasSize();
      scheduleFrame();
    });
    resizeObserver.observe(wrapper);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                inView = entry.isIntersecting;
                if (inView) {
                  lastTickMs = performance.now();
                  scheduleFrame();
                }
              }
            },
            { threshold: 0.05 },
          )
        : null;
    intersectionObserver?.observe(wrapper);

    syncCanvasSize();
    scheduleFrame();

    return () => {
      disposed = true;
      scheduleRenderRef.current = null;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
      resizeObserver.disconnect();
      intersectionObserver?.disconnect();
      gl.deleteVertexArray(compiled.vao);
      gl.deleteProgram(compiled.program);
      gl.deleteShader(compiled.vs);
      gl.deleteShader(compiled.fs);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  const glowIntensity = hovered ? Math.max(0, Math.min(1, config.hoverGlow / 100)) : 0;

  return (
    <div
      ref={wrapperRef}
      role="img"
      aria-label={ariaLabel}
      onPointerEnter={() => {
        hoveredRef.current = true;
        setHovered(true);
        scheduleRenderRef.current?.();
      }}
      onPointerLeave={() => {
        hoveredRef.current = false;
        draggingRef.current = false;
        lastPointerRef.current = null;
        setHovered(false);
        setDragging(false);
      }}
      onPointerDown={(e) => {
        draggingRef.current = true;
        dragTravelRef.current = 0;
        setDragging(true);
        lastPointerRef.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current || !lastPointerRef.current) return;
        const dx = e.clientX - lastPointerRef.current.x;
        const dy = e.clientY - lastPointerRef.current.y;
        dragTravelRef.current += Math.hypot(dx, dy);
        lastPointerRef.current = { x: e.clientX, y: e.clientY };
        const sens = (config.dragSensitivity / 100) * 0.012;
        dragYawRef.current += dx * sens;
        dragPitchRef.current = Math.max(
          -1.35,
          Math.min(1.35, dragPitchRef.current + dy * sens),
        );
        scheduleRenderRef.current?.();
      }}
      onPointerUp={(e) => {
        const wasQuickClick = draggingRef.current && dragTravelRef.current < 6;
        draggingRef.current = false;
        lastPointerRef.current = null;
        setDragging(false);
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        if (wasQuickClick) {
          onQuickClick?.();
        }
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
        lastPointerRef.current = null;
        setDragging(false);
      }}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        touchAction: 'none',
        cursor: dragging ? 'grabbing' : 'grab',
        backgroundColor: config.background,
        ...style,
      }}
      className={className}
    >
      {webglUnavailable ? (
        <div className="flex h-full w-full items-center justify-center bg-[#09090B] dark:bg-[#020103] text-xs text-zinc-400">
          WebGL2 Glass Shader Preview Ready
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          data-testid={testId}
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            filter:
              glowIntensity > 0
                ? `drop-shadow(0 0 ${Math.round(18 * glowIntensity)}px ${config.advanced.rimColor}55)`
                : 'none',
            transition: 'filter 220ms ease',
          }}
        />
      )}
    </div>
  );
}
