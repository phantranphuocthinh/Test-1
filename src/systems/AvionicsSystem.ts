import { AircraftState } from '../core/AircraftState';

/**
 * Simulates Garmin G1000 NAV III avionics power logic, air data indications,
 * and CAS (Crew Alerting System) annunciators derived strictly from AircraftState.
 */
export function stepAvionicsSystem(state: AircraftState): void {
  const av = state.avionics;
  const el = state.electrical;
  const eng = state.engine;
  const fuel = state.fuel;
  const w = state.weather;

  // PFD & EIS core runs on Essential Bus + PFD breaker
  av.pfdPowered = el.busPowered.ESSENTIAL && el.breakers.PFD;
  // MFD runs on Avionics Bus 2 + MFD breaker
  av.mfdPowered = el.busPowered.AVIONICS_2 && el.breakers.MFD;

  // Air Data Computer (ADC) computes static airspeed from headwind component + prop wash
  const windRad = (w.windDirectionDeg * Math.PI) / 180;
  const headwindKts = Math.max(0, w.effectiveWindKts * Math.cos(windRad));
  const propSlipstreamKts = eng.rpm > 300 ? (eng.rpm / 2400) * 18 : 0;
  const totalDynamicKts = headwindKts + propSlipstreamKts * 0.25;

  // IAS scales with sqrt(density / rho0)
  const densityRatio = Math.max(0.5, w.airDensityKgM3 / 1.225);
  av.trueAirspeedKts = Number(totalDynamicKts.toFixed(1));
  av.indicatedAirspeedKts = Number((totalDynamicKts * Math.sqrt(densityRatio)).toFixed(1));

  // Altimeter indication based on Kollsman baro setting vs ambient atmospheric pressure
  av.pressureAltitudeFt = Math.round((av.baroInHg - w.pressureInHg) * 1000);
  av.densityAltitudeFt = w.densityAltitudeFt;

  // Crew Alerting System (CAS) Annunciators
  const annunciators: { level: 'WARNING' | 'CAUTION' | 'ADVISORY'; text: string }[] = [];

  if (eng.operatingState === 'RUNNING' && eng.oilPressurePsi < 20) {
    annunciators.push({ level: 'WARNING', text: 'OIL PRESS' });
  }
  if (eng.chtAvgF >= 490) {
    annunciators.push({ level: 'WARNING', text: 'HIGH CHT' });
  }
  if (el.mainBusVolts > 0 && el.mainBusVolts < 24.0) {
    annunciators.push({ level: 'CAUTION', text: 'LOW VOLTS' });
  }
  if (el.masterBat && (!el.masterAlt || el.alternatorFailed || !el.breakers.ALT_FIELD)) {
    annunciators.push({ level: 'CAUTION', text: 'ALT OFF' });
  }
  if (fuel.leftTankGal < 5.0) {
    annunciators.push({ level: 'CAUTION', text: 'LOW FUEL L' });
  }
  if (fuel.rightTankGal < 5.0) {
    annunciators.push({ level: 'CAUTION', text: 'LOW FUEL R' });
  }
  if (!fuel.shutoffValveOpen) {
    annunciators.push({ level: 'WARNING', text: 'FUEL SHUTOFF' });
  }
  if (state.weightBalance.result.warnings.length > 0) {
    annunciators.push({ level: 'CAUTION', text: 'W&B LIMIT' });
  }
  if (el.standbyBatteryMode === 'TEST') {
    annunciators.push({ level: 'ADVISORY', text: 'STBY BATT TEST' });
  }
  if (el.lightsActive.pitotHeat) {
    annunciators.push({ level: 'ADVISORY', text: 'PITOT HEAT ON' });
  }

  av.annunciators = annunciators;
}
