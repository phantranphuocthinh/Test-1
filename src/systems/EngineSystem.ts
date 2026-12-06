import { AircraftState, CylinderState } from '../core/AircraftState';
import { IO360_L2A_SPECS } from '../core/c172sSpecs';

/**
 * Pure kinematic solver for a horizontally opposed cylinder in the Lycoming IO-360-L2A.
 * Computes exact slider-crank piston displacement, connecting rod angle,
 * 720-degree 4-stroke intake/exhaust valve lifts, and spark firing window.
 */
export function solveCylinderKinematics(
  crankAngleRad: number,
  crankThrowDeg: number,
  fireOffsetDeg: number,
  combustionActive: boolean
): Pick<
  CylinderState,
  'pistonNorm' | 'pistonOffsetM' | 'conRodAngleRad' | 'intakeValveLift' | 'exhaustValveLift' | 'sparkFiring'
> {
  const r = IO360_L2A_SPECS.crankRadiusM;
  const L = IO360_L2A_SPECS.conRodLengthM;
  const theta = crankAngleRad + (crankThrowDeg * Math.PI) / 180;

  // Exact slider-crank equation: x(theta) = r*cos(theta) + sqrt(L^2 - (r*sin(theta))^2)
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const rodTerm = Math.sqrt(Math.max(0.0001, L * L - r * r * sinT * sinT));
  const pinPos = r * cosT + rodTerm;
  const midPos = L; // midpoint between TDC (L+r) and BDC (L-r)
  const pistonOffsetM = pinPos - midPos; // -r..+r
  const pistonNorm = Math.max(-1, Math.min(1, pistonOffsetM / r));
  const conRodAngleRad = Math.asin(Math.max(-0.99, Math.min(0.99, (r * sinT) / L)));

  // 720-degree 4-stroke phase relative to this cylinder's Power TDC (0 deg)
  const totalDeg = ((crankAngleRad * 180) / Math.PI) % 720;
  const normalizedDeg = (totalDeg + 720) % 720;
  const relDeg = (normalizedDeg - fireOffsetDeg + 720) % 720;

  // 0..180 = Power stroke, 180..360 = Exhaust stroke, 360..540 = Intake stroke, 540..720 = Compression stroke
  const exhaustValveLift =
    relDeg >= 165 && relDeg <= 370
      ? Math.sin(((relDeg - 165) / 205) * Math.PI)
      : 0;
  const intakeValveLift =
    relDeg >= 355 && relDeg <= 560
      ? Math.sin(((relDeg - 355) / 205) * Math.PI)
      : 0;

  // Spark fires ~25 deg BTDC (695..720) through 20 deg ATDC (0..20)
  const sparkFiring =
    combustionActive && (relDeg >= 695 || relDeg <= 22);

  return {
    pistonNorm,
    pistonOffsetM,
    conRodAngleRad,
    intakeValveLift,
    exhaustValveLift,
    sparkFiring,
  };
}

/**
 * Simulates the Textron Lycoming IO-360-L2A engine (180 BHP @ 2700 RPM).
 * All crankshaft rotation, piston motion, propeller rotation, temperatures,
 * oil pressure, and fuel flow originate strictly here.
 */
export function stepEngineSystem(state: AircraftState, dt: number): void {
  const eng = state.engine;
  const ctrl = state.controls;
  const fuel = state.fuel;
  const el = state.electrical;
  const weather = state.weather;

  // 1. Starter engagement check (requires electrical bus voltage >= 16V)
  const starterActive =
    (ctrl.starterEngaged || ctrl.magneto === 'START') &&
    el.masterBat &&
    el.mainBusVolts >= 16.0;

  // 2. Ignition check (Dual self-energized magnetos: independent of battery once spinning!)
  const magnetoHasSpark =
    ctrl.magneto === 'L' ||
    ctrl.magneto === 'R' ||
    ctrl.magneto === 'BOTH' ||
    ctrl.magneto === 'START';
  const singleMagnetoDrop = ctrl.magneto === 'L' || ctrl.magneto === 'R' ? 75 : 0;

  // 3. Fuel & Mixture stoichiometry (mixture < 0.08 = idle cutoff -> no combustion)
  const mixtureSufficient = ctrl.mixture >= 0.08;
  const canCombust =
    magnetoHasSpark &&
    fuel.fuelAvailable &&
    mixtureSufficient &&
    (eng.rpm >= 130 || starterActive);

  eng.starvedOfFuel = !fuel.fuelAvailable || !mixtureSufficient;

  // Air density power scaling relative to ISA sea level (1.225 kg/m^3)
  const densityRatio = Math.max(0.55, Math.min(1.15, weather.airDensityKgM3 / 1.225));

  // Mixture power efficiency curve (peaks around 0.78-0.88 at sea level; slightly rich at 1.0)
  const optimalMixture = Math.max(0.45, 0.82 * densityRatio);
  const mixDelta = ctrl.mixture - optimalMixture;
  const mixtureEfficiency =
    ctrl.mixture < 0.08
      ? 0
      : ctrl.mixture < optimalMixture
        ? Math.max(0, 1 - Math.pow((optimalMixture - ctrl.mixture) / optimalMixture, 1.8))
        : Math.max(0.84, 1 - mixDelta * 0.25);

  // 4. Engine State Machine & Target RPM
  let targetRpm = 0;
  let rpmResponseRate = 2.6;

  if (starterActive && eng.rpm < 340 && !canCombust) {
    eng.operatingState = 'CRANKING';
    targetRpm = 175; // Typical Lycoming starter cranking speed
    rpmResponseRate = 4.2;
    eng.combustionActive = false;
  } else if (starterActive && canCombust && eng.rpm < 580) {
    eng.operatingState = 'STARTING';
    targetRpm = 920;
    rpmResponseRate = 3.8;
    eng.combustionActive = true;
  } else if (canCombust && eng.rpm >= 260) {
    eng.operatingState = 'RUNNING';
    eng.combustionActive = true;
    // Static fixed-pitch propeller load curve (idle ~680 RPM, static full throttle ~2420 RPM)
    const maxStaticRpm =
      IO360_L2A_SPECS.staticMaxRpmSeaLevel * Math.pow(densityRatio, 0.35) +
      Math.min(180, weather.effectiveWindKts * 3.5);
    const throttleCurve = Math.pow(ctrl.throttle, 0.72);
    const rawTarget =
      IO360_L2A_SPECS.idleRpm +
      throttleCurve * (maxStaticRpm - IO360_L2A_SPECS.idleRpm);
    targetRpm = Math.max(
      420,
      Math.min(IO360_L2A_SPECS.limits.rpmMax, rawTarget * mixtureEfficiency - singleMagnetoDrop)
    );
    rpmResponseRate = 2.8;
  } else {
    eng.combustionActive = false;
    targetRpm = 0;
    eng.operatingState = eng.rpm > 12 ? 'SHUTTING_DOWN' : 'OFF';
    // Compression braking brings a Lycoming propeller to rest briskly below 400 RPM
    rpmResponseRate = eng.rpm > 350 ? 1.85 : 3.4;
  }

  // Smooth inertial RPM integration
  if (dt > 0) {
    const alpha = 1 - Math.exp(-rpmResponseRate * dt);
    eng.rpm += (targetRpm - eng.rpm) * alpha;
    if (eng.rpm < 2 && targetRpm === 0) {
      eng.rpm = 0;
      eng.operatingState = 'OFF';
    }
  }

  // 5. Advance continuous crankshaft angle strictly from RPM (1:1 locked to propeller!)
  if (dt > 0 && eng.rpm > 0) {
    const omegaRadSec = (eng.rpm * 2 * Math.PI) / 60;
    eng.crankAngleRad += omegaRadSec * dt;
    eng.cycleAngleDeg = (((eng.crankAngleRad * 180) / Math.PI) % 720 + 720) % 720;
  }

  // 6. Horsepower & Fuel Flow (GPH)
  const powerFrac = eng.combustionActive
    ? Math.pow(Math.max(0, eng.rpm / IO360_L2A_SPECS.ratedRpm), 2.55) *
      densityRatio *
      mixtureEfficiency
    : 0;
  eng.horsepower = Number((IO360_L2A_SPECS.ratedBhp * powerFrac).toFixed(1));

  // Fuel flow: ~1.6 GPH at idle, ~10.8 GPH at static full throttle rich
  if (eng.combustionActive && fuel.fuelAvailable) {
    const baseGph = 1.45 + powerFrac * 9.8;
    const richFactor = 0.62 + ctrl.mixture * 0.48;
    eng.fuelFlowGph = Number(
      Math.min(IO360_L2A_SPECS.limits.fuelFlowMaxGph, baseGph * richFactor).toFixed(2)
    );
  } else if (fuel.auxPumpRunning && fuel.fuelAvailable && ctrl.mixture > 0.15) {
    // Priming flow with aux boost pump on before start
    eng.fuelFlowGph = Number((1.8 * ctrl.mixture).toFixed(2));
  } else {
    eng.fuelFlowGph = 0;
  }
  eng.fuelPressurePsi = fuel.fuelPressurePsi;

  // 7. Thermal & Oil Pressure Lumped-Parameter Model
  const ambientF = weather.temperatureC * 1.8 + 32;
  const oilViscosityBoost = Math.max(0, (140 - eng.oilTempF) * 0.18);
  const targetOilPsi =
    eng.rpm > 25
      ? Math.min(
          108,
          18 + (eng.rpm / 2400) * 66 + oilViscosityBoost
        )
      : 0;
  const targetOilTempF = eng.combustionActive
    ? Math.min(238, ambientF + 85 + powerFrac * 88)
    : ambientF;

  // Leaning toward optimal mixture raises EGT to peak (~1560°F), over-rich cools EGT
  const egtPeakFactor = Math.exp(-Math.pow((ctrl.mixture - optimalMixture) / 0.28, 2));
  const targetEgtF = eng.combustionActive
    ? 1120 + powerFrac * 310 + egtPeakFactor * 165
    : ambientF;
  const coolingAirflowFactor = Math.min(1.0, (eng.rpm / 1800) * 0.65 + (weather.effectiveWindKts / 35) * 0.35);
  const targetChtF = eng.combustionActive
    ? Math.min(485, ambientF + 195 + powerFrac * 185 + egtPeakFactor * 35 - coolingAirflowFactor * 40)
    : ambientF;

  // Always evaluate exact mechanical slider-crank kinematics (including t = 0 initialization)
  for (let i = 0; i < 4; i++) {
    const layout = IO360_L2A_SPECS.cylinderLayout[i];
    const cyl = eng.cylinders[i];
    const kin = solveCylinderKinematics(
      eng.crankAngleRad,
      layout.crankThrowDeg,
      layout.fireOffsetDeg,
      eng.combustionActive
    );
    cyl.pistonNorm = kin.pistonNorm;
    cyl.pistonOffsetM = kin.pistonOffsetM;
    cyl.conRodAngleRad = kin.conRodAngleRad;
    cyl.intakeValveLift = kin.intakeValveLift;
    cyl.exhaustValveLift = kin.exhaustValveLift;
    cyl.sparkFiring = kin.sparkFiring;
  }

  if (dt > 0) {
    const oilPsiAlpha = 1 - Math.exp(-3.5 * dt);
    const oilTempAlpha = 1 - Math.exp(-0.08 * dt);
    const chtAlpha = 1 - Math.exp(-0.18 * dt);
    const egtAlpha = 1 - Math.exp(-0.85 * dt);

    eng.oilPressurePsi = Number(
      (eng.oilPressurePsi + (targetOilPsi - eng.oilPressurePsi) * oilPsiAlpha).toFixed(1)
    );
    eng.oilTempF = Number(
      (eng.oilTempF + (targetOilTempF - eng.oilTempF) * oilTempAlpha).toFixed(1)
    );

    // Slight realistic cylinder-to-cylinder thermal spread (#3 rear-right typically runs warmest on IO-360)
    const cylBias = [-6, -12, +14, +4];
    let chtSum = 0;
    let egtSum = 0;

    for (let i = 0; i < 4; i++) {
      const cyl = eng.cylinders[i];
      const cTargetCht = eng.combustionActive ? targetChtF + cylBias[i] : ambientF;
      const cTargetEgt = eng.combustionActive ? targetEgtF + cylBias[i] * 2.2 : ambientF;
      cyl.chtF = Number((cyl.chtF + (cTargetCht - cyl.chtF) * chtAlpha).toFixed(1));
      cyl.egtF = Number((cyl.egtF + (cTargetEgt - cyl.egtF) * egtAlpha).toFixed(1));
      chtSum += cyl.chtF;
      egtSum += cyl.egtF;
    }

    eng.chtAvgF = Number((chtSum / 4).toFixed(1));
    eng.egtAvgF = Number((egtSum / 4).toFixed(1));
  }
}
