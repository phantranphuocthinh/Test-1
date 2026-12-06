import test from 'node:test';
import assert from 'node:assert/strict';
import { SimulationEngine } from '../core/SimulationEngine';
import { solveCylinderKinematics } from './EngineSystem';
import { isInsideNormalEnvelope, isInsideUtilityEnvelope } from './WeightBalanceSystem';
import { sampleAirflowVelocity } from './AirflowField';

test('Engine startup, throttle RPM sync, single-magneto drop, and mixture cutoff shutdown', () => {
  const sim = new SimulationEngine();
  assert.equal(sim.state.engine.operatingState, 'OFF');
  assert.equal(sim.state.engine.rpm, 0);

  // Engage starter with magnetos OFF -> cranks without firing
  sim.setMagneto('OFF');
  sim.state.controls.starterEngaged = true;
  for (let i = 0; i < 60; i++) sim.stepFixed(1 / 60);
  assert.equal(sim.state.engine.operatingState, 'CRANKING');
  assert.ok(sim.state.engine.rpm > 100 && sim.state.engine.rpm < 240);
  assert.equal(sim.state.engine.combustionActive, false);

  // Switch magnetos to START -> fires and runs
  sim.setMagneto('START');
  for (let i = 0; i < 120; i++) sim.stepFixed(1 / 60);
  sim.setMagneto('BOTH');
  for (let i = 0; i < 120; i++) sim.stepFixed(1 / 60);
  assert.equal(sim.state.engine.operatingState, 'RUNNING');
  assert.ok(sim.state.engine.rpm > 600);
  assert.ok(sim.state.engine.crankAngleRad > 10);

  // Increase throttle to 100% -> RPM climbs significantly & alternator charges 28V
  sim.setThrottle(1.0);
  for (let i = 0; i < 240; i++) sim.stepFixed(1 / 60);
  const fullRpmBoth = sim.state.engine.rpm;
  assert.ok(fullRpmBoth > 2100 && fullRpmBoth <= 2700);
  assert.ok(sim.state.electrical.mainBusVolts > 27.0);
  assert.ok(sim.state.engine.oilPressurePsi >= 50);

  // Single magneto check (LEFT only) produces realistic RPM drop
  sim.setMagneto('L');
  for (let i = 0; i < 180; i++) sim.stepFixed(1 / 60);
  assert.ok(sim.state.engine.rpm < fullRpmBoth - 40);

  // Pull mixture to idle cutoff -> engine starves and decelerates to 0 RPM
  sim.setMagneto('BOTH');
  sim.setMixture(0);
  for (let i = 0; i < 420; i++) sim.stepFixed(1 / 60);
  assert.equal(sim.state.engine.combustionActive, false);
  assert.equal(sim.state.engine.rpm, 0);
  assert.equal(sim.state.engine.operatingState, 'OFF');
});

test('Lycoming IO-360-L2A slider-crank kinematics & 1-3-2-4 firing order', () => {
  // Cylinder #1 (crankThrow 0, fireOffset 0) at crankAngle = 0 should be at TDC and firing
  const c1Tdc = solveCylinderKinematics(0, 0, 0, true);
  assert.ok(Math.abs(c1Tdc.pistonNorm - 1.0) < 0.001);
  assert.equal(c1Tdc.sparkFiring, true);
  assert.equal(c1Tdc.intakeValveLift, 0);
  assert.equal(c1Tdc.exhaustValveLift, 0);

  // Cylinder #3 fires 180 crank degrees later
  const c3At180 = solveCylinderKinematics(Math.PI, 180, 180, true);
  assert.equal(c3At180.sparkFiring, true);

  // Cylinder #2 fires at 360 crank degrees
  const c2At360 = solveCylinderKinematics(2 * Math.PI, 180, 360, true);
  assert.equal(c2At360.sparkFiring, true);

  // Cylinder #4 fires at 540 crank degrees
  const c4At540 = solveCylinderKinematics(3 * Math.PI, 0, 540, true);
  assert.equal(c4At540.sparkFiring, true);
});

test('Electrical circuit breakers & standby battery bus isolation work functionally', () => {
  const sim = new SimulationEngine();
  assert.equal(sim.state.avionics.pfdPowered, true);
  assert.equal(sim.state.avionics.mfdPowered, true);

  // Pull MFD breaker -> MFD powers down immediately, PFD stays on, total load drops
  const loadBefore = sim.state.electrical.totalLoadAmps;
  sim.toggleCircuitBreaker('MFD');
  assert.equal(sim.state.avionics.mfdPowered, false);
  assert.equal(sim.state.avionics.pfdPowered, true);
  assert.ok(sim.state.electrical.totalLoadAmps < loadBefore);

  // Turn off Master BAT while Standby Battery is ARMed -> Essential Bus keeps PFD alive, Primary Buses drop
  sim.setElectricalSwitch('masterBat', false);
  assert.equal(sim.state.electrical.busPowered.PRIMARY_1, false);
  assert.equal(sim.state.electrical.busPowered.ESSENTIAL, true);
  assert.equal(sim.state.avionics.pfdPowered, true);

  // Turn Standby Battery OFF -> Essential Bus and PFD die
  sim.setStandbyBatteryMode('OFF');
  assert.equal(sim.state.electrical.busPowered.ESSENTIAL, false);
  assert.equal(sim.state.avionics.pfdPowered, false);
});

test('Fuel system selector, shutoff valve, consumption, and Weight & Balance coupling', () => {
  const sim = new SimulationEngine();
  const initialWeight = sim.state.weightBalance.result.totalWeightLbs;

  // Add +10 gal (60 lbs) -> Weight & Balance updates immediately by +60 lbs
  sim.setFuelTanks(25, 25);
  assert.equal(sim.state.fuel.totalUsableGal, 50);
  assert.equal(sim.state.fuel.totalWeightLbs, 300);
  assert.ok(Math.abs(sim.state.weightBalance.result.totalWeightLbs - (initialWeight + 60)) < 0.2);

  // Closing shutoff valve starves fuel availability even with full tanks
  sim.setFuelShutoff(false);
  assert.equal(sim.state.fuel.fuelAvailable, false);
  sim.setFuelShutoff(true);

  // Select LEFT tank when left tank is empty & right tank is full -> starved
  sim.setFuelTanks(0, 20);
  sim.setFuelSelector('LEFT');
  assert.equal(sim.state.fuel.fuelAvailable, false);
  sim.setFuelSelector('RIGHT');
  assert.equal(sim.state.fuel.fuelAvailable, true);
});

test('Weight & Balance exact C172S Normal & Utility CG envelope boundaries', () => {
  // Verified Normal Category boundaries: fwd 35.0"@1950, 41.0"@2550, aft 47.3"@all
  assert.equal(isInsideNormalEnvelope(1950, 35.0), true);
  assert.equal(isInsideNormalEnvelope(1950, 34.8), false);
  assert.equal(isInsideNormalEnvelope(2550, 41.0), true);
  assert.equal(isInsideNormalEnvelope(2550, 40.5), false);
  assert.equal(isInsideNormalEnvelope(2550, 47.3), true);
  assert.equal(isInsideNormalEnvelope(2550, 47.5), false);
  assert.equal(isInsideNormalEnvelope(2551, 43.0), false);

  // Utility Category: max 2200 lbs, aft limit 40.5"
  assert.equal(isInsideUtilityEnvelope(2100, 39.5), true);
  assert.equal(isInsideUtilityEnvelope(2100, 41.0), false);
  assert.equal(isInsideUtilityEnvelope(2250, 39.5), false);

  // Overloading rear passengers & baggage triggers envelope warnings
  const sim = new SimulationEngine();
  sim.updateWeightBalance({
    rearPassengersWeightLbs: 380,
    baggage1WeightLbs: 110,
    baggage2WeightLbs: 40,
  });
  assert.ok(sim.state.weightBalance.result.warnings.length > 0);
});

test('Weather presets and Airflow velocity field react to wind direction and engine RPM', () => {
  const sim = new SimulationEngine();
  const vHead = { x: 0, y: 0, z: 0 };
  const vCross = { x: 0, y: 0, z: 0 };

  sim.setWeatherPreset('light_wind'); // 0 deg headwind
  sampleAirflowVelocity(0, 2.0, -5.0, sim.state, 1.0, vHead);
  assert.ok(vHead.z > 3.0);
  assert.ok(Math.abs(vHead.x) < 0.5);

  sim.setWeatherPreset('strong_crosswind'); // 65 deg crosswind
  sampleAirflowVelocity(0, 2.0, -5.0, sim.state, 1.0, vCross);
  assert.ok(vCross.x < -5.0);

  // Propeller slipstream behind prop plane intensifies strongly when RPM increases
  sim.setWeatherPreset('calm');
  const vOff = { x: 0, y: 0, z: 0 };
  const vRun = { x: 0, y: 0, z: 0 };
  sampleAirflowVelocity(0.3, 1.38, -2.0, sim.state, 1.0, vOff);

  sim.quickStartEngine();
  sim.setThrottle(1.0);
  for (let i = 0; i < 180; i++) sim.stepFixed(1 / 60);
  sampleAirflowVelocity(0.3, 1.38, -2.0, sim.state, 1.0, vRun);
  assert.ok(vRun.z > vOff.z + 10.0);
});

test('Surface-coupled RK4 streamlines hug C172S geometry without penetration and respond to flaps/ailerons', async () => {
  const { evaluateAircraftSdf, evaluateLocalCp, integrateStreamlineRK4 } = await import(
    './AirflowField'
  );
  const sim = new SimulationEngine();
  sim.setWeatherPreset('light_wind');

  // 1. Centerline nose streamline must curve around fuselage/cowling and never penetrate SDF < 0.03
  const samples = integrateStreamlineRK4(0, 1.42, -5.0, 44, 0.25, sim.state, 1.0, []);
  assert.equal(samples.length, 44);
  const sdfOut = { dist: 10, nx: 0, ny: 1, nz: 0, zone: 'none' as const };
  for (const pt of samples) {
    evaluateAircraftSdf(pt.x, pt.y, pt.z, 0, 0, sdfOut);
    assert.ok(
      sdfOut.dist >= 0.035,
      `Streamline penetrated airframe at z=${pt.z.toFixed(2)}, dist=${sdfOut.dist.toFixed(3)}`
    );
  }

  // 2. Deploying 30 deg flaps increases downward trailing-edge downwash behind inboard wing (x=1.5, z=1.1)
  const vFlap0 = { x: 0, y: 0, z: 0 };
  const vFlap30 = { x: 0, y: 0, z: 0 };
  sim.updateInspection({ flapsDeg: 0 });
  sampleAirflowVelocity(1.5, 2.1, 1.0, sim.state, 1.0, vFlap0);
  sim.updateInspection({ flapsDeg: 30 });
  sampleAirflowVelocity(1.5, 2.1, 1.0, sim.state, 1.0, vFlap30);
  assert.ok(vFlap30.y < vFlap0.y - 0.8, `Expected stronger downwash with 30° flaps`);

  // 3. Positive aileron input increases lift/downwash on left wing (-3.8) vs right wing (+3.8)
  sim.updateInspection({ flapsDeg: 0, controlTestAileron: 1.0 });
  const vLeft = { x: 0, y: 0, z: 0 };
  const vRight = { x: 0, y: 0, z: 0 };
  sampleAirflowVelocity(-3.8, 2.18, 0.95, sim.state, 1.0, vLeft);
  sampleAirflowVelocity(3.8, 2.18, 0.95, sim.state, 1.0, vRight);
  assert.ok(vLeft.y < vRight.y - 0.4, `Expected differential aileron wake deflection`);

  // 4. Upper wing camber experiences accelerated low-pressure suction (negative Cp)
  sim.updateInspection({ flapsDeg: 20, controlTestAileron: 0 });
  const cpUpper = evaluateLocalCp(1.6, 2.34, -0.45, sim.state, 1.0);
  assert.ok(cpUpper < -0.1, `Expected negative suction Cp over upper wing, got ${cpUpper}`);
});

test('t = 0 piston kinematics initialize accurately without advancing dt', () => {
  const sim = new SimulationEngine();
  // At crankAngleRad = 0, cylinders #1 and #4 (0 deg throw) are at TDC (pistonNorm = +1),
  // while cylinders #2 and #3 (180 deg throw) are at BDC (pistonNorm = -1).
  const [c1, c2, c3, c4] = sim.state.engine.cylinders;
  assert.ok(Math.abs(c1.pistonNorm - 1.0) < 0.001, `Expected Cyl 1 at TDC (+1), got ${c1.pistonNorm}`);
  assert.ok(Math.abs(c4.pistonNorm - 1.0) < 0.001, `Expected Cyl 4 at TDC (+1), got ${c4.pistonNorm}`);
  assert.ok(Math.abs(c2.pistonNorm + 1.0) < 0.001, `Expected Cyl 2 at BDC (-1), got ${c2.pistonNorm}`);
  assert.ok(Math.abs(c3.pistonNorm + 1.0) < 0.001, `Expected Cyl 3 at BDC (-1), got ${c3.pistonNorm}`);
  assert.ok(c1.pistonOffsetM > c2.pistonOffsetM + 0.08);
});

test('Flaps require PRIMARY_2 bus & FLAPS breaker and draw actuator current only while moving', () => {
  const sim = new SimulationEngine();
  assert.equal(sim.state.inspection.flapsDeg, 0);
  assert.equal(sim.state.inspection.flapsActualDeg, 0);

  // Pull FLAPS breaker -> commanding flaps is ignored
  sim.toggleCircuitBreaker('FLAPS');
  sim.updateInspection({ flapsDeg: 20 });
  assert.equal(sim.state.inspection.flapsDeg, 0);
  assert.equal(sim.state.inspection.flapsMotorActive, false);

  // Push FLAPS breaker back in -> baseline stationary load without flap motor draw
  sim.toggleCircuitBreaker('FLAPS');
  sim.stepFixed(1 / 60);
  const idleLoadAmps = sim.state.electrical.totalLoadAmps;

  // Command 20 deg flaps -> motor activates, draws ~4A while animating toward 20 deg
  sim.updateInspection({ flapsDeg: 20 });
  sim.stepFixed(0.25);
  assert.equal(sim.state.inspection.flapsDeg, 20);
  assert.equal(sim.state.inspection.flapsMotorActive, true);
  assert.ok(sim.state.inspection.flapsActualDeg > 0 && sim.state.inspection.flapsActualDeg < 20);
  assert.ok(
    sim.state.electrical.totalLoadAmps >= idleLoadAmps + 3.5,
    `Expected flap motor draw (~4A), got delta=${(sim.state.electrical.totalLoadAmps - idleLoadAmps).toFixed(2)}A`
  );

  // Step until flaps reach 20 deg -> motor turns off and current draw drops back down
  for (let i = 0; i < 180; i++) sim.stepFixed(1 / 60);
  assert.equal(sim.state.inspection.flapsActualDeg, 20);
  assert.equal(sim.state.inspection.flapsMotorActive, false);
  assert.ok(
    Math.abs(sim.state.electrical.totalLoadAmps - idleLoadAmps) < 0.25,
    `Expected flap load to drop back to idle after reaching target`
  );
});

test('Standby Battery TEST mode powers Essential Bus under load independently of Master BAT', () => {
  const sim = new SimulationEngine();
  sim.setElectricalSwitch('masterBat', false);
  sim.setStandbyBatteryMode('OFF');
  assert.equal(sim.state.electrical.busPowered.ESSENTIAL, false);

  // Switch Standby Battery to TEST -> Essential Bus powers up, discharges standby SOC, shows CAS advisory
  sim.setStandbyBatteryMode('TEST');
  assert.equal(sim.state.electrical.busPowered.ESSENTIAL, true);
  assert.ok(sim.state.electrical.essentialBusVolts > 20);
  assert.ok(
    sim.state.avionics.annunciators.some((a) => a.text === 'STBY BATT TEST'),
    'Expected STBY BATT TEST advisory annunciator'
  );

  const socBefore = sim.state.electrical.standbyBatterySoc;
  for (let i = 0; i < 120; i++) sim.stepFixed(1 / 60);
  assert.ok(
    sim.state.electrical.standbyBatterySoc < socBefore,
    'Expected Standby Battery SOC to discharge under TEST load'
  );
});

test('quickStartEngine guarantees fuel availability for active selector and parking brake toggles', () => {
  const sim = new SimulationEngine();
  // Starve selected LEFT tank while RIGHT has fuel
  sim.setFuelTanks(0, 20);
  sim.setFuelSelector('LEFT');
  assert.equal(sim.state.fuel.fuelAvailable, false);

  sim.quickStartEngine();
  assert.equal(sim.state.fuel.fuelAvailable, true);
  for (let i = 0; i < 180; i++) sim.stepFixed(1 / 60);
  assert.equal(sim.state.engine.operatingState, 'RUNNING');
  assert.ok(sim.state.engine.rpm > 600);

  // Even when both tanks are completely empty, quickStartEngine tops up usable fuel
  sim.setFuelTanks(0, 0);
  sim.quickStartEngine();
  assert.ok(sim.state.fuel.totalUsableGal > 0);
  assert.equal(sim.state.fuel.fuelAvailable, true);

  // Parking brake state toggle
  sim.setParkingBrake(false);
  assert.equal(sim.state.controls.parkingBrake, false);
  sim.setParkingBrake(true);
  assert.equal(sim.state.controls.parkingBrake, true);
});


