import { AircraftState } from '../core/AircraftState';
import { ELECTRICAL_SPECS, ElectricalBusId } from '../core/c172sSpecs';

/**
 * Simulates the Cessna 172S NAV III 28V DC electrical system:
 * - 24V Main Battery (left firewall)
 * - 24V Standby Battery (Essential Bus backup when ARMed or TEST)
 * - 28V / 60A belt-driven Alternator with ALT FIELD breaker & overvoltage/fault logic
 * - Primary Buses 1 & 2, Essential Bus, Avionics Buses 1 & 2
 * - Functional push-pull circuit breakers that directly isolate their loads
 */
export function stepElectricalSystem(state: AircraftState, dt: number): void {
  const el = state.electrical;
  const rpm = state.engine.rpm;

  // 1. Open-circuit voltages based on battery state of charge (24V lead-acid curve)
  const mainBattOcv = 21.2 + el.mainBatterySoc * 3.8; // 21.2V empty -> 25.0V full
  const stbyBattOcv = 21.5 + el.standbyBatterySoc * 3.5;

  // 2. Alternator availability (requires MASTER ALT on, ALT_FIELD breaker closed, no fault, engine spinning, and initial field excitation from battery or residual)
  const altFieldClosed = el.breakers.ALT_FIELD;
  const hasFieldExcitation = el.masterBat || el.mainBusVolts > 16.0;
  const alternatorActive =
    el.masterAlt &&
    !el.alternatorFailed &&
    altFieldClosed &&
    hasFieldExcitation &&
    rpm >= 550;

  // Alternator output capability ramps smoothly from 550 RPM to 1200 RPM
  const altOutputFactor = alternatorActive
    ? Math.max(0, Math.min(1, (rpm - 550) / 650))
    : 0;
  const maxAltAmps = ELECTRICAL_SPECS.alternatorMaxAmps * altOutputFactor;

  // 3. Determine primary source voltage before load sag
  const mainBattConnected = el.masterBat && el.mainBatterySoc > 0.01;
  const stbyTesting = el.standbyBatteryMode === 'TEST';
  const stbyBattConnected =
    el.standbyBatteryMode !== 'OFF' && el.standbyBatterySoc > 0.01;

  let primarySourceVolts = 0;
  if (alternatorActive && altOutputFactor > 0.15) {
    primarySourceVolts = 25.2 + altOutputFactor * (ELECTRICAL_SPECS.alternatorRegulatedVolts - 25.2);
  } else if (mainBattConnected) {
    primarySourceVolts = mainBattOcv;
  }

  // 4. Compute Bus energization states
  // In TEST mode, Standby Battery isolates from Main Bus and feeds Essential Bus directly under load
  const primaryPowered = primarySourceVolts >= 18.0;
  const busPowered: Record<ElectricalBusId, boolean> = {
    PRIMARY_1: primaryPowered,
    PRIMARY_2: primaryPowered,
    AVIONICS_1: primaryPowered && el.avionicsBus1Switch,
    AVIONICS_2: primaryPowered && el.avionicsBus2Switch,
    ESSENTIAL: stbyTesting ? stbyBattConnected : primaryPowered || stbyBattConnected,
  };

  // 4B. Electric Wing Flap Actuator (moves smoothly only while PRIMARY_2 + FLAPS breaker are powered)
  const insp = state.inspection;
  const flapsPowerAvailable = busPowered.PRIMARY_2 && el.breakers.FLAPS;
  const flapError = insp.flapsDeg - insp.flapsActualDeg;
  const flapsMoving = flapsPowerAvailable && Math.abs(flapError) > 0.05;
  if (flapsMoving && dt > 0) {
    const maxStep = 10.0 * dt; // Authentic C172S 0 -> 30° electric flap travel (~3.0 sec)
    if (Math.abs(flapError) <= maxStep) {
      insp.flapsActualDeg = insp.flapsDeg;
    } else {
      insp.flapsActualDeg = Number(
        (insp.flapsActualDeg + Math.sign(flapError) * maxStep).toFixed(2)
      );
    }
  }
  insp.flapsMotorActive =
    flapsPowerAvailable && Math.abs(insp.flapsDeg - insp.flapsActualDeg) > 0.05;

  // 5. Evaluate active electrical loads per circuit breaker
  let primaryLoadAmps = 0;
  let essentialLoadAmps = stbyTesting && stbyBattConnected ? 1.8 : 0; // Internal test load lamp/resistor

  const isLoadActive = (breakerId: keyof typeof el.breakers): boolean => {
    if (!el.breakers[breakerId]) return false;
    switch (breakerId) {
      case 'ALT_FIELD':
        return el.masterAlt && busPowered.PRIMARY_1;
      case 'PFD':
        return busPowered.ESSENTIAL;
      case 'MFD':
        return busPowered.AVIONICS_2;
      case 'NAV_COM_1':
        return busPowered.ESSENTIAL && el.avionicsBus1Switch;
      case 'NAV_COM_2':
        return busPowered.AVIONICS_2;
      case 'FUEL_PUMP':
        return busPowered.PRIMARY_1 && state.fuel.auxPumpSwitch;
      case 'FLAPS':
        return insp.flapsMotorActive;
      case 'LDG_TAXI':
        return (
          busPowered.PRIMARY_1 &&
          (el.landingLightSwitch || el.taxiLightSwitch)
        );
      case 'BCN_STRB':
        return busPowered.PRIMARY_2 && el.beaconStrobeSwitch;
      case 'PITOT_HEAT':
        return busPowered.PRIMARY_2 && el.pitotHeatSwitch;
      default:
        return false;
    }
  };

  for (const spec of ELECTRICAL_SPECS.breakers) {
    if (!isLoadActive(spec.id)) continue;
    let draw = spec.loadAmps;
    if (spec.id === 'LDG_TAXI') {
      draw = (el.landingLightSwitch ? 3.8 : 0) + (el.taxiLightSwitch ? 2.4 : 0);
    }
    if (spec.bus === 'ESSENTIAL') {
      essentialLoadAmps += draw;
    } else {
      primaryLoadAmps += draw;
    }
  }

  // Starter motor draws heavy current directly from Main Battery when engaged
  const starterDrawing =
    state.controls.starterEngaged && mainBattConnected && primarySourceVolts >= 18.0;
  const starterAmps = starterDrawing ? ELECTRICAL_SPECS.starterDrawAmps : 0;

  // Standby battery feeds Essential Bus when primary buses are dead OR during explicit TEST mode
  const runningOnStandbyOnly = stbyBattConnected && (stbyTesting || !primaryPowered);
  const totalMainDemandAmps =
    primaryLoadAmps + (runningOnStandbyOnly ? 0 : essentialLoadAmps) + starterAmps;

  // 6. Compute Alternator current, Battery charge/discharge amps, and voltage sag
  let altAmps = 0;
  let battAmps = 0;

  if (alternatorActive && maxAltAmps > 0) {
    // Alternator supplies loads + battery recharge current proportional to missing SOC
    const rechargeDemand = mainBattConnected
      ? Math.max(0, (1 - el.mainBatterySoc) * 18.0 + 0.5)
      : 0;
    const totalAltTarget = totalMainDemandAmps + rechargeDemand;
    altAmps = Math.min(maxAltAmps, totalAltTarget);
    battAmps = altAmps - totalMainDemandAmps;
  } else if (mainBattConnected) {
    altAmps = 0;
    battAmps = -totalMainDemandAmps;
  }

  // Voltage sag under heavy discharge (realistic ~3.2V drop while cranking starter)
  const sagVolts = battAmps < 0 ? Math.min(5.0, Math.abs(battAmps) * 0.022) : 0;
  const mainBusVolts = primaryPowered
    ? Math.max(0, primarySourceVolts - sagVolts)
    : 0;
  const essentialBusVolts = runningOnStandbyOnly
    ? Math.max(0, stbyBattOcv - essentialLoadAmps * 0.055)
    : primaryPowered && !stbyTesting
      ? mainBusVolts
      : 0;

  // 7. Integrate battery State of Charge (Ah integration)
  if (mainBattConnected && dt > 0) {
    // 1 Ah = 3600 A·s; slightly accelerated 4x discharge visibility only if user runs heavy load on batt
    const deltaSoc = (battAmps * dt) / (ELECTRICAL_SPECS.mainBatteryCapacityAh * 3600);
    el.mainBatterySoc = Math.max(0, Math.min(1, el.mainBatterySoc + deltaSoc));
  }
  if (runningOnStandbyOnly && dt > 0) {
    const deltaStby =
      (-essentialLoadAmps * dt) / (ELECTRICAL_SPECS.standbyBatteryCapacityAh * 3600);
    el.standbyBatterySoc = Math.max(0, Math.min(1, el.standbyBatterySoc + deltaStby));
  } else if (primaryPowered && el.standbyBatteryMode === 'ARM' && el.standbyBatterySoc < 1 && dt > 0) {
    el.standbyBatterySoc = Math.min(1, el.standbyBatterySoc + (dt / 1200));
  }

  // 8. Commit canonical electrical state
  el.busPowered = busPowered;
  el.mainBusVolts = Number(mainBusVolts.toFixed(1));
  el.essentialBusVolts = Number(essentialBusVolts.toFixed(1));
  el.alternatorAmps = Number(altAmps.toFixed(1));
  el.batteryAmps = Number(battAmps.toFixed(1));
  el.totalLoadAmps = Number(
    (primaryLoadAmps + essentialLoadAmps + starterAmps).toFixed(1)
  );
  el.lightsActive = {
    landing: busPowered.PRIMARY_1 && el.breakers.LDG_TAXI && el.landingLightSwitch,
    taxi: busPowered.PRIMARY_1 && el.breakers.LDG_TAXI && el.taxiLightSwitch,
    beaconStrobe:
      busPowered.PRIMARY_2 && el.breakers.BCN_STRB && el.beaconStrobeSwitch,
    pitotHeat:
      busPowered.PRIMARY_2 && el.breakers.PITOT_HEAT && el.pitotHeatSwitch,
  };
}
