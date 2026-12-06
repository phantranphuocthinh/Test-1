import { AircraftState } from '../core/AircraftState';
import { FUEL_SPECS } from '../core/c172sSpecs';

/**
 * Simulates the C172S integral wing fuel tanks (53 gal usable / 26.5 gal per side),
 * selector valve (LEFT / BOTH / RIGHT), push-pull shutoff valve, auxiliary electric pump,
 * metered fuel pressure, and real-time fuel burn consumption.
 */
export function stepFuelSystem(state: AircraftState, dt: number): void {
  const fuel = state.fuel;
  const el = state.electrical;

  // Clamp tanks to verified usable C172S capacity
  fuel.leftTankGal = Math.max(0, Math.min(FUEL_SPECS.usablePerTankGal, fuel.leftTankGal));
  fuel.rightTankGal = Math.max(0, Math.min(FUEL_SPECS.usablePerTankGal, fuel.rightTankGal));

  // Auxiliary electric fuel pump requires Primary Bus 1 + FUEL_PUMP breaker closed
  fuel.auxPumpRunning =
    fuel.auxPumpSwitch && el.busPowered.PRIMARY_1 && el.breakers.FUEL_PUMP;

  // Check whether selected tank(s) have usable fuel and shutoff valve is open
  let selectedTankHasFuel = false;
  if (fuel.shutoffValveOpen) {
    if (fuel.selector === 'LEFT') {
      selectedTankHasFuel = fuel.leftTankGal > 0.005;
    } else if (fuel.selector === 'RIGHT') {
      selectedTankHasFuel = fuel.rightTankGal > 0.005;
    } else {
      selectedTankHasFuel = fuel.leftTankGal > 0.005 || fuel.rightTankGal > 0.005;
    }
  }

  fuel.fuelAvailable = selectedTankHasFuel;

  // Metered fuel pressure (internal transducer -> G1000 GPH)
  const engineDrivenPsi =
    state.engine.rpm > 60 && fuel.fuelAvailable
      ? Math.min(22, (state.engine.rpm / 2400) * 18 + 3)
      : 0;
  const auxPumpPsi = fuel.auxPumpRunning && fuel.fuelAvailable ? 16.5 : 0;
  fuel.fuelPressurePsi = Number(Math.max(engineDrivenPsi, auxPumpPsi).toFixed(1));

  // Burn fuel from selected tank(s) based on EngineSystem fuelFlowGph
  const burnGph = fuel.fuelAvailable ? state.engine.fuelFlowGph : 0;
  if (burnGph > 0 && dt > 0) {
    const burnedGal = (burnGph / 3600) * dt;
    fuel.totalBurnedGal += burnedGal;

    if (fuel.selector === 'LEFT') {
      fuel.leftTankGal = Math.max(0, fuel.leftTankGal - burnedGal);
    } else if (fuel.selector === 'RIGHT') {
      fuel.rightTankGal = Math.max(0, fuel.rightTankGal - burnedGal);
    } else {
      // BOTH: split draw proportionally across non-empty tanks
      if (fuel.leftTankGal > 0 && fuel.rightTankGal > 0) {
        fuel.leftTankGal = Math.max(0, fuel.leftTankGal - burnedGal * 0.5);
        fuel.rightTankGal = Math.max(0, fuel.rightTankGal - burnedGal * 0.5);
      } else if (fuel.leftTankGal > 0) {
        fuel.leftTankGal = Math.max(0, fuel.leftTankGal - burnedGal);
      } else {
        fuel.rightTankGal = Math.max(0, fuel.rightTankGal - burnedGal);
      }
    }
  }

  fuel.totalUsableGal = Number((fuel.leftTankGal + fuel.rightTankGal).toFixed(2));
  fuel.totalWeightLbs = Number((fuel.totalUsableGal * FUEL_SPECS.lbsPerGal).toFixed(1));
}
