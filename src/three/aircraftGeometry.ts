import * as THREE from 'three';

export interface LoftStation {
  z: number;
  cx?: number;
  cy: number;
  rx: number;
  ryTop: number;
  ryBot: number;
  /** Superellipse exponent: 2 = ellipse, 3-5 = rounded rectangle */
  powerTop: number;
  powerBot: number;
}

/**
 * Generates a closed, smoothly-shaded lofted BufferGeometry along Z stations using
 * dual-hemisphere superellipse cross-sections. Produces crisp organic fuselage,
 * cowling, and wheel-pant silhouettes with high triangle density and proper UVs.
 */
export function createLoftedShell(
  stations: LoftStation[],
  radialSegments = 48,
  capStart = true,
  capEnd = true
): THREE.BufferGeometry {
  const numStations = stations.length;
  const ringVerts = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const zMin = stations[0].z;
  const zMax = stations[numStations - 1].z;
  const zSpan = Math.max(0.0001, Math.abs(zMax - zMin));

  for (let s = 0; s < numStations; s++) {
    const st = stations[s];
    const cx = st.cx ?? 0;
    const vCoord = Math.abs(st.z - zMin) / zSpan;

    for (let r = 0; r <= radialSegments; r++) {
      const uCoord = r / radialSegments;
      const theta = uCoord * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const isTop = sinT >= 0;
      const n = isTop ? st.powerTop : st.powerBot;
      const exp = 2 / n;
      const ry = isTop ? st.ryTop : st.ryBot;

      const x = cx + Math.sign(cosT) * Math.pow(Math.abs(cosT), exp) * st.rx;
      const y = st.cy + Math.sign(sinT) * Math.pow(Math.abs(sinT), exp) * ry;

      positions.push(x, y, st.z);
      uvs.push(uCoord, vCoord);
    }
  }

  // Determine longitudinal direction so triangle winding always faces outward
  const zDir = zMax >= zMin ? 1 : -1;

  for (let s = 0; s < numStations - 1; s++) {
    const rowA = s * ringVerts;
    const rowB = (s + 1) * ringVerts;
    for (let r = 0; r < radialSegments; r++) {
      const a = rowA + r;
      const b = rowA + r + 1;
      const c = rowB + r;
      const d = rowB + r + 1;
      if (zDir > 0) {
        indices.push(a, b, c);
        indices.push(b, d, c);
      } else {
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
  }

  if (capStart) {
    const st = stations[0];
    const centerIdx = positions.length / 3;
    positions.push(st.cx ?? 0, st.cy, st.z);
    uvs.push(0.5, 0.5);
    for (let r = 0; r < radialSegments; r++) {
      if (zDir > 0) {
        indices.push(centerIdx, r + 1, r);
      } else {
        indices.push(centerIdx, r, r + 1);
      }
    }
  }

  if (capEnd) {
    const st = stations[numStations - 1];
    const rowLast = (numStations - 1) * ringVerts;
    const centerIdx = positions.length / 3;
    positions.push(st.cx ?? 0, st.cy, st.z);
    uvs.push(0.5, 0.5);
    for (let r = 0; r < radialSegments; r++) {
      if (zDir > 0) {
        indices.push(centerIdx, rowLast + r, rowLast + r + 1);
      } else {
        indices.push(centerIdx, rowLast + r + 1, rowLast + r);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an authentic Cessna 172S tapered flat spring-steel main landing gear blade
 * extending along Y from -length/2 (axle tip) to +length/2 (fuselage gear box root),
 * with beveled rectangular superellipse cross-section (chord along Z, thickness along X).
 */
export function createTaperedSpringBladeGeometry(
  length = 1.06,
  rootChord = 0.125,
  rootThick = 0.028,
  tipChord = 0.068,
  tipThick = 0.019,
  lengthSteps = 10,
  radialSegments = 20
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ringVerts = radialSegments + 1;
  const exp = 2 / 4.8; // Beveled spring-steel flat blade profile

  for (let s = 0; s <= lengthSteps; s++) {
    const t = s / lengthSteps; // 0 = bottom axle end, 1 = top fuselage root
    const y = THREE.MathUtils.lerp(-length * 0.5, length * 0.5, t);
    const halfThick = THREE.MathUtils.lerp(tipThick, rootThick, Math.pow(t, 0.85)) * 0.5;
    const halfChord = THREE.MathUtils.lerp(tipChord, rootChord, Math.pow(t, 0.88)) * 0.5;

    for (let r = 0; r <= radialSegments; r++) {
      const u = r / radialSegments;
      const th = u * Math.PI * 2;
      const cosT = Math.cos(th);
      const sinT = Math.sin(th);
      const x = Math.sign(cosT) * Math.pow(Math.abs(cosT), exp) * halfThick;
      const z = Math.sign(sinT) * Math.pow(Math.abs(sinT), exp) * halfChord;
      positions.push(x, y, z);
      uvs.push(u, t);
    }
  }

  for (let s = 0; s < lengthSteps; s++) {
    const rowA = s * ringVerts;
    const rowB = (s + 1) * ringVerts;
    for (let r = 0; r < radialSegments; r++) {
      const a = rowA + r;
      const b = rowA + r + 1;
      const c = rowB + r;
      const d = rowB + r + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Cap bottom & top ends
  const botCenter = positions.length / 3;
  positions.push(0, -length * 0.5, 0);
  uvs.push(0.5, 0);
  for (let r = 0; r < radialSegments; r++) {
    indices.push(botCenter, r, r + 1);
  }
  const topRow = lengthSteps * ringVerts;
  const topCenter = positions.length / 3;
  positions.push(0, length * 0.5, 0);
  uvs.push(0.5, 1);
  for (let r = 0; r < radialSegments; r++) {
    indices.push(topCenter, topRow + r + 1, topRow + r);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an open-bottom aerodynamic wheel pant (speed fairing) with a clean lower
 * wheel-well cutout so the tire exits smoothly down to the runway with zero clipping,
 * plus a matching recessed interior wheel-well cavity liner.
 */
export function createOpenWheelPantGeometries(
  stations: LoftStation[],
  arcSegments = 30
): { outer: THREE.BufferGeometry; innerCavity: THREE.BufferGeometry } {
  const buildShell = (radialOffset: number, reverseWinding: boolean): THREE.BufferGeometry => {
    const numStations = stations.length;
    const ringVerts = arcSegments + 1;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const zMin = stations[0].z;
    const zMax = stations[numStations - 1].z;
    const zSpan = Math.max(0.0001, Math.abs(zMax - zMin));

    // Upper-to-lower-skirt arc: leaves bottom ~105 deg open for tire clearance (-0.42 .. PI + 0.42)
    const thetaStart = -0.40;
    const thetaEnd = Math.PI + 0.40;

    for (let s = 0; s < numStations; s++) {
      const st = stations[s];
      const cx = st.cx ?? 0;
      const vCoord = Math.abs(st.z - zMin) / zSpan;
      const rx = Math.max(0.004, st.rx + radialOffset);
      const ryTop = Math.max(0.004, st.ryTop + radialOffset);
      const ryBot = Math.max(0.004, st.ryBot + radialOffset);

      for (let r = 0; r <= arcSegments; r++) {
        const frac = r / arcSegments;
        const theta = thetaStart + frac * (thetaEnd - thetaStart);
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const isTop = sinT >= 0;
        const n = isTop ? st.powerTop : st.powerBot;
        const exp = 2 / n;
        const ry = isTop ? ryTop : ryBot;

        const x = cx + Math.sign(cosT) * Math.pow(Math.abs(cosT), exp) * rx;
        const y = st.cy + Math.sign(sinT) * Math.pow(Math.abs(sinT), exp) * ry;

        positions.push(x, y, st.z);
        uvs.push(frac, vCoord);
      }
    }

    for (let s = 0; s < numStations - 1; s++) {
      const rowA = s * ringVerts;
      const rowB = (s + 1) * ringVerts;
      for (let r = 0; r < arcSegments; r++) {
        const a = rowA + r;
        const b = rowA + r + 1;
        const c = rowB + r;
        const d = rowB + r + 1;
        if (reverseWinding) {
          indices.push(a, c, b);
          indices.push(b, c, d);
        } else {
          indices.push(a, b, c);
          indices.push(b, d, c);
        }
      }
    }

    // Close tiny nose & tail tip caps
    const firstCenter = positions.length / 3;
    positions.push(stations[0].cx ?? 0, stations[0].cy, stations[0].z);
    uvs.push(0.5, 0);
    for (let r = 0; r < arcSegments; r++) {
      if (reverseWinding) {
        indices.push(firstCenter, r, r + 1);
      } else {
        indices.push(firstCenter, r + 1, r);
      }
    }

    const lastRow = (numStations - 1) * ringVerts;
    const lastCenter = positions.length / 3;
    positions.push(
      stations[numStations - 1].cx ?? 0,
      stations[numStations - 1].cy,
      stations[numStations - 1].z
    );
    uvs.push(0.5, 1);
    for (let r = 0; r < arcSegments; r++) {
      if (reverseWinding) {
        indices.push(lastCenter, lastRow + r + 1, lastRow + r);
      } else {
        indices.push(lastCenter, lastRow + r, lastRow + r + 1);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  return {
    outer: buildShell(0, false),
    innerCavity: buildShell(-0.008, true),
  };
}

/**
 * Generates an open half-shell loft (e.g. split upper cowling or lower cowling)
 * covering angle range [thetaStart, thetaEnd] with closed end caps / bulkhead rim.
 */
export function createPartialLoftShell(
  stations: LoftStation[],
  thetaStart: number,
  thetaEnd: number,
  arcSegments = 28
): THREE.BufferGeometry {
  const numStations = stations.length;
  const ringVerts = arcSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const zMin = stations[0].z;
  const zMax = stations[numStations - 1].z;
  const zSpan = Math.max(0.0001, Math.abs(zMax - zMin));

  for (let s = 0; s < numStations; s++) {
    const st = stations[s];
    const cx = st.cx ?? 0;
    const vCoord = Math.abs(st.z - zMin) / zSpan;

    for (let r = 0; r <= arcSegments; r++) {
      const frac = r / arcSegments;
      const theta = thetaStart + frac * (thetaEnd - thetaStart);
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const isTop = sinT >= 0;
      const n = isTop ? st.powerTop : st.powerBot;
      const exp = 2 / n;
      const ry = isTop ? st.ryTop : st.ryBot;

      const x = cx + Math.sign(cosT) * Math.pow(Math.abs(cosT), exp) * st.rx;
      const y = st.cy + Math.sign(sinT) * Math.pow(Math.abs(sinT), exp) * ry;

      positions.push(x, y, st.z);
      uvs.push(frac, vCoord);
    }
  }

  const zDir = zMax >= zMin ? 1 : -1;
  for (let s = 0; s < numStations - 1; s++) {
    const rowA = s * ringVerts;
    const rowB = (s + 1) * ringVerts;
    for (let r = 0; r < arcSegments; r++) {
      const a = rowA + r;
      const b = rowA + r + 1;
      const c = rowB + r;
      const d = rowB + r + 1;
      if (zDir > 0) {
        indices.push(a, b, c);
        indices.push(b, d, c);
      } else {
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
  }

  // Front bulkhead face at stations[0] so the nose cowl looks solid around the spinner
  const frontCenter = positions.length / 3;
  positions.push(stations[0].cx ?? 0, stations[0].cy, stations[0].z);
  uvs.push(0.5, 0);
  for (let r = 0; r < arcSegments; r++) {
    if (zDir > 0) {
      indices.push(frontCenter, r + 1, r);
    } else {
      indices.push(frontCenter, r, r + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Evaluates a NACA 4-digit airfoil ring (counter-clockwise around chord 0..1)
 * suitable for high-resolution tapered/twisted wing and stabilizer lofts.
 */
function sampleNaca4Ring(
  m: number,
  p: number,
  tRatio: number,
  halfPoints = 20
): [number, number][] {
  const pts: [number, number][] = [];
  // Cosine spacing clusters vertices smoothly around the leading & trailing edges
  for (let i = 0; i <= halfPoints; i++) {
    const beta = (i / halfPoints) * Math.PI;
    const xc = 0.5 * (1 - Math.cos(beta));
    const yt =
      5 *
      tRatio *
      (0.2969 * Math.sqrt(xc) -
        0.126 * xc -
        0.3516 * xc * xc +
        0.2843 * xc * xc * xc -
        0.1036 * xc * xc * xc * xc);
    let yc = 0;
    if (m > 0 && p > 0) {
      yc =
        xc < p
          ? (m / (p * p)) * (2 * p * xc - xc * xc)
          : (m / ((1 - p) * (1 - p))) * (1 - 2 * p + 2 * p * xc - xc * xc);
    }
    pts.push([xc, yc + yt]);
  }
  for (let i = halfPoints - 1; i >= 0; i--) {
    const beta = (i / halfPoints) * Math.PI;
    const xc = 0.5 * (1 - Math.cos(beta));
    const yt =
      5 *
      tRatio *
      (0.2969 * Math.sqrt(xc) -
        0.126 * xc -
        0.3516 * xc * xc +
        0.2843 * xc * xc * xc -
        0.1036 * xc * xc * xc * xc);
    let yc = 0;
    if (m > 0 && p > 0) {
      yc =
        xc < p
          ? (m / (p * p)) * (2 * p * xc - xc * xc)
          : (m / ((1 - p) * (1 - p))) * (1 - 2 * p + 2 * p * xc - xc * xc);
    }
    pts.push([xc, yc - yt]);
  }
  return pts;
}

export interface WingSpanStation {
  /** Span distance along +X (positive for right wing; mirrored externally for left) */
  spanX: number;
  /** Leading edge Z offset */
  leZ: number;
  /** Vertical offset (for dihedral & drooped Hoerner wingtip) */
  offsetY: number;
  /** Local airfoil chord in meters */
  chord: number;
  /** Local thickness multiplier */
  thicknessScale: number;
  /** Geometric washout twist in radians (nose down = negative) */
  twistRad: number;
}

/**
 * Builds a high-triangle-count lofted airfoil wing (right wing extending along +X,
 * chord along +Z, thickness along +Y) with authentic C172S taper, washout, and sculpted tip.
 */
export function createLoftedAirfoilSurface(
  stations: WingSpanStation[],
  camber = 0.02,
  camberPos = 0.4,
  thicknessRatio = 0.12,
  halfAirfoilPoints = 22
): THREE.BufferGeometry {
  const ring = sampleNaca4Ring(camber, camberPos, thicknessRatio, halfAirfoilPoints);
  const ringCount = ring.length;
  const numStations = stations.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const maxSpan = Math.max(0.001, stations[numStations - 1].spanX - stations[0].spanX);

  for (let s = 0; s < numStations; s++) {
    const st = stations[s];
    const cosTw = Math.cos(st.twistRad);
    const sinTw = Math.sin(st.twistRad);
    const uSpan = (st.spanX - stations[0].spanX) / maxSpan;

    for (let r = 0; r < ringCount; r++) {
      const [xc, yc] = ring[r];
      // Rotate about quarter-chord
      const localZ = (xc - 0.25) * st.chord;
      const localY = yc * st.chord * st.thicknessScale;
      const rotZ = localZ * cosTw - localY * sinTw;
      const rotY = localZ * sinTw + localY * cosTw;

      const x = st.spanX;
      const y = st.offsetY + rotY;
      const z = st.leZ + 0.25 * st.chord + rotZ;

      positions.push(x, y, z);
      uvs.push(uSpan, r / (ringCount - 1));
    }
  }

  for (let s = 0; s < numStations - 1; s++) {
    const rowA = s * ringCount;
    const rowB = (s + 1) * ringCount;
    for (let r = 0; r < ringCount - 1; r++) {
      const a = rowA + r;
      const b = rowA + r + 1;
      const c = rowB + r;
      const d = rowB + r + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Cap root and tip cleanly
  const capRing = (stationIdx: number, reverse: boolean) => {
    const st = stations[stationIdx];
    const row = stationIdx * ringCount;
    const centerIdx = positions.length / 3;
    positions.push(st.spanX, st.offsetY, st.leZ + st.chord * 0.42);
    uvs.push(0.5, 0.5);
    for (let r = 0; r < ringCount - 1; r++) {
      if (reverse) {
        indices.push(centerIdx, row + r + 1, row + r);
      } else {
        indices.push(centerIdx, row + r, row + r + 1);
      }
    }
  };
  capRing(0, true);
  capRing(numStations - 1, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a realistic twisted Clark-Y airfoil propeller blade extending along +Y
 * from root (y = 0.08m) to tip (y = 0.952m), with authentic pitch angle reduction.
 */
export function createTwistedPropBladeGeometry(
  length = 0.952,
  spanSteps = 22,
  halfAirfoilPoints = 14
): THREE.BufferGeometry {
  const ring = sampleNaca4Ring(0.03, 0.35, 0.14, halfAirfoilPoints);
  const ringCount = ring.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s <= spanSteps; s++) {
    const t = s / spanSteps; // 0 = hub root, 1 = blade tip
    const y = 0.08 + t * (length - 0.08);
    // Chord swells at mid-blade and tapers cleanly toward a rounded McCauley tip
    const chord =
      t < 0.18
        ? 0.055 + (t / 0.18) * 0.072
        : 0.127 * Math.pow(1 - Math.pow((t - 0.18) / 0.84, 2.3), 0.42);
    const thickScale = 1.65 - t * 1.08; // Thicker structural root, thin high-speed tip
    // Aerodynamic pitch twist: ~34 deg at root down to ~13 deg at tip
    const pitchRad = THREE.MathUtils.degToRad(34 - t * 21);
    const cosP = Math.cos(pitchRad);
    const sinP = Math.sin(pitchRad);

    for (let r = 0; r < ringCount; r++) {
      const [xc, yc] = ring[r];
      const lx = (xc - 0.38) * chord;
      const lz = yc * chord * thickScale;
      const rx = lx * cosP - lz * sinP;
      const rz = lx * sinP + lz * cosP;

      positions.push(rx, y, rz);
      uvs.push(r / (ringCount - 1), t);
    }
  }

  for (let s = 0; s < spanSteps; s++) {
    const rowA = s * ringCount;
    const rowB = (s + 1) * ringCount;
    for (let r = 0; r < ringCount - 1; r++) {
      const a = rowA + r;
      const b = rowA + r + 1;
      const c = rowB + r;
      const d = rowB + r + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Cap blade tip
  const tipRow = spanSteps * ringCount;
  const tipCenter = positions.length / 3;
  positions.push(0, length, 0);
  uvs.push(0.5, 1);
  for (let r = 0; r < ringCount - 1; r++) {
    indices.push(tipCenter, tipRow + r + 1, tipRow + r);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smoothly interpolates a LoftStation cross-section at any longitudinal z using
 * monotone smoothstep blending so adjacent fuselage panels share exact C1 curvature.
 */
export function evalLoftStationAtZ(stations: LoftStation[], z: number): LoftStation {
  if (z <= stations[0].z) return stations[0];
  const last = stations[stations.length - 1];
  if (z >= last.z) return last;

  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i];
    const b = stations[i + 1];
    if (z >= a.z && z <= b.z) {
      const tRaw = (z - a.z) / Math.max(1e-5, b.z - a.z);
      const t = tRaw * tRaw * (3 - 2 * tRaw); // smooth C1 Hermite ease
      return {
        z,
        cx: THREE.MathUtils.lerp(a.cx ?? 0, b.cx ?? 0, t),
        cy: THREE.MathUtils.lerp(a.cy, b.cy, t),
        rx: THREE.MathUtils.lerp(a.rx, b.rx, t),
        ryTop: THREE.MathUtils.lerp(a.ryTop, b.ryTop, t),
        ryBot: THREE.MathUtils.lerp(a.ryBot, b.ryBot, t),
        powerTop: THREE.MathUtils.lerp(a.powerTop, b.powerTop, t),
        powerBot: THREE.MathUtils.lerp(a.powerBot, b.powerBot, t),
      };
    }
  }
  return last;
}

/**
 * Evaluates a 3D point on the unified superellipse fuselage hull at (z, theta)
 * with optional radial skin offset (positive = outward, negative = inward wall).
 */
export function evalHullPoint(
  stations: LoftStation[],
  z: number,
  theta: number,
  radialOffset = 0
): [number, number, number] {
  const st = evalLoftStationAtZ(stations, z);
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  const isTop = sinT >= 0;
  const n = isTop ? st.powerTop : st.powerBot;
  const exp = 2 / n;
  const rx = Math.max(0.01, st.rx + radialOffset);
  const ry = Math.max(0.01, (isTop ? st.ryTop : st.ryBot) + radialOffset);
  const x = (st.cx ?? 0) + Math.sign(cosT) * Math.pow(Math.abs(cosT), exp) * rx;
  const y = st.cy + Math.sign(sinT) * Math.pow(Math.abs(sinT), exp) * ry;
  return [x, y, z];
}

export interface ContouredPatchOptions {
  zSteps?: number;
  thetaSteps?: number;
  radialOffset?: number;
  /** Wall thickness inward (0 = single-sided curved glass/stripe skin; >0 = solid contoured panel) */
  thickness?: number;
  /** Optional local pivot origin subtracted from all vertices (for hinged doors) */
  pivot?: [number, number, number];
  /** UV mapping mode: 'hull' matches fuselage aluminum sheet tiling; 'decalLeft'/'decalRight' map 0..1 reading left-to-right on port/starboard sides */
  uvMode?: 'hull' | 'decalLeft' | 'decalRight';
}

/**
 * Generates a compound-curved 3D shell or solid contoured aerospace panel (doors,
 * cheeks, B/C pillars, curved side windows, flush livery stripes) lying strictly
 * on the shared mathematical fuselage loft so every part connects smoothly with zero boxy blocks.
 */
export function createContouredHullPatch(
  stations: LoftStation[],
  zStart: number,
  zEnd: number,
  thetaStart: number,
  thetaEnd: number,
  opts: ContouredPatchOptions = {}
): THREE.BufferGeometry {
  const zSteps = opts.zSteps ?? 14;
  const thetaSteps = opts.thetaSteps ?? 12;
  const rOff = opts.radialOffset ?? 0;
  const thickness = opts.thickness ?? 0;
  const [px, py, pz] = opts.pivot ?? [0, 0, 0];
  const uvMode = opts.uvMode ?? 'hull';

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const stride = thetaSteps + 1;
  const zMin = Math.min(zStart, zEnd);
  const zMax = Math.max(zStart, zEnd);
  const tMin = Math.min(thetaStart, thetaEnd);
  const tMax = Math.max(thetaStart, thetaEnd);

  // Outer curved skin surface (vertices 0 .. outerCount-1)
  for (let iz = 0; iz <= zSteps; iz++) {
    const vz = iz / zSteps;
    const z = THREE.MathUtils.lerp(zMin, zMax, vz);
    for (let it = 0; it <= thetaSteps; it++) {
      const ut = it / thetaSteps;
      const th = THREE.MathUtils.lerp(tMin, tMax, ut);
      const [x, y, zp] = evalHullPoint(stations, z, th, rOff);
      positions.push(x - px, y - py, zp - pz);
      if (uvMode === 'decalLeft') {
        uvs.push(vz, 1 - ut);
      } else if (uvMode === 'decalRight') {
        uvs.push(1 - vz, ut);
      } else {
        uvs.push(th / (Math.PI * 2) + 0.5, (z + 3.0) / 7.5);
      }
    }
  }

  for (let iz = 0; iz < zSteps; iz++) {
    const rowA = iz * stride;
    const rowB = (iz + 1) * stride;
    for (let it = 0; it < thetaSteps; it++) {
      const a = rowA + it;
      const b = rowA + it + 1;
      const c = rowB + it;
      const d = rowB + it + 1;
      // Outward winding matches createLoftedShell (zDir > 0)
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  if (thickness > 0.0005) {
    const innerBase = positions.length / 3;
    // Inner curved wall surface
    for (let iz = 0; iz <= zSteps; iz++) {
      const vz = iz / zSteps;
      const z = THREE.MathUtils.lerp(zMin, zMax, vz);
      for (let it = 0; it <= thetaSteps; it++) {
        const ut = it / thetaSteps;
        const th = THREE.MathUtils.lerp(tMin, tMax, ut);
        const [x, y, zp] = evalHullPoint(stations, z, th, rOff - thickness);
        positions.push(x - px, y - py, zp - pz);
        uvs.push(th / (Math.PI * 2) + 0.5, (z + 3.0) / 7.5);
      }
    }

    // Inner faces (reversed winding)
    for (let iz = 0; iz < zSteps; iz++) {
      const rowA = innerBase + iz * stride;
      const rowB = innerBase + (iz + 1) * stride;
      for (let it = 0; it < thetaSteps; it++) {
        const a = rowA + it;
        const b = rowA + it + 1;
        const c = rowB + it;
        const d = rowB + it + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    // Stitch all 4 perimeter edge rims so the curved panel is watertight & solid
    // Front edge (iz = 0)
    for (let it = 0; it < thetaSteps; it++) {
      const o0 = it;
      const o1 = it + 1;
      const i0 = innerBase + it;
      const i1 = innerBase + it + 1;
      indices.push(o0, i0, o1, o1, i0, i1);
    }
    // Rear edge (iz = zSteps)
    const lastRow = zSteps * stride;
    for (let it = 0; it < thetaSteps; it++) {
      const o0 = lastRow + it;
      const o1 = lastRow + it + 1;
      const i0 = innerBase + lastRow + it;
      const i1 = innerBase + lastRow + it + 1;
      indices.push(o0, o1, i0, o1, i1, i0);
    }
    // Lower theta edge (it = 0)
    for (let iz = 0; iz < zSteps; iz++) {
      const o0 = iz * stride;
      const o1 = (iz + 1) * stride;
      const i0 = innerBase + o0;
      const i1 = innerBase + o1;
      indices.push(o0, o1, i0, o1, i1, i0);
    }
    // Upper theta edge (it = thetaSteps)
    for (let iz = 0; iz < zSteps; iz++) {
      const o0 = iz * stride + thetaSteps;
      const o1 = (iz + 1) * stride + thetaSteps;
      const i0 = innerBase + o0;
      const i1 = innerBase + o1;
      indices.push(o0, i0, o1, o1, i0, i1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a smooth curved wraparound Cessna 172S windshield patch seamlessly
 * connecting the rounded forward coaming arch (z=-1.64) up to the cabin roof header (z=-1.03).
 */
export function createCurvedWindshieldGeometry(
  uSegs = 32,
  vSegs = 16
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = bottom coaming arch, 1 = top roof header
    const halfW = THREE.MathUtils.lerp(0.558, 0.472, Math.pow(v, 0.92));
    const baseY = THREE.MathUtils.lerp(1.66, 1.98, v);
    const baseZ = THREE.MathUtils.lerp(-1.56, -1.03, v);
    const crownY = THREE.MathUtils.lerp(0.11, 0.11, v);
    const sweepZ = THREE.MathUtils.lerp(0.16, 0.05, v);

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs; // 0 = left A-pillar, 1 = right A-pillar
      const s = u * 2 - 1; // -1..1
      const arch = Math.cos(s * Math.PI * 0.5);

      const x = s * halfW;
      const y = baseY + arch * crownY;
      const z = baseZ - arch * sweepZ;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a smooth compound-curved wraparound Omni-Vision rear window shell
 * following the C172S rear cabin crown transition into the tapered tailcone.
 */
export function createCurvedOmniVisionGeometry(
  stations: LoftStation[],
  zStart = 0.55,
  zEnd = 1.06,
  uSegs = 24,
  vSegs = 10
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const z = THREE.MathUtils.lerp(zStart, zEnd, v);
    const thetaHalf = THREE.MathUtils.lerp(0.68, 0.52, v);
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const theta = Math.PI * 0.5 + (u * 2 - 1) * thetaHalf;
      const [x, y, zp] = evalHullPoint(stations, z, theta, 0.008);
      positions.push(x, y, zp);
      uvs.push(u, v);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

