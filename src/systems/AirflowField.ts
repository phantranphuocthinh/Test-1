import { AircraftState } from '../core/AircraftState';

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface SurfaceSdfResult {
  dist: number;
  nx: number;
  ny: number;
  nz: number;
  zone: 'none' | 'fuselage' | 'wing' | 'tail';
}

export interface StreamlineSample {
  x: number;
  y: number;
  z: number;
  speedMs: number;
  cp: number;
}

const KTS_TO_MS = 0.514444;

// Exact C172S 3D geometry reference coordinates (matches C172SBuilder.ts 1:1 in meters)
export const AIRFLOW_GEOM = {
  propZ: -3.22,
  propY: 1.38,
  propRadius: 0.95,
  wingRootY: 2.09,
  wingY: 2.15,
  wingLeZ: -0.96,
  wingZ: -0.25,
  wingHalfSpan: 5.5,
  fuselageCenterY: 1.38,
  fuselageCenterZ: 0.1,
  hStabY: 1.5,
  hStabLeZ: 3.52,
  hStabHalfSpan: 1.72,
} as const;

const _sdfScratch: SurfaceSdfResult = { dist: 10, nx: 0, ny: 1, nz: 0, zone: 'none' };
const _k1: Vec3Like = { x: 0, y: 0, z: 0 };
const _k2: Vec3Like = { x: 0, y: 0, z: 0 };
const _k3: Vec3Like = { x: 0, y: 0, z: 0 };
const _k4: Vec3Like = { x: 0, y: 0, z: 0 };

/**
 * Computes exact local NACA 2412 wing spanwise geometry (dihedral, leading edge, chord,
 * and flap/aileron trailing-edge deflection) matching C172SBuilder.ts.
 */
export function getWingSectionAtSpan(
  absX: number,
  sideSign: number,
  flapsDeg: number,
  aileronInput: number
): {
  leZ: number;
  chord: number;
  yCenter: number;
  camberBoost: number;
  teDrop: number;
} {
  // Dihedral rise (~1.75 deg) & wing taper beyond x = 2.55m
  const yCenter = 2.095 + Math.min(absX, 5.28) * 0.0275;
  const taperT = Math.max(0, Math.min(1, (absX - 2.55) / (5.3 - 2.55)));
  const leZ = -0.96 + taperT * 0.21;
  const chord = 1.52 - taperT * 0.44;

  // Inboard slotted flaps: |x| in [0.64, 2.55]
  const inFlap = absX >= 0.60 && absX <= 2.58;
  const flapRad = inFlap ? (flapsDeg * Math.PI) / 180 : 0;

  // Outboard Frise ailerons: |x| in [2.62, 4.98], differential left/right deflection
  const inAil = absX >= 2.60 && absX <= 4.98;
  // Positive aileronInput rolls right -> left aileron down (+lift), right aileron up (-lift)
  const ailRad = inAil ? -sideSign * aileronInput * 0.34 : 0;

  const teDeflect = flapRad * 0.92 + ailRad * 0.72;
  const teDrop = Math.sin(teDeflect) * chord * 0.28;
  const camberBoost = (flapRad / 0.52) * 0.95 + (ailRad / 0.34) * 0.42;

  return { leZ, chord, yCenter, camberBoost, teDrop };
}

/**
 * Evaluates an analytic signed-distance field (SDF) and outward unit normal for the
 * stationary C172S fuselage, cowling, NACA 2412 high wing (with live flap camber),
 * and horizontal stabilizer. Returns positive distance outside the airframe, <= 0 inside.
 */
export function evaluateAircraftSdf(
  x: number,
  y: number,
  z: number,
  flapsDeg: number,
  aileronInput: number,
  out: SurfaceSdfResult
): SurfaceSdfResult {
  let bestDist = 999;
  let nx = 0;
  let ny = 1;
  let nz = 0;
  let zone: SurfaceSdfResult['zone'] = 'none';

  // 1. Fuselage + Engine Cowling + Tapered Tailcone (z in [-3.08, +4.46])
  if (z >= -3.45 && z <= 4.75 && Math.abs(x) < 1.5 && y > 0.4 && y < 2.6) {
    let cy = 1.44;
    let rx = 0.58;
    let ryTop = 0.58;
    let ryBot = 0.52;

    if (z < -1.68) {
      // Engine cowling taper (-3.06 spinner base to -1.68 firewall)
      const t = Math.max(0, Math.min(1, (z + 3.06) / 1.38));
      const s = Math.pow(t, 0.62);
      cy = 1.38 - 0.03 * t;
      rx = 0.16 + 0.40 * s;
      ryTop = 0.16 + 0.28 * s;
      ryBot = 0.16 + 0.28 * s;
    } else if (z <= 0.52) {
      // Main cabin box + roof crown
      const roofSlope = z < -1.04 ? Math.max(0, (z + 1.68) / 0.64) : 1.0;
      cy = 1.38 + 0.08 * roofSlope;
      rx = 0.60;
      ryTop = 0.43 + 0.26 * roofSlope;
      ryBot = 0.49;
    } else {
      // Tapered tailcone (+0.52 to +4.46)
      const t = Math.max(0, Math.min(1, (z - 0.52) / 3.94));
      cy = 1.46 + 0.03 * t;
      rx = Math.max(0.05, 0.59 * (1 - t * 0.92));
      ryTop = Math.max(0.06, 0.58 * (1 - t * 0.88));
      ryBot = Math.max(0.06, 0.54 * (1 - t * 0.88));
    }

    const ry = y >= cy ? ryTop : ryBot;
    const ex = x / rx;
    const ey = (y - cy) / ry;
    const radial = Math.sqrt(ex * ex + ey * ey + 1e-6);
    const radialDist = (radial - 1.0) * Math.min(rx, ry);
    // Axial cap distance
    const capZ = z < -3.06 ? -3.06 - z : z > 4.46 ? z - 4.46 : 0;
    const fDist = capZ > 0 ? Math.sqrt(Math.max(0, radialDist) ** 2 + capZ ** 2) : radialDist;

    if (fDist < bestDist) {
      bestDist = fDist;
      zone = 'fuselage';
      const gx = ex / rx;
      const gy = ey / ry;
      const gz = z < -3.06 ? -1.4 : z > 4.46 ? 1.0 : z < -1.68 ? -0.32 : z > 0.52 ? 0.14 : 0;
      const gLen = Math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-6;
      nx = gx / gLen;
      ny = gy / gLen;
      nz = gz / gLen;
    }
  }

  // 2. High Wing (Exact NACA 2412 Camber + Thickness + Deployed Flap/Aileron Trailing Edge)
  const absX = Math.abs(x);
  if (absX <= AIRFLOW_GEOM.wingHalfSpan + 0.4 && z >= -1.4 && z <= 1.2 && y > 1.55 && y < 2.85) {
    const side = x >= 0 ? 1 : -1;
    const sec = getWingSectionAtSpan(absX, side, flapsDeg, aileronInput);
    const uRaw = (z - sec.leZ) / sec.chord;
    const u = Math.max(0, Math.min(1, uRaw));

    // NACA 2412 camber line + half-thickness envelope
    const yc =
      u < 0.4
        ? (0.02 / 0.16) * (0.8 * u - u * u) * sec.chord
        : (0.02 / 0.36) * (0.2 + 0.8 * u - u * u) * sec.chord;
    const yt =
      5 *
      0.12 *
      sec.chord *
      (0.2969 * Math.sqrt(u + 1e-4) - 0.126 * u - 0.3516 * u * u + 0.2843 * u * u * u - 0.1015 * u * u * u * u);

    // Smooth downward trailing-edge drop over last 28% chord when flap/aileron is deflected
    const teFrac = Math.max(0, (u - 0.72) / 0.28);
    const meanY = sec.yCenter + yc - teFrac * sec.teDrop;
    const dy = y - meanY;
    const dzOutside = z < sec.leZ ? sec.leZ - z : z > sec.leZ + sec.chord ? z - (sec.leZ + sec.chord) : 0;
    const dxOutside = absX > AIRFLOW_GEOM.wingHalfSpan ? absX - AIRFLOW_GEOM.wingHalfSpan : 0;

    const surfDy = Math.abs(dy) - (yt + 0.015);
    const wDist =
      dzOutside > 0 || dxOutside > 0
        ? Math.sqrt(Math.max(0, surfDy) ** 2 + dzOutside ** 2 + dxOutside ** 2)
        : surfDy;

    if (wDist < bestDist) {
      bestDist = wDist;
      zone = 'wing';
      if (dzOutside > 0.01 && Math.abs(dy) < yt + 0.08) {
        nx = dxOutside > 0 ? side : 0;
        ny = dy >= 0 ? 0.35 : -0.35;
        nz = z < sec.leZ ? -0.94 : 0.94;
      } else {
        // Surface normal follows airfoil upper/lower slope
        const slopeZ = u < 0.25 ? -0.22 : 0.14 + (teFrac > 0 ? sec.teDrop / (sec.chord * 0.28) : 0);
        const sSign = dy >= 0 ? 1 : -1;
        nx = dxOutside > 0 ? side * 0.5 : 0;
        ny = sSign;
        nz = sSign * slopeZ;
      }
      const nLen = Math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
    }
  }

  // 3. Horizontal Stabilizer (z in [3.52, 4.56], |x| <= 1.72, y ≈ 1.50)
  if (absX <= AIRFLOW_GEOM.hStabHalfSpan + 0.25 && z >= 3.35 && z <= 4.75 && Math.abs(y - 1.5) < 0.35) {
    const dzOut = z < 3.52 ? 3.52 - z : z > 4.54 ? z - 4.54 : 0;
    const dxOut = absX > AIRFLOW_GEOM.hStabHalfSpan ? absX - AIRFLOW_GEOM.hStabHalfSpan : 0;
    const dy = y - 1.5;
    const tDist =
      dzOut > 0 || dxOut > 0
        ? Math.sqrt(Math.max(0, Math.abs(dy) - 0.04) ** 2 + dzOut ** 2 + dxOut ** 2)
        : Math.abs(dy) - 0.04;
    if (tDist < bestDist) {
      bestDist = tDist;
      zone = 'tail';
      nx = 0;
      ny = dy >= 0 ? 1 : -1;
      nz = z < 3.52 ? -0.4 : 0;
      const nLen = Math.sqrt(ny * ny + nz * nz);
      ny /= nLen;
      nz /= nLen;
    }
  }

  out.dist = bestDist;
  out.nx = nx;
  out.ny = ny;
  out.nz = nz;
  out.zone = zone;
  return out;
}

/**
 * Pushes a particle or streamline vertex strictly outside the aircraft boundary skin
 * so no streamline or particle ever penetrates the 3D fuselage, cowling, or wing.
 */
export function projectOutsideAircraftSurface(
  pos: Vec3Like,
  state: AircraftState,
  clearance = 0.045
): boolean {
  const sdf = evaluateAircraftSdf(
    pos.x,
    pos.y,
    pos.z,
    state.inspection.flapsDeg,
    state.inspection.controlTestAileron,
    _sdfScratch
  );
  if (sdf.dist < clearance) {
    const push = clearance - sdf.dist;
    pos.x += sdf.nx * push;
    pos.y = Math.max(0.12, pos.y + sdf.ny * push);
    pos.z += sdf.nz * push;
    return true;
  }
  return false;
}

/**
 * Evaluates the real-time surface-coupled 3D aerodynamic velocity field (m/s) around the C172S:
 *  - Atmospheric freestream wind with vertical boundary-layer shear
 *  - Blade-element / actuator-disk propeller slipstream (upstream suction, downstream contraction,
 *    axial momentum jump, and clockwise helical swirl hugging the fuselage)
 *  - Lifting-line bound wing circulation with live NACA 2412 camber acceleration, inboard flap
 *    downwash boost, and differential left/right aileron roll circulation
 *  - Empennage elevator & rudder wake deflection
 *  - Burnham-Hallock counter-rotating wingtip vortices rolling off x = ±5.50 m
 *  - Impermeable solid-body tangency enforcement on the exact C172S fuselage, cowling, and wing
 */
export function sampleAirflowVelocity(
  x: number,
  y: number,
  z: number,
  state: AircraftState,
  timeSec: number,
  out: Vec3Like
): Vec3Like {
  const w = state.weather;
  const af = state.airflow;
  const insp = state.inspection;
  const rpm = state.engine.rpm;

  let vx = 0;
  let vy = 0;
  let vz = 0;

  // 1. Environmental Freestream Wind (with ground boundary-layer shear)
  let baseWindMs = Math.max(2.2, w.effectiveWindKts * KTS_TO_MS);
  if (!af.isolatePropFlow && !af.isolateWingtipVortices) {
    const groundLayer = Math.min(1, Math.pow(Math.max(0.15, y) / 1.2, 0.22));
    const shearFactor = groundLayer * (1 + w.windShear * 0.35 * Math.max(0, (y - 1.2) / 3.5));
    const windSpeedMs = baseWindMs * shearFactor;
    const dirRad = (w.windDirectionDeg * Math.PI) / 180;
    vx += -Math.sin(dirRad) * windSpeedMs;
    vz += Math.cos(dirRad) * windSpeedMs;
  } else {
    baseWindMs = Math.max(4.5, w.effectiveWindKts * KTS_TO_MS);
  }

  // 2. Actuator-Disk Propeller Slipstream (Axial Momentum + Contraction + Helical Swirl)
  if (af.layers.propSlipstream || af.isolatePropFlow) {
    const rpmNorm = Math.max(0, Math.min(1.15, rpm / 2400));
    if (rpmNorm > 0.02) {
      const dzProp = z - AIRFLOW_GEOM.propZ;
      const dxProp = x;
      const dyProp = y - AIRFLOW_GEOM.propY;
      const rProp = Math.sqrt(dxProp * dxProp + dyProp * dyProp);

      // Slipstream contracts slightly right behind disc (momentum theory) then diffuses aft
      const contract = dzProp > 0 ? 0.88 + 0.12 * Math.exp(-dzProp * 0.9) + dzProp * 0.042 : 1.08;
      const radiusAtZ = AIRFLOW_GEOM.propRadius * contract;
      const radialFalloff = Math.exp(-Math.pow(rProp / radiusAtZ, 2.4));
      const axialProfile =
        dzProp < -2.2
          ? 0
          : dzProp < 0
            ? Math.exp(dzProp * 1.45) * 0.52 // upstream intake suction
            : Math.exp(-dzProp * 0.12); // high-speed accelerated slipstream

      const slipAxialMs = 28.0 * rpmNorm * radialFalloff * axialProfile;
      vz += slipAxialMs;

      // Inward radial contraction immediately upstream & right behind prop plane
      if (dzProp > -1.4 && dzProp < 1.2 && rProp > 0.14) {
        const pull = -2.8 * rpmNorm * Math.exp(-Math.abs(dzProp) * 1.1) * radialFalloff;
        vx += (dxProp / rProp) * pull;
        vy += (dyProp / rProp) * pull;
      }

      // Clockwise helical swirl (pilot perspective looking forward along -Z)
      if (dzProp > -0.15 && rProp > 0.08) {
        const swirlSpeed = 8.4 * rpmNorm * radialFalloff * axialProfile * Math.min(1.1, rProp / (radiusAtZ * 0.72));
        vx += (dyProp / rProp) * swirlSpeed;
        vy += (-dxProp / rProp) * swirlSpeed;
      }
    }
  }

  // 3. Lifting-Line NACA 2412 Wing Circulation + Live Flap & Aileron Deflection
  if (!af.isolatePropFlow && !af.isolateWingtipVortices) {
    const freestreamMag = Math.sqrt(vx * vx + vz * vz);
    const absX = Math.abs(x);

    if (absX <= AIRFLOW_GEOM.wingHalfSpan * 1.12 && freestreamMag > 0.5) {
      const side = x >= 0 ? 1 : -1;
      const sec = getWingSectionAtSpan(absX, side, insp.flapsDeg, insp.controlTestAileron);
      const quarterChordZ = sec.leZ + sec.chord * 0.28;
      const dzWing = z - quarterChordZ;
      const dyWing = y - (sec.yCenter + 0.03);
      const distSq = dzWing * dzWing + dyWing * dyWing + 0.11;

      // Elliptical spanwise lift distribution + strong local circulation jump over flaps/ailerons
      const spanRatio = Math.min(0.99, absX / (AIRFLOW_GEOM.wingHalfSpan * 1.06));
      const elliptical = Math.sqrt(Math.max(0, 1 - spanRatio * spanRatio));
      const gamma = 0.72 * freestreamMag * (1.0 + sec.camberBoost) * elliptical;

      // Bound vortex: strong Bernoulli acceleration on upper camber (dy > 0), upwash ahead, downwash aft
      vz += (gamma * dyWing) / (distSq * 1.85);
      vy += (-gamma * (dzWing - 0.12)) / (distSq * 2.05);

      // Trailing-edge flap & aileron physical jet-deflection wake behind the wing
      const aftOfTe = z - (sec.leZ + sec.chord * 0.78);
      if (aftOfTe > -0.25 && aftOfTe < 4.5 && Math.abs(dyWing) < 1.35) {
        const wakeEnv =
          Math.exp(-Math.pow(dyWing + Math.max(0, aftOfTe) * 0.16, 2) / 0.42) *
          Math.exp(-Math.max(0, aftOfTe) * 0.36);
        const downwashAngle = 0.09 + sec.camberBoost * 0.36;
        vy -= freestreamMag * downwashAngle * wakeEnv * elliptical;
      }
    }

    // Empennage elevator & rudder live local wake deflection
    if (z > 3.2 && z < 6.8 && Math.abs(x) < 1.9 && y > 1.0 && y < 3.1) {
      const tailEnv = Math.exp(-Math.pow(Math.max(0, z - 4.15), 2) / 2.2);
      if (Math.abs(y - 1.5) < 0.65 && Math.abs(x) < 1.75) {
        // Elevator pitch deflection bends wake up/down
        vy += insp.controlTestElevator * freestreamMag * 0.32 * tailEnv;
      }
      if (Math.abs(x) < 0.55 && y > 1.5 && y < 3.0) {
        // Rudder deflection bends wake laterally
        vx += insp.controlTestRudder * freestreamMag * 0.32 * tailEnv;
      }
    }
  }

  // 4. Burnham-Hallock Counter-Rotating Wingtip Vortices (exact tips x = ±5.50 m, y = 2.22 m)
  if (af.layers.wingtipVortices || af.isolateWingtipVortices) {
    const tipZ = AIRFLOW_GEOM.wingLeZ + 0.92;
    const dzTip = z - tipZ;
    if (dzTip > -0.45) {
      const speedDriver = Math.max(
        3.8,
        w.effectiveWindKts * KTS_TO_MS + (rpm / 2400) * 6.5
      );
      const flapFactor = 1.0 + (insp.flapsDeg / 30) * 0.48;
      const decay = Math.exp(-Math.max(0, dzTip) * 0.085);
      const vortexStrength = speedDriver * 0.26 * flapFactor * decay;
      const coreRadius = 0.22 + Math.max(0, dzTip) * 0.024;
      const tipY = 2.21 - (0.038 + (insp.flapsDeg / 30) * 0.035) * Math.max(0, dzTip);

      // Right wingtip (+X): counter-clockwise from aft (+Z) -> up outboard, down inboard
      const dxR = x - AIRFLOW_GEOM.wingHalfSpan;
      const dyR = y - tipY;
      const rR2 = dxR * dxR + dyR * dyR;
      if (rR2 > 0.0001) {
        const tangR = (vortexStrength * Math.sqrt(rR2)) / (rR2 + coreRadius * coreRadius);
        const invR = 1 / Math.sqrt(rR2);
        vx += -dyR * invR * tangR;
        vy += dxR * invR * tangR;
      }

      // Left wingtip (-X): opposite circulation
      const dxL = x + AIRFLOW_GEOM.wingHalfSpan;
      const dyL = y - tipY;
      const rL2 = dxL * dxL + dyL * dyL;
      if (rL2 > 0.0001) {
        const tangL = (vortexStrength * Math.sqrt(rL2)) / (rL2 + coreRadius * coreRadius);
        const invL = 1 / Math.sqrt(rL2);
        vx += dyL * invL * tangL;
        vy += -dxL * invL * tangL;
      }

      if (af.isolateWingtipVortices) {
        vz += Math.max(4.5, w.effectiveWindKts * KTS_TO_MS);
      }
    }
  }

  // 5. Divergence-Free Curl Turbulence Eddies
  if (af.layers.turbulence && w.turbulence > 0.02) {
    const amp = w.turbulence * 4.2;
    const f = 0.72;
    const wt = timeSec * 2.2;
    vx += amp * Math.sin(y * f + wt) * Math.cos(z * f * 0.8 - wt * 0.6);
    vy += amp * Math.sin(z * f * 0.9 + wt * 0.8) * Math.cos(x * f + wt * 0.5);
    vz += amp * 0.65 * Math.cos(x * f * 0.7 - wt) * Math.sin(y * f * 1.1 + wt * 0.4);
  }

  // 6. Impermeable Solid-Body Boundary Tangency Enforcement (Real Aircraft Surface Coupling)
  // Smoothly cancels inward normal velocity & accelerates tangential flow around the exact airframe
  const sdf = evaluateAircraftSdf(x, y, z, insp.flapsDeg, insp.controlTestAileron, _sdfScratch);
  const boundaryThickness = 0.28;
  if (sdf.dist < boundaryThickness) {
    const prox = Math.max(0, Math.min(1, 1 - sdf.dist / boundaryThickness));
    const vDotN = vx * sdf.nx + vy * sdf.ny + vz * sdf.nz;
    if (vDotN < 0) {
      // Remove inward penetration component smoothly so streamlines curve tightly over the skin
      const remove = vDotN * Math.min(1.0, prox * 1.35);
      vx -= remove * sdf.nx;
      vy -= remove * sdf.ny;
      vz -= remove * sdf.nz;
      // Potential-flow tangential acceleration around curved surface (continuity conservation)
      const boost = 1 + prox * 0.16;
      vx *= boost;
      vy *= boost;
      vz *= boost;
    }
    if (sdf.dist < 0.14) {
      // Smooth continuous outward recovery near skin (prevents RK4 wake zig-zag/kinks)
      const k = Math.max(0, Math.min(1, (0.14 - sdf.dist) / 0.14));
      const pushSpeed = k * k * Math.max(1.2, baseWindMs * 0.34);
      vx += sdf.nx * pushSpeed;
      vy += sdf.ny * pushSpeed;
      vz += sdf.nz * pushSpeed;
    }
  }

  // 7. Ground-plane impermeability
  if (y < 0.25 && vy < 0) {
    vy *= Math.max(0, y / 0.25);
  }

  out.x = vx;
  out.y = vy;
  out.z = vz;
  return out;
}

/**
 * Integrates a smooth 3D aerodynamic streamline via 4th-order Runge-Kutta (RK4)
 * with exact solid-body aircraft surface non-penetration and live Bernoulli Cp calculation.
 */
export function integrateStreamlineRK4(
  startX: number,
  startY: number,
  startZ: number,
  steps: number,
  stepLen: number,
  state: AircraftState,
  timeSec: number,
  out: StreamlineSample[]
): StreamlineSample[] {
  const vInf = Math.max(2.2, state.weather.effectiveWindKts * KTS_TO_MS);
  const vInfSq = vInf * vInf;

  const pos = { x: startX, y: startY, z: startZ };
  projectOutsideAircraftSurface(pos, state, 0.05);

  for (let i = 0; i < steps; i++) {
    sampleAirflowVelocity(pos.x, pos.y, pos.z, state, timeSec, _k1);
    const m1 = Math.sqrt(_k1.x * _k1.x + _k1.y * _k1.y + _k1.z * _k1.z) + 1e-4;
    const cp = Math.max(-1.6, Math.min(1.0, 1.0 - (m1 * m1) / vInfSq));

    if (out[i]) {
      out[i].x = pos.x;
      out[i].y = pos.y;
      out[i].z = pos.z;
      out[i].speedMs = m1;
      out[i].cp = cp;
    } else {
      out[i] = { x: pos.x, y: pos.y, z: pos.z, speedMs: m1, cp };
    }

    const dtStep = stepLen / m1;
    const halfDt = dtStep * 0.5;

    sampleAirflowVelocity(
      pos.x + _k1.x * halfDt,
      Math.max(0.14, pos.y + _k1.y * halfDt),
      pos.z + _k1.z * halfDt,
      state,
      timeSec,
      _k2
    );
    sampleAirflowVelocity(
      pos.x + _k2.x * halfDt,
      Math.max(0.14, pos.y + _k2.y * halfDt),
      pos.z + _k2.z * halfDt,
      state,
      timeSec,
      _k3
    );
    sampleAirflowVelocity(
      pos.x + _k3.x * dtStep,
      Math.max(0.14, pos.y + _k3.y * dtStep),
      pos.z + _k3.z * dtStep,
      state,
      timeSec,
      _k4
    );

    const dx = ((_k1.x + 2 * _k2.x + 2 * _k3.x + _k4.x) / 6) * dtStep;
    const dy = ((_k1.y + 2 * _k2.y + 2 * _k3.y + _k4.y) / 6) * dtStep;
    const dz = ((_k1.z + 2 * _k2.z + 2 * _k3.z + _k4.z) / 6) * dtStep;

    pos.x += dx;
    pos.y = Math.max(0.14, pos.y + dy);
    pos.z += dz;

    projectOutsideAircraftSurface(pos, state, 0.048);
  }
  return out;
}

/**
 * Computes local incompressible Bernoulli pressure coefficient Cp at any 3D point on/near the wing.
 */
export function evaluateLocalCp(
  x: number,
  y: number,
  z: number,
  state: AircraftState,
  timeSec: number
): number {
  const vInf = Math.max(2.2, state.weather.effectiveWindKts * KTS_TO_MS);
  sampleAirflowVelocity(x, y, z, state, timeSec, _k1);
  const vSq = _k1.x * _k1.x + _k1.y * _k1.y + _k1.z * _k1.z;
  return Math.max(-1.6, Math.min(1.0, 1.0 - vSq / (vInf * vInf)));
}

/**
 * Qualitative surface pressure coefficient Cp approximation (-1.2 suction blue -> +1.0 stagnation red).
 */
export function evaluateQualitativeCp(
  localNormalY: number,
  localNormalZ: number,
  state: AircraftState
): number {
  const windNorm = Math.min(1.5, (state.weather.effectiveWindKts + state.engine.rpm * 0.01) / 25);
  const stagnation = Math.max(0, -localNormalZ) * 0.95;
  const upperSuction = Math.max(0, localNormalY) * (0.85 + (state.inspection.flapsDeg / 30) * 0.35);
  return Math.max(-1.2, Math.min(1.0, (stagnation - upperSuction) * Math.max(0.35, windNorm)));
}
