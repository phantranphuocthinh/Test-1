import {
  AircraftState,
  CameraPresetId,
  createInitialAircraftState,
  EisPageMode,
  FuelSelectorPosition,
  GraphicsQuality,
  MagnetoPosition,
  MainNavTab,
  StandbyBatteryMode,
} from './AircraftState';
import { CircuitBreakerId, SubsystemVisibilityKey, WeatherPresetId } from './c172sSpecs';
import { stepAvionicsSystem } from '../systems/AvionicsSystem';
import { stepElectricalSystem } from '../systems/ElectricalSystem';
import { stepEngineSystem } from '../systems/EngineSystem';
import { stepFuelSystem } from '../systems/FuelSystem';
import { applyWeatherPreset, stepWeatherSystem } from '../systems/WeatherSystem';
import { stepWeightBalanceSystem } from '../systems/WeightBalanceSystem';

type StateListener = (state: AircraftState) => void;

const FIXED_DT = 1 / 60;
const MAX_FRAME_DT = 0.05;

/**
 * Centralized SimulationEngine & Fixed-Timestep SimulationClock.
 * Single canonical source of truth for both Three.js 3D rendering and React UI.
 */
export class SimulationEngine {
  public readonly state: AircraftState;
  private accumulator = 0;
  private uiNotifyTimer = 0;
  private readonly listeners = new Set<StateListener>();

  constructor(initialState?: AircraftState) {
    this.state = initialState ?? createInitialAircraftState();
    // Run an initial deterministic synchronization pass so all derived metrics match inputs at t = 0
    this.stepFixed(0);
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public notifyNow(): void {
    this.uiNotifyTimer = 0;
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  /**
   * Advances the simulation with a fixed 60 Hz internal step and throttled (~10 Hz) UI notifications.
   */
  public tick(frameDtSec: number): void {
    const clampedDt = Math.max(0, Math.min(MAX_FRAME_DT, frameDtSec));
    this.accumulator += clampedDt;

    while (this.accumulator >= FIXED_DT) {
      this.stepFixed(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }

    this.uiNotifyTimer += clampedDt;
    if (this.uiNotifyTimer >= 0.1) {
      this.notifyNow();
    }
  }

  /**
   * Single deterministic simulation step executing all subsystems in causal order.
   */
  public stepFixed(dt: number): void {
    this.state.simTimeSec += dt;
    stepWeatherSystem(this.state);
    stepElectricalSystem(this.state, dt);
    stepFuelSystem(this.state, dt);
    stepEngineSystem(this.state, dt);
    stepWeightBalanceSystem(this.state);
    stepAvionicsSystem(this.state);
  }

  // --- High-Level Command Actions (invoked by both 3D Cockpit raycasts & 2D UI) ---

  public setActiveTab(tab: MainNavTab): void {
    this.state.activeTab = tab;
    if (tab === 'EXTERIOR') {
      this.state.cameraPreset = 'exterior';
      this.state.inspection.xrayEnabled = false;
    } else if (tab === 'COCKPIT') {
      this.state.cameraPreset = 'cockpit';
      this.state.inspection.xrayEnabled = false;
    } else if (tab === 'X-RAY') {
      this.state.cameraPreset = 'xray';
      this.state.inspection.xrayEnabled = true;
    } else if (tab === 'AIRFLOW') {
      this.state.cameraPreset = 'airflow';
      this.state.inspection.xrayEnabled = false;
      this.state.airflow.windTunnelEnabled = true;
    }
    this.notifyNow();
  }

  public setCameraPreset(preset: CameraPresetId): void {
    this.state.cameraPreset = preset;
    this.notifyNow();
  }

  public setThrottle(value: number): void {
    this.state.controls.throttle = Math.max(0, Math.min(1, value));
    this.notifyNow();
  }

  public setMixture(value: number): void {
    this.state.controls.mixture = Math.max(0, Math.min(1, value));
    this.notifyNow();
  }

  public setMagneto(pos: MagnetoPosition): void {
    this.state.controls.magneto = pos;
    this.state.controls.starterEngaged = pos === 'START';
    this.stepFixed(0);
    this.notifyNow();
  }

  public setStarterEngaged(engaged: boolean): void {
    this.state.controls.starterEngaged = engaged;
    if (engaged) {
      this.state.controls.magneto = 'START';
    } else if (this.state.controls.magneto === 'START') {
      this.state.controls.magneto = 'BOTH';
    }
    this.stepFixed(0);
    this.notifyNow();
  }

  /**
   * Convenience laboratory macro: configures Master BAT/ALT, Fuel Shutoff, Mixture Rich, Magneto BOTH,
   * and engages cranking for a clean start.
   */
  public quickStartEngine(): void {
    this.state.electrical.masterBat = true;
    this.state.electrical.masterAlt = true;
    this.state.fuel.shutoffValveOpen = true;

    // Ensure the currently selected tank actually has usable fuel
    const { selector, leftTankGal, rightTankGal } = this.state.fuel;
    if (selector === 'LEFT' && leftTankGal < 1) {
      if (rightTankGal >= 1) {
        this.state.fuel.selector = 'BOTH';
      } else {
        this.state.fuel.leftTankGal = 15;
      }
    } else if (selector === 'RIGHT' && rightTankGal < 1) {
      if (leftTankGal >= 1) {
        this.state.fuel.selector = 'BOTH';
      } else {
        this.state.fuel.rightTankGal = 15;
      }
    } else if (selector === 'BOTH' && leftTankGal < 1 && rightTankGal < 1) {
      this.state.fuel.leftTankGal = 15;
      this.state.fuel.rightTankGal = 15;
    }

    this.state.controls.mixture = 1.0;
    this.state.controls.throttle = Math.max(0.14, this.state.controls.throttle);
    this.state.controls.magneto = 'BOTH';
    this.state.controls.starterEngaged = false;
    // Spin up through cranking threshold immediately for deterministic start responsiveness
    this.state.engine.rpm = Math.max(this.state.engine.rpm, 640);
    this.stepFixed(FIXED_DT);
    this.notifyNow();
  }

  public setParkingBrake(engaged: boolean): void {
    this.state.controls.parkingBrake = engaged;
    this.notifyNow();
  }

  public quickShutdownEngine(): void {
    this.state.controls.mixture = 0;
    this.state.controls.throttle = 0;
    this.state.controls.magneto = 'OFF';
    this.state.controls.starterEngaged = false;
    this.stepFixed(0);
    this.notifyNow();
  }

  public setFuelTanks(leftGal: number, rightGal: number): void {
    this.state.fuel.leftTankGal = leftGal;
    this.state.fuel.rightTankGal = rightGal;
    this.stepFixed(0);
    this.notifyNow();
  }

  public setFuelSelector(selector: FuelSelectorPosition): void {
    this.state.fuel.selector = selector;
    this.stepFixed(0);
    this.notifyNow();
  }

  public setFuelShutoff(open: boolean): void {
    this.state.fuel.shutoffValveOpen = open;
    this.stepFixed(0);
    this.notifyNow();
  }

  public setAuxFuelPump(on: boolean): void {
    this.state.fuel.auxPumpSwitch = on;
    this.stepFixed(0);
    this.notifyNow();
  }

  public toggleCircuitBreaker(id: CircuitBreakerId): void {
    this.state.electrical.breakers[id] = !this.state.electrical.breakers[id];
    this.stepFixed(0);
    this.notifyNow();
  }

  public setElectricalSwitch(
    key:
      | 'masterBat'
      | 'masterAlt'
      | 'avionicsBus1Switch'
      | 'avionicsBus2Switch'
      | 'landingLightSwitch'
      | 'taxiLightSwitch'
      | 'beaconStrobeSwitch'
      | 'pitotHeatSwitch'
      | 'alternatorFailed',
    value: boolean
  ): void {
    this.state.electrical[key] = value;
    this.stepFixed(0);
    this.notifyNow();
  }

  public setStandbyBatteryMode(mode: StandbyBatteryMode): void {
    this.state.electrical.standbyBatteryMode = mode;
    this.stepFixed(0);
    this.notifyNow();
  }

  public setBatterySoc(soc: number): void {
    this.state.electrical.mainBatterySoc = Math.max(0, Math.min(1, soc));
    this.stepFixed(0);
    this.notifyNow();
  }

  public updateWeightBalance(
    patch: Partial<
      Pick<
        AircraftState['weightBalance'],
        | 'emptyWeightLbs'
        | 'emptyArmIn'
        | 'pilotWeightLbs'
        | 'frontPassengerWeightLbs'
        | 'frontSeatsArmIn'
        | 'rearPassengersWeightLbs'
        | 'baggage1WeightLbs'
        | 'baggage2WeightLbs'
      >
    >
  ): void {
    Object.assign(this.state.weightBalance, patch);
    this.stepFixed(0);
    this.notifyNow();
  }

  public setWeatherPreset(presetId: WeatherPresetId): void {
    applyWeatherPreset(this.state, presetId);
    this.stepFixed(0);
    this.notifyNow();
  }

  public updateWeather(
    patch: Partial<
      Pick<
        AircraftState['weather'],
        | 'windSpeedKts'
        | 'windDirectionDeg'
        | 'gustSpeedKts'
        | 'temperatureC'
        | 'pressureInHg'
        | 'humidityPct'
        | 'turbulence'
        | 'windShear'
      >
    >
  ): void {
    Object.assign(this.state.weather, patch);
    this.stepFixed(0);
    this.notifyNow();
  }

  public updateAirflow(
    patch: Partial<Omit<AircraftState['airflow'], 'layers'>>,
    layerPatch?: Partial<AircraftState['airflow']['layers']>
  ): void {
    Object.assign(this.state.airflow, patch);
    if (layerPatch) {
      Object.assign(this.state.airflow.layers, layerPatch);
    }
    this.notifyNow();
  }

  public updateInspection(
    patch: Partial<Omit<AircraftState['inspection'], 'visibility'>>,
    visibilityPatch?: Partial<Record<SubsystemVisibilityKey, boolean>>
  ): void {
    const nextPatch = { ...patch };
    let flapsChanged = false;
    if (nextPatch.flapsDeg !== undefined) {
      const el = this.state.electrical;
      const flapsPowered = el.busPowered.PRIMARY_2 && el.breakers.FLAPS;
      if (!flapsPowered) {
        delete nextPatch.flapsDeg;
      } else if (nextPatch.flapsDeg !== this.state.inspection.flapsDeg) {
        flapsChanged = true;
      }
    }
    Object.assign(this.state.inspection, nextPatch);
    if (visibilityPatch) {
      Object.assign(this.state.inspection.visibility, visibilityPatch);
    }
    if (flapsChanged) {
      this.stepFixed(0);
    }
    this.notifyNow();
  }

  public setEisPage(page: EisPageMode): void {
    this.state.avionics.eisPage = page;
    this.notifyNow();
  }

  public swapCom1(): void {
    const tmp = this.state.avionics.com1ActiveMhz;
    this.state.avionics.com1ActiveMhz = this.state.avionics.com1StandbyMhz;
    this.state.avionics.com1StandbyMhz = tmp;
    this.notifyNow();
  }

  public swapNav1(): void {
    const tmp = this.state.avionics.nav1ActiveMhz;
    this.state.avionics.nav1ActiveMhz = this.state.avionics.nav1StandbyMhz;
    this.state.avionics.nav1StandbyMhz = tmp;
    this.notifyNow();
  }

  public adjustCom1Standby(deltaMhz: number): void {
    const next = this.state.avionics.com1StandbyMhz + deltaMhz;
    this.state.avionics.com1StandbyMhz = Number(
      Math.max(118.0, Math.min(136.975, next)).toFixed(3)
    );
    this.notifyNow();
  }

  public adjustNav1Standby(deltaMhz: number): void {
    const next = this.state.avionics.nav1StandbyMhz + deltaMhz;
    this.state.avionics.nav1StandbyMhz = Number(
      Math.max(108.0, Math.min(117.95, next)).toFixed(2)
    );
    this.notifyNow();
  }

  public adjustBaro(deltaInHg: number): void {
    this.state.avionics.baroInHg = Number(
      Math.max(28.0, Math.min(31.0, this.state.avionics.baroInHg + deltaInHg)).toFixed(2)
    );
    this.stepFixed(0);
    this.notifyNow();
  }

  public adjustHeadingBug(deltaDeg: number): void {
    this.state.avionics.headingBugDeg =
      ((this.state.avionics.headingBugDeg + deltaDeg) % 360 + 360) % 360;
    this.notifyNow();
  }

  public updateSettings(
    patch: Partial<{
      graphicsQuality: GraphicsQuality;
      resolutionScale: number;
      audioEnabled: boolean;
      audioVolume: number;
      externalModelName: string | null;
    }>
  ): void {
    Object.assign(this.state.settings, patch);
    this.notifyNow();
  }
}
