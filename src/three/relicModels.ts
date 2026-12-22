import * as THREE from 'three';
import type { RelicMaterialSet } from './materials';

export type RelicSlug = 'storm-core' | 'tide-prism' | 'ember-gear';

export interface ExplodablePart {
  mesh: THREE.Object3D;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  explodeVec: THREE.Vector3;
  spinAxis?: 'x' | 'y' | 'z';
  spinSpeed?: number;
}

export interface BuiltRelicAssembly {
  slug: RelicSlug;
  group: THREE.Group;
  parts: ExplodablePart[];
  dispose: () => void;
}

function registerPart(
  parts: ExplodablePart[],
  disposables: THREE.BufferGeometry[],
  mesh: THREE.Object3D,
  explodeVec: THREE.Vector3,
  spinAxis?: 'x' | 'y' | 'z',
  spinSpeed = 0,
  geometry?: THREE.BufferGeometry,
) {
  if (geometry) {
    disposables.push(geometry);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parts.push({
    mesh,
    basePos: mesh.position.clone(),
    baseRot: mesh.rotation.clone(),
    explodeVec,
    spinAxis,
    spinSpeed,
  });
}

function createSquareBezelShape(outerHalf: number, innerHalf: number): THREE.Shape {
  const outer = new THREE.Shape();
  outer.moveTo(-outerHalf, -outerHalf);
  outer.lineTo(outerHalf, -outerHalf);
  outer.lineTo(outerHalf, outerHalf);
  outer.lineTo(-outerHalf, outerHalf);
  outer.closePath();

  const inner = new THREE.Path();
  inner.moveTo(-innerHalf, -innerHalf);
  inner.lineTo(-innerHalf, innerHalf);
  inner.lineTo(innerHalf, innerHalf);
  inner.lineTo(innerHalf, -innerHalf);
  inner.closePath();

  outer.holes.push(inner);
  return outer;
}

function createAnnulusShape(outerR: number, innerR: number, segments = 64): THREE.Shape {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  void segments;
  return shape;
}

function createGearShape(
  teeth: number,
  outerR: number,
  rootR: number,
  boreR: number,
): THREE.Shape {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.16;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.66;
    const a4 = a0 + step * 0.84;

    const p0x = Math.cos(a0) * rootR;
    const p0y = Math.sin(a0) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, boreR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  return shape;
}

function getIcosahedronVerticesAndEdges(radius: number): {
  vertices: THREE.Vector3[];
  edges: Array<[THREE.Vector3, THREE.Vector3]>;
} {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw: Array<[number, number, number]> = [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1],
  ];

  const vertices = raw.map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize().multiplyScalar(radius));

  // Edge length of unit icosahedron scaled by radius is 2 / sqrt(1 + t^2) * radius
  const expectedEdgeLen = (2 / Math.sqrt(1 + t * t)) * radius;
  const edges: Array<[THREE.Vector3, THREE.Vector3]> = [];
  for (let i = 0; i < vertices.length; i++) {
    for (let j = i + 1; j < vertices.length; j++) {
      if (Math.abs(vertices[i].distanceTo(vertices[j]) - expectedEdgeLen) < radius * 0.05) {
        edges.push([vertices[i], vertices[j]]);
      }
    }
  }

  return { vertices, edges };
}

/**
 * 1. STORM CORE — Dark obsidian icosahedral cage enclosing a glowing electric-blue crystal core
 */
function buildStormCore(mats: RelicMaterialSet): BuiltRelicAssembly {
  const group = new THREE.Group();
  group.name = 'storm-core-assembly';
  // Tilt cleanly to frame an upper apex & front triangular facets like the canonical render
  group.rotation.set(0.24, Math.PI / 5, 0.14);

  const parts: ExplodablePart[] = [];
  const geometries: THREE.BufferGeometry[] = [];

  // Part 1: Luminous inner electric-blue crystal heart (counter-spins continuously)
  const coreGeo = new THREE.IcosahedronGeometry(0.66, 0);
  const coreMesh = new THREE.Mesh(coreGeo, mats.stormCoreGlowMat);
  group.add(coreMesh);
  registerPart(parts, geometries, coreMesh, new THREE.Vector3(0, 0.22, 0), 'y', 0.95, coreGeo);

  // Part 2: Faceted translucent sapphire-cyan outer crystal
  const crystalGeo = new THREE.IcosahedronGeometry(0.92, 0);
  const crystalMesh = new THREE.Mesh(crystalGeo, mats.stormCrystalMat);
  crystalMesh.renderOrder = 2;
  group.add(crystalMesh);
  registerPart(parts, geometries, crystalMesh, new THREE.Vector3(0, 0, 0), 'y', -0.24, crystalGeo);

  // Part 3: Crisp icy edge lines along crystal facets
  const crystalEdgesGeo = new THREE.EdgesGeometry(crystalGeo, 12);
  const crystalEdges = new THREE.LineSegments(crystalEdgesGeo, mats.crystalEdgeMat);
  group.add(crystalEdges);
  geometries.push(crystalEdgesGeo);
  registerPart(parts, geometries, crystalEdges, new THREE.Vector3(0, 0, 0), 'y', -0.24);

  // Part 4: Dual tilted counter-rotating gyroscopic energy rings around the Storm Core
  const gyroOuterGeo = new THREE.TorusGeometry(1.36, 0.022, 14, 72);
  const gyroOuter = new THREE.Mesh(gyroOuterGeo, mats.orbitalHaloMat);
  gyroOuter.rotation.set(Math.PI / 3, 0.35, 0);
  group.add(gyroOuter);
  registerPart(parts, geometries, gyroOuter, new THREE.Vector3(0, 0.25, 0), 'y', 0.65, gyroOuterGeo);

  const gyroInnerGeo = new THREE.TorusGeometry(1.24, 0.018, 12, 64);
  const gyroInner = new THREE.Mesh(gyroInnerGeo, mats.accentMetalMat);
  gyroInner.rotation.set(-Math.PI / 3.4, -0.45, Math.PI / 6);
  group.add(gyroInner);
  registerPart(parts, geometries, gyroInner, new THREE.Vector3(0, -0.22, 0), 'x', -0.52, gyroInnerGeo);

  // Part 5: Three hovering satellite crystal nodes orbiting the cage
  const shardGeo = new THREE.OctahedronGeometry(0.11, 0);
  geometries.push(shardGeo);
  const shardPivot = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3;
    const shard = new THREE.Mesh(shardGeo, mats.stormCoreGlowMat);
    shard.position.set(Math.cos(ang) * 1.48, Math.sin(ang * 2) * 0.24, Math.sin(ang) * 1.48);
    shardPivot.add(shard);
  }
  group.add(shardPivot);
  registerPart(parts, geometries, shardPivot, new THREE.Vector3(0, 0.32, 0), 'y', 0.85);

  // Part 6: Precision dark-obsidian icosahedral lattice cage (30 beveled struts + 12 flush vertex hubs)
  const cageRadius = 1.04;
  const { vertices, edges } = getIcosahedronVerticesAndEdges(cageRadius);
  const up = new THREE.Vector3(0, 1, 0);

  const strutGeo = new THREE.CylinderGeometry(0.088, 0.088, 1, 6);
  geometries.push(strutGeo);

  for (const [a, b] of edges) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());

    const strut = new THREE.Mesh(strutGeo, mats.frameMetalMat);
    strut.position.copy(mid);
    strut.quaternion.copy(quat);
    strut.scale.set(1, len + 0.04, 1);
    group.add(strut);
    registerPart(parts, geometries, strut, mid.clone().normalize().multiplyScalar(0.45));
  }

  // Secondary recessed inner dark metallic frame struts for layered bevel depth
  const innerCage = getIcosahedronVerticesAndEdges(0.95);
  const innerStrutGeo = new THREE.CylinderGeometry(0.042, 0.042, 1, 6);
  geometries.push(innerStrutGeo);

  for (const [a, b] of innerCage.edges) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());

    const innerStrut = new THREE.Mesh(innerStrutGeo, mats.plinthMat);
    innerStrut.position.copy(mid);
    innerStrut.quaternion.copy(quat);
    innerStrut.scale.set(1, len, 1);
    group.add(innerStrut);
    registerPart(parts, geometries, innerStrut, mid.clone().normalize().multiplyScalar(0.28));
  }

  // 12 flush spherical node joints seamlessly bridging strut intersections without jagged spikes
  const vertexCapGeo = new THREE.SphereGeometry(0.092, 14, 12);
  geometries.push(vertexCapGeo);
  for (const v of vertices) {
    const cap = new THREE.Mesh(vertexCapGeo, mats.frameMetalMat);
    cap.position.copy(v);
    group.add(cap);
    registerPart(parts, geometries, cap, v.clone().normalize().multiplyScalar(0.55));
  }

  return {
    slug: 'storm-core',
    group,
    parts,
    dispose: () => geometries.forEach((g) => g.dispose()),
  };
}

/**
 * 2. TIDE PRISM — Faceted cyan sapphire pyramid crystal seated inside a dark brushed-steel square bezel
 */
function buildTidePrism(mats: RelicMaterialSet): BuiltRelicAssembly {
  const group = new THREE.Group();
  group.name = 'tide-prism-assembly';
  // Rotate 45 deg so front corner & primary ridge face the camera like the canonical image
  group.rotation.set(0.1, Math.PI / 4, 0);

  const parts: ExplodablePart[] = [];
  const geometries: THREE.BufferGeometry[] = [];

  // Part 1: Brushed dark-steel square bezel frame
  const bezelGeo = new THREE.ExtrudeGeometry(createSquareBezelShape(0.84, 0.7), {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.036,
    bevelSize: 0.036,
    bevelSegments: 2,
  });
  bezelGeo.rotateX(-Math.PI / 2);
  bezelGeo.translate(0, -0.45, 0);
  const bezel = new THREE.Mesh(bezelGeo, mats.accentMetalMat);
  group.add(bezel);
  registerPart(parts, geometries, bezel, new THREE.Vector3(0, -0.18, 0), undefined, 0, bezelGeo);

  // Part 2: Deeper stepped dark metallic cradle tray seated under the crystal
  const trayGeo = new THREE.ExtrudeGeometry(createSquareBezelShape(0.74, 0.14), {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  trayGeo.rotateX(-Math.PI / 2);
  trayGeo.translate(0, -0.43, 0);
  const tray = new THREE.Mesh(trayGeo, mats.plinthMat);
  group.add(tray);
  registerPart(parts, geometries, tray, new THREE.Vector3(0, -0.1, 0), undefined, 0, trayGeo);

  // Part 3: Inner luminous cyan heart pyramid (counter-rotates smoothly inside crystal)
  const innerPyramidGeo = new THREE.CylinderGeometry(0.01, 0.54, 0.86, 4, 1);
  innerPyramidGeo.rotateY(Math.PI / 4);
  const innerPyramid = new THREE.Mesh(innerPyramidGeo, mats.tideWaveGlowMat);
  innerPyramid.position.set(0, 0.03, 0);
  group.add(innerPyramid);
  registerPart(parts, geometries, innerPyramid, new THREE.Vector3(0, 0.18, 0), 'y', -0.68, innerPyramidGeo);

  // Part 4: Mid-layer deep sapphire crystal facet tier for crisp optical banding
  const midPyramidGeo = new THREE.CylinderGeometry(0.012, 0.76, 1.12, 4, 1);
  midPyramidGeo.rotateY(Math.PI / 4);
  const midPyramid = new THREE.Mesh(midPyramidGeo, mats.stormCrystalMat);
  midPyramid.position.set(0, 0.14, 0);
  midPyramid.renderOrder = 1;
  group.add(midPyramid);
  registerPart(parts, geometries, midPyramid, new THREE.Vector3(0, 0.44, 0), undefined, 0, midPyramidGeo);

  // Part 5: Inverted lower crystal reflection core inside the bezel
  const lowerFacetGeo = new THREE.CylinderGeometry(0.58, 0.01, 0.24, 4, 1);
  lowerFacetGeo.rotateY(Math.PI / 4);
  const lowerFacet = new THREE.Mesh(lowerFacetGeo, mats.tideWaveGlowMat);
  lowerFacet.position.set(0, -0.34, 0);
  group.add(lowerFacet);
  registerPart(parts, geometries, lowerFacet, new THREE.Vector3(0, -0.32, 0), 'y', 0.45, lowerFacetGeo);

  // Part 6: Outer translucent 4-sided sapphire pyramid crystal
  const outerPyramidGeo = new THREE.CylinderGeometry(0.014, 0.96, 1.32, 4, 1);
  outerPyramidGeo.rotateY(Math.PI / 4);
  const outerPyramid = new THREE.Mesh(outerPyramidGeo, mats.tidePrismMat);
  outerPyramid.position.set(0, 0.23, 0);
  outerPyramid.renderOrder = 2;
  group.add(outerPyramid);
  registerPart(parts, geometries, outerPyramid, new THREE.Vector3(0, 0.72, 0), undefined, 0, outerPyramidGeo);

  // Part 7: Crisp cyan ridge highlights along the 4 pyramid faces
  const edgesGeo = new THREE.EdgesGeometry(outerPyramidGeo, 10);
  const edgeLines = new THREE.LineSegments(edgesGeo, mats.crystalEdgeMat);
  edgeLines.position.copy(outerPyramid.position);
  group.add(edgeLines);
  geometries.push(edgesGeo);
  registerPart(parts, geometries, edgeLines, new THREE.Vector3(0, 0.72, 0));

  // Part 8: Rotating holographic prism calibration ring & two orbiting diamond satellites
  const haloRingGeo = new THREE.TorusGeometry(1.18, 0.02, 14, 72);
  const haloRing = new THREE.Mesh(haloRingGeo, mats.orbitalHaloMat);
  haloRing.rotation.set(Math.PI / 2, 0, 0);
  haloRing.position.set(0, -0.18, 0);
  group.add(haloRing);
  registerPart(parts, geometries, haloRing, new THREE.Vector3(0, -0.05, 0), 'z', 0.55, haloRingGeo);

  const satGeo = new THREE.OctahedronGeometry(0.11, 0);
  geometries.push(satGeo);
  const satPivot = new THREE.Group();
  satPivot.position.set(0, 0.25, 0);
  for (let i = 0; i < 2; i++) {
    const a = i * Math.PI;
    const sat = new THREE.Mesh(satGeo, mats.tideWaveGlowMat);
    sat.position.set(Math.cos(a) * 1.16, 0.14 * (i === 0 ? 1 : -1), Math.sin(a) * 1.16);
    sat.scale.set(0.85, 1.45, 0.85);
    satPivot.add(sat);
  }
  group.add(satPivot);
  registerPart(parts, geometries, satPivot, new THREE.Vector3(0, 0.48, 0), 'y', 0.9);

  return {
    slug: 'tide-prism',
    group,
    parts,
    dispose: () => geometries.forEach((g) => g.dispose()),
  };
}

/**
 * 3. EMBER GEAR — 28-tooth brushed gunmetal spur gear with glowing molten orange-amber core ring
 */
function buildEmberGear(mats: RelicMaterialSet): BuiltRelicAssembly {
  const group = new THREE.Group();
  group.name = 'ember-gear-assembly';
  // Tilt forward into crisp 3/4 overhead angle matching the canonical gear render
  group.rotation.set(-Math.PI / 2 + 0.56, 0, 0.16);

  const parts: ExplodablePart[] = [];
  const geometries: THREE.BufferGeometry[] = [];

  // Part 1: Primary 28-tooth precision beveled spur gear (rotates continuously)
  const gearGeo = new THREE.ExtrudeGeometry(createGearShape(28, 1.32, 1.11, 0.85), {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  gearGeo.center();
  const gearMesh = new THREE.Mesh(gearGeo, mats.emberGearMat);
  group.add(gearMesh);
  registerPart(parts, geometries, gearMesh, new THREE.Vector3(0, 0, 0.36), 'z', 0.42, gearGeo);

  // Part 2: Recessed dark metallic web ring & inner structural shoulder
  const webGeo = new THREE.ExtrudeGeometry(createAnnulusShape(0.89, 0.62), {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  webGeo.center();
  const webMesh = new THREE.Mesh(webGeo, mats.plinthMat);
  webMesh.position.set(0, 0, -0.04);
  group.add(webMesh);
  registerPart(parts, geometries, webMesh, new THREE.Vector3(0, 0, -0.34), 'z', -0.25, webGeo);

  // Part 3: Four outer radial locking tabs cleanly recessed outside the molten channel
  const bridgeGeo = new THREE.BoxGeometry(0.13, 0.22, 0.14);
  geometries.push(bridgeGeo);
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + (i * Math.PI) / 2;
    const bridge = new THREE.Mesh(bridgeGeo, mats.frameMetalMat);
    bridge.position.set(Math.cos(angle) * 0.77, Math.sin(angle) * 0.77, -0.02);
    bridge.rotation.z = angle - Math.PI / 2;
    group.add(bridge);
    registerPart(
      parts,
      geometries,
      bridge,
      new THREE.Vector3(Math.cos(angle) * 0.35, Math.sin(angle) * 0.35, 0.22),
    );
  }

  // Part 4: Unbroken incandescent molten orange-amber ring seated cleanly around the bore
  const emberRingGeo = new THREE.TorusGeometry(0.54, 0.056, 24, 72);
  const emberRing = new THREE.Mesh(emberRingGeo, mats.emberCoreGlowMat);
  emberRing.position.set(0, 0, 0.055);
  group.add(emberRing);
  registerPart(parts, geometries, emberRing, new THREE.Vector3(0, 0, 0.56), undefined, 0, emberRingGeo);

  // Part 5: Counter-rotating inner 12-tooth sun pinion rotor inside the molten ring
  const sunGeo = new THREE.ExtrudeGeometry(createGearShape(12, 0.34, 0.25, 0.13), {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  sunGeo.center();
  const sunMesh = new THREE.Mesh(sunGeo, mats.emberCoreGlowMat);
  sunMesh.position.set(0, 0, 0.09);
  group.add(sunMesh);
  registerPart(parts, geometries, sunMesh, new THREE.Vector3(0, 0, 0.72), 'z', -1.05, sunGeo);

  // Part 6: Stepped central brushed-titanium bearing collar
  const hubPts = [
    new THREE.Vector2(0.32, -0.12),
    new THREE.Vector2(0.47, -0.12),
    new THREE.Vector2(0.47, 0.06),
    new THREE.Vector2(0.42, 0.11),
    new THREE.Vector2(0.35, 0.11),
    new THREE.Vector2(0.32, 0.05),
    new THREE.Vector2(0.32, -0.12),
  ];
  const hubGeo = new THREE.LatheGeometry(hubPts, 48);
  hubGeo.rotateX(Math.PI / 2);
  const hubMesh = new THREE.Mesh(hubGeo, mats.accentMetalMat);
  hubMesh.position.set(0, 0, 0.025);
  group.add(hubMesh);
  registerPart(parts, geometries, hubMesh, new THREE.Vector3(0, 0, 0.42), 'z', 0.3, hubGeo);

  // Part 7: Outer recessed rim trim ring & 4 planetary ember orbs
  const outerRimGeo = new THREE.TorusGeometry(0.88, 0.022, 14, 72);
  const outerRim = new THREE.Mesh(outerRimGeo, mats.accentMetalMat);
  outerRim.position.set(0, 0, 0.11);
  group.add(outerRim);
  registerPart(parts, geometries, outerRim, new THREE.Vector3(0, 0, 0.32), undefined, 0, outerRimGeo);

  const orbGeo = new THREE.SphereGeometry(0.052, 12, 10);
  geometries.push(orbGeo);
  const orbPivot = new THREE.Group();
  orbPivot.position.set(0, 0, 0.14);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const orb = new THREE.Mesh(orbGeo, mats.emberCoreGlowMat);
    orb.position.set(Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0);
    orbPivot.add(orb);
  }
  group.add(orbPivot);
  registerPart(parts, geometries, orbPivot, new THREE.Vector3(0, 0, 0.62), 'z', 0.9);

  return {
    slug: 'ember-gear',
    group,
    parts,
    dispose: () => geometries.forEach((g) => g.dispose()),
  };
}

export function buildRelicAssembly(slug: RelicSlug, mats: RelicMaterialSet): BuiltRelicAssembly {
  if (slug === 'tide-prism') return buildTidePrism(mats);
  if (slug === 'ember-gear') return buildEmberGear(mats);
  return buildStormCore(mats);
}
