import {
  CircuitBreakerId,
  ELECTRICAL_SPECS,
  ElectricalBusId,
  FUEL_SPECS,
  SubsystemVisibilityKey,
  WEATHER_PRESETS,
  WeatherPresetId,
  WEIGHT_BALANCE_SPECS,
} from './c172sSpecs';

export type MainNavTab =
  | 'EXTERIOR'
  | 'COCKPIT'
  | 'X-RAY'
  | 'SYSTEMS'
  | 'FUEL'
  | 'WEIGHT_BALANCE'
  | 'WEATHER'
  | 'AIRFLOW'
  | 'SETTINGS';

export type CameraPresetId =
  | 'exterior'
  | 'cockpit'
  | 'engine'
  | 'xray'
  | 'airflow'
  | 'tail';

export type EngineOperatingState =
  | 'OFF'
  | 'CRANKING'
  | 'STARTING'
  | 'RUNNING'
  | 'SHUTTING_DOWN';

export type MagnetoPosition = 'OFF' | 'R' | 'L' | 'BOTH' | 'START';
export type FuelSelectorPosition = 'LEFT' | 'BOTH' | 'RIGHT';
export type StandbyBatteryMode = 'OFF' | 'ARM' | 'TEST';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type EisPageMode = 'ENGINE' | 'LEAN' | 'SYSTEM';

export interface CylinderState {
  id: 1 | 2 | 3 | 4;
  pistonNorm: number; // -1 (BDC) to +1 (TDC)
  pistonOffsetM: number;
  conRodAngleRad: number;
  intakeValveLift: number; // 0..1
  exhaustValveLift: number; // 0..1
  sparkFiring: boolean;
  chtF: number;
  egtF: number;
}

export interface WeightBalanceResult {
  totalWeightLbs: number;
  zeroFuelWeightLbs: number;
  totalMomentLbIn: number;
  zeroFuelMomentLbIn: number;
  cgArmIn: number;
  zeroFuelCgArmIn: number;
  inNormalEnvelope: boolean;
  inUtilityEnvelope: boolean;
  baggageCombinedLbs: number;
  warnings: string[];
  stations: {
    name: string;
    weightLbs: number;
    armIn: number;
    momentLbIn: number;
  }[];
}

export interface AircraftState {
  simTimeSec: number;
  activeTab: MainNavTab;
  cameraPreset: CameraPresetId;

  // Interactive airframe inspection states
  inspection: {
    leftDoorOpen: boolean;
    rightDoorOpen: boolean;
    cowlingOpen: boolean;
    xrayEnabled: boolean;
    xrayOpacity: number; // 0.08..0.45
    explodedAmount: number; // 0..1
    selectedComponentId: string | null;
    flapsDeg: 0 | 10 | 20 | 30;
    flapsActualDeg: number;
    flapsMotorActive: boolean;
    controlTestAileron: number; // -1..1
    controlTestElevator: number; // -1..1
    controlTestRudder: number; // -1..1
    visibility: Record<SubsystemVisibilityKey, boolean>;
  };

  // Pilot controls (canonical single source of truth)
  controls: {
    throttle: number; // 0..1
    mixture: number; // 0..1 (0 = idle cutoff, 1 = full rich)
    magneto: MagnetoPosition;
    starterEngaged: boolean;
    parkingBrake: boolean;
  };

  // Engine (Lycoming IO-360-L2A)
  engine: {
    operatingState: EngineOperatingState;
    rpm: number;
    crankAngleRad: number; // Continuous mechanical phase; propeller locked 1:1
    cycleAngleDeg: number; // 0..720 degrees 4-stroke cycle
    oilPressurePsi: number;
    oilTempF: number;
    chtAvgF: number;
    egtAvgF: number;
    fuelFlowGph: number;
    fuelPressurePsi: number;
    horsepower: number;
    cylinders: [CylinderState, CylinderState, CylinderState, CylinderState];
    combustionActive: boolean;
    starvedOfFuel: boolean;
  };

  // Fuel system
  fuel: {
    leftTankGal: number; // 0..26.5 usable
    rightTankGal: number; // 0..26.5 usable
    totalUsableGal: number;
    totalWeightLbs: number;
    selector: FuelSelectorPosition;
    shutoffValveOpen: boolean;
    auxPumpSwitch: boolean;
    auxPumpRunning: boolean;
    fuelAvailable: boolean;
    fuelPressurePsi: number;
    totalBurnedGal: number;
  };

  // 28V DC Electrical system
  electrical: {
    masterBat: boolean;
    masterAlt: boolean;
    avionicsBus1Switch: boolean;
    avionicsBus2Switch: boolean;
    standbyBatteryMode: StandbyBatteryMode;
    landingLightSwitch: boolean;
    taxiLightSwitch: boolean;
    beaconStrobeSwitch: boolean;
    pitotHeatSwitch: boolean;
    alternatorFailed: boolean; // Injectable fault toggle for lab experiments
    mainBatterySoc: number; // 0..1
    standbyBatterySoc: number; // 0..1
    mainBusVolts: number;
    essentialBusVolts: number;
    alternatorAmps: number;
    batteryAmps: number; // Positive = charging, negative = discharging
    totalLoadAmps: number;
    busPowered: Record<ElectricalBusId, boolean>;
    breakers: Record<CircuitBreakerId, boolean>; // true = closed (pushed in), false = open (pulled)
    lightsActive: {
      landing: boolean;
      taxi: boolean;
      beaconStrobe: boolean;
      pitotHeat: boolean;
    };
  };

  // Weight & Balance inputs + live computed result
  weightBalance: {
    emptyWeightLbs: number;
    emptyArmIn: number;
    pilotWeightLbs: number;
    frontPassengerWeightLbs: number;
    frontSeatsArmIn: number;
    rearPassengersWeightLbs: number;
    baggage1WeightLbs: number;
    baggage2WeightLbs: number;
    result: WeightBalanceResult;
  };

  // Avionics (Garmin G1000-style educational simulation)
  avionics: {
    pfdPowered: boolean;
    mfdPowered: boolean;
    com1ActiveMhz: number;
    com1StandbyMhz: number;
    nav1ActiveMhz: number;
    nav1StandbyMhz: number;
    com2ActiveMhz: number;
    com2StandbyMhz: number;
    nav2ActiveMhz: number;
    nav2StandbyMhz: number;
    baroInHg: number;
    headingBugDeg: number;
    eisPage: EisPageMode;
    indicatedAirspeedKts: number;
    trueAirspeedKts: number;
    pressureAltitudeFt: number;
    densityAltitudeFt: number;
    annunciators: { level: 'WARNING' | 'CAUTION' | 'ADVISORY'; text: string }[];
  };

  // Weather & Atmosphere
  weather: {
    presetId: WeatherPresetId;
    windSpeedKts: number;
    windDirectionDeg: number;
    gustSpeedKts: number;
    effectiveWindKts: number;
    temperatureC: number;
    pressureInHg: number;
    humidityPct: number;
    turbulence: number; // 0..1
    windShear: number; // 0..1
    airDensityKgM3: number;
    densityAltitudeFt: number;
  };

  // Airflow Visualization (Wind Tunnel Mode)
  airflow: {
    windTunnelEnabled: boolean;
    isolatePropFlow: boolean;
    isolateWingtipVortices: boolean;
    layers: {
      particles: boolean;
      streamlines: boolean;
      velocityVectors: boolean;
      propSlipstream: boolean;
      wingtipVortices: boolean;
      turbulence: boolean;
      pressureOverlay: boolean;
    };
    particleDensity: number; // 0.25..1.0 multiplier of quality cap
    particleSize: number; // 0.5..2.0
    particleLifetimeSec: number; // 1.5..6.0
  };

  // Performance, Audio & Asset Settings
  settings: {
    graphicsQuality: GraphicsQuality;
    resolutionScale: number; // 0.6..1.0
    audioEnabled: boolean;
    audioVolume: number; // 0..1
    externalModelName: string | null;
    rendererStats: {
      fps: number;
      drawCalls: number;
      triangles: number;
      isSoftwareGl: boolean;
    };
  };
}

export function createInitialAircraftState(): AircraftState {
  const defaultWeather = WEATHER_PRESETS[1]; // Light Headwind for clear immediate airflow demonstration
  const breakers = {} as Record<CircuitBreakerId, boolean>;
  for (const b of ELECTRICAL_SPECS.breakers) {
    breakers[b.id] = true;
  }

  const makeCyl = (id: 1 | 2 | 3 | 4): CylinderState => ({
    id,
    pistonNorm: 0,
    pistonOffsetM: 0,
    conRodAngleRad: 0,
    intakeValveLift: 0,
    exhaustValveLift: 0,
    sparkFiring: false,
    chtF: 68,
    egtF: 68,
  });

  return {
    simTimeSec: 0,
    activeTab: 'EXTERIOR',
    cameraPreset: 'exterior',
    inspection: {
      leftDoorOpen: false,
      rightDoorOpen: false,
      cowlingOpen: false,
      xrayEnabled: false,
      xrayOpacity: 0.2,
      explodedAmount: 0,
      selectedComponentId: null,
      flapsDeg: 0,
      flapsActualDeg: 0,
      flapsMotorActive: false,
      controlTestAileron: 0,
      controlTestElevator: 0,
      controlTestRudder: 0,
      visibility: {
        fuselage: true,
        wings: true,
        cowling: true,
        engine: true,
        fuelTanks: true,
        electrical: true,
        cockpit: true,
        landingGear: true,
      },
    },
    controls: {
      throttle: 0.12,
      mixture: 1.0,
      magneto: 'OFF',
      starterEngaged: false,
      parkingBrake: true,
    },
    engine: {
      operatingState: 'OFF',
      rpm: 0,
      crankAngleRad: 0,
      cycleAngleDeg: 0,
      oilPressurePsi: 0,
      oilTempF: 68,
      chtAvgF: 68,
      egtAvgF: 68,
      fuelFlowGph: 0,
      fuelPressurePsi: 0,
      horsepower: 0,
      cylinders: [makeCyl(1), makeCyl(2), makeCyl(3), makeCyl(4)],
      combustionActive: false,
      starvedOfFuel: false,
    },
    fuel: {
      leftTankGal: 20.0,
      rightTankGal: 20.0,
      totalUsableGal: 40.0,
      totalWeightLbs: 40.0 * FUEL_SPECS.lbsPerGal,
      selector: 'BOTH',
      shutoffValveOpen: true,
      auxPumpSwitch: false,
      auxPumpRunning: false,
      fuelAvailable: true,
      fuelPressurePsi: 0,
      totalBurnedGal: 0,
    },
    electrical: {
      masterBat: true,
      masterAlt: true,
      avionicsBus1Switch: true,
      avionicsBus2Switch: true,
      standbyBatteryMode: 'ARM',
      landingLightSwitch: false,
      taxiLightSwitch: false,
      beaconStrobeSwitch: true,
      pitotHeatSwitch: false,
      alternatorFailed: false,
      mainBatterySoc: 0.96,
      standbyBatterySoc: 0.99,
      mainBusVolts: 24.6,
      essentialBusVolts: 24.6,
      alternatorAmps: 0,
      batteryAmps: -11.4,
      totalLoadAmps: 11.4,
      busPowered: {
        ESSENTIAL: true,
        PRIMARY_1: true,
        PRIMARY_2: true,
        AVIONICS_1: true,
        AVIONICS_2: true,
      },
      breakers,
      lightsActive: {
        landing: false,
        taxi: false,
        beaconStrobe: true,
        pitotHeat: false,
      },
    },
    weightBalance: {
      emptyWeightLbs: WEIGHT_BALANCE_SPECS.defaultEmptyWeightLbs,
      emptyArmIn: WEIGHT_BALANCE_SPECS.defaultEmptyArmIn,
      pilotWeightLbs: 175,
      frontPassengerWeightLbs: 165,
      frontSeatsArmIn: WEIGHT_BALANCE_SPECS.stations.frontSeatsDefaultArmIn,
      rearPassengersWeightLbs: 0,
      baggage1WeightLbs: 30,
      baggage2WeightLbs: 0,
      result: {
        totalWeightLbs: 2273,
        zeroFuelWeightLbs: 2033,
        totalMomentLbIn: 94346.5,
        zeroFuelMomentLbIn: 82826.5,
        cgArmIn: 41.51,
        zeroFuelCgArmIn: 40.74,
        inNormalEnvelope: true,
        inUtilityEnvelope: false,
        baggageCombinedLbs: 30,
        warnings: [],
        stations: [],
      },
    },
    avionics: {
      pfdPowered: true,
      mfdPowered: true,
      com1ActiveMhz: 118.3,
      com1StandbyMhz: 121.9,
      nav1ActiveMhz: 113.9,
      nav1StandbyMhz: 110.4,
      com2ActiveMhz: 122.8,
      com2StandbyMhz: 123.0,
      nav2ActiveMhz: 115.6,
      nav2StandbyMhz: 111.2,
      baroInHg: 29.92,
      headingBugDeg: 270,
      eisPage: 'ENGINE',
      indicatedAirspeedKts: 12,
      trueAirspeedKts: 12,
      pressureAltitudeFt: 0,
      densityAltitudeFt: 0,
      annunciators: [],
    },
    weather: {
      presetId: defaultWeather.id,
      windSpeedKts: defaultWeather.windSpeedKts,
      windDirectionDeg: defaultWeather.windDirectionDeg,
      gustSpeedKts: defaultWeather.gustSpeedKts,
      effectiveWindKts: defaultWeather.windSpeedKts,
      temperatureC: defaultWeather.temperatureC,
      pressureInHg: defaultWeather.pressureInHg,
      humidityPct: defaultWeather.humidityPct,
      turbulence: defaultWeather.turbulence,
      windShear: defaultWeather.windShear,
      airDensityKgM3: 1.225,
      densityAltitudeFt: 0,
    },
    airflow: {
      windTunnelEnabled: false,
      isolatePropFlow: false,
      isolateWingtipVortices: false,
      layers: {
        particles: true,
        streamlines: true,
        velocityVectors: false,
        propSlipstream: true,
        wingtipVortices: true,
        turbulence: false,
        pressureOverlay: true,
      },
      particleDensity: 0.75,
      particleSize: 1.0,
      particleLifetimeSec: 3.2,
    },
    settings: {
      graphicsQuality: 'medium',
      resolutionScale: 1.0,
      audioEnabled: false,
      audioVolume: 0.45,
      externalModelName: null,
      rendererStats: {
        fps: 0,
        drawCalls: 0,
        triangles: 0,
        isSoftwareGl: false,
      },
    },
  };
}
