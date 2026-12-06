import { AircraftState } from '../core/AircraftState';
import { WEATHER_PRESETS, WeatherPresetId } from '../core/c172sSpecs';

const INHG_TO_PA = 3386.389;
const R_DRY_AIR = 287.058; // J/(kg·K)
const R_VAPOR = 461.495; // J/(kg·K)
const ISA_SEA_LEVEL_DENSITY = 1.225; // kg/m^3

export function applyWeatherPreset(state: AircraftState, presetId: WeatherPresetId): void {
  const preset = WEATHER_PRESETS.find((p) => p.id === presetId);
  if (!preset) return;
  const w = state.weather;
  w.presetId = preset.id;
  w.windSpeedKts = preset.windSpeedKts;
  w.windDirectionDeg = preset.windDirectionDeg;
  w.gustSpeedKts = preset.gustSpeedKts;
  w.temperatureC = preset.temperatureC;
  w.pressureInHg = preset.pressureInHg;
  w.humidityPct = preset.humidityPct;
  w.turbulence = preset.turbulence;
  w.windShear = preset.windShear;
  stepWeatherSystem(state);
}

/**
 * Computes ISA moist air density (kg/m^3), density altitude (ft),
 * and time-varying gusty effective wind speed (kts).
 */
export function stepWeatherSystem(state: AircraftState): void {
  const w = state.weather;
  const tempK = w.temperatureC + 273.15;
  const pressurePa = Math.max(24.0, Math.min(32.0, w.pressureInHg)) * INHG_TO_PA;

  // Magnus saturation vapor pressure (Pa)
  const satVaporPa =
    610.78 * Math.exp((17.27 * w.temperatureC) / (w.temperatureC + 237.3));
  const vaporPa = (Math.max(0, Math.min(100, w.humidityPct)) / 100) * satVaporPa;
  const dryPa = Math.max(1000, pressurePa - vaporPa);

  const density = dryPa / (R_DRY_AIR * tempK) + vaporPa / (R_VAPOR * tempK);
  w.airDensityKgM3 = Number(density.toFixed(4));

  // Pressure altitude (ft) assuming hangar at sea level elevation (0 ft MSL)
  const pressureAltFt = (29.92 - w.pressureInHg) * 1000;
  // ISA temperature at sea level = 15°C; density altitude approximation + humidity correction
  const isaTempC = 15 - (pressureAltFt / 1000) * 1.98;
  const humidityDensityShiftFt =
    ((ISA_SEA_LEVEL_DENSITY - density) / ISA_SEA_LEVEL_DENSITY) * 32000;
  const daFt = pressureAltFt + 120 * (w.temperatureC - isaTempC) + humidityDensityShiftFt * 0.12;
  w.densityAltitudeFt = Math.round(daFt);

  // Smooth deterministic gust waveform when gusts > 0
  const t = state.simTimeSec;
  const gustWave =
    0.5 +
    0.32 * Math.sin(t * 1.35) +
    0.18 * Math.sin(t * 2.91 + 1.1);
  w.effectiveWindKts = Math.max(0, w.windSpeedKts + w.gustSpeedKts * Math.max(0, gustWave));
}
