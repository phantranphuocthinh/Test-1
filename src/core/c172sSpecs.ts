/**
 * Verified Cessna 172S Skyhawk SP (Garmin G1000 NAV III) Reference Specifications
 * Sourced from Cessna Model 172S POH / FAA-Approved AFM & Textron Lycoming IO-360-L2A Manual.
 */

export const C172S_DIMENSIONS = {
  wingspanM: 11.0, // 36 ft 1 in
  lengthM: 8.28, // 27 ft 2 in
  heightM: 2.72, // 8 ft 11 in
  wingAreaSqM: 16.17, // 174 sq ft
  propDiameterM: 1.905, // 75 in McCauley 1C235/LFA7570
  wingChordRootM: 1.63,
  wingChordTipM: 1.12,
  wheelTrackM: 2.53,
  wheelbaseM: 1.65,
} as const;

export const IO360_L2A_SPECS = {
  model: 'Textron Lycoming IO-360-L2A',
  propeller: 'McCauley 1C235/LFA7570 (75 in fixed-pitch 2-blade)',
  cylinders: 4,
  displacementCuIn: 360,
  ratedBhp: 180,
  ratedRpm: 2700,
  idleRpm: 680,
  staticMaxRpmSeaLevel: 2420,
  firingOrder: [1, 3, 2, 4] as const,
  // Crank throw angles (deg) and 720-deg 4-stroke TDC combustion offsets
  // Right bank (odd): #1 Front-Right, #3 Rear-Right
  // Left bank (even): #2 Front-Left, #4 Rear-Left
  cylinderLayout: [
    { id: 1, bank: 'right' as const, position: 'front' as const, crankThrowDeg: 0, fireOffsetDeg: 0 },
    { id: 2, bank: 'left' as const, position: 'front' as const, crankThrowDeg: 180, fireOffsetDeg: 360 },
    { id: 3, bank: 'right' as const, position: 'rear' as const, crankThrowDeg: 180, fireOffsetDeg: 180 },
    { id: 4, bank: 'left' as const, position: 'rear' as const, crankThrowDeg: 0, fireOffsetDeg: 540 },
  ],
  boreM: 0.1302, // 5.125 in
  strokeM: 0.1111, // 4.375 in
  crankRadiusM: 0.05555,
  conRodLengthM: 0.1651, // 6.50 in
  limits: {
    rpmMax: 2700,
    rpmGreenMin: 2100,
    rpmGreenMax: 2700,
    oilPsiMin: 20,
    oilPsiGreenMin: 50,
    oilPsiGreenMax: 90,
    oilPsiMax: 115,
    oilTempGreenMinF: 100,
    oilTempMaxF: 245,
    chtGreenMinF: 200,
    chtMaxF: 500,
    egtNormalMinF: 1250,
    egtNormalMaxF: 1650,
    fuelFlowMaxGph: 12.0,
  },
} as const;

export const FUEL_SPECS = {
  totalCapacityGal: 56.0,
  usableCapacityGal: 53.0,
  unusableCapacityGal: 3.0,
  usablePerTankGal: 26.5,
  lbsPerGal: 6.0, // 100LL Avgas standard weight
  fuelStationArmIn: 48.0,
} as const;

export type CircuitBreakerId =
  | 'ALT_FIELD'
  | 'PFD'
  | 'MFD'
  | 'NAV_COM_1'
  | 'NAV_COM_2'
  | 'FUEL_PUMP'
  | 'FLAPS'
  | 'LDG_TAXI'
  | 'BCN_STRB'
  | 'PITOT_HEAT';

export type ElectricalBusId =
  | 'ESSENTIAL'
  | 'PRIMARY_1'
  | 'PRIMARY_2'
  | 'AVIONICS_1'
  | 'AVIONICS_2';

export interface CircuitBreakerSpec {
  id: CircuitBreakerId;
  label: string;
  ratingAmps: number;
  loadAmps: number;
  bus: ElectricalBusId;
  description: string;
}

export const ELECTRICAL_SPECS = {
  nominalSystemVolts: 28.0,
  mainBatteryNominalVolts: 24.0,
  mainBatteryCapacityAh: 12.75,
  standbyBatteryNominalVolts: 24.0,
  standbyBatteryCapacityAh: 4.5,
  alternatorMaxAmps: 60.0,
  alternatorRegulatedVolts: 28.2,
  starterDrawAmps: 145.0,
  breakers: [
    {
      id: 'ALT_FIELD',
      label: 'ALT FLD',
      ratingAmps: 5,
      loadAmps: 1.8,
      bus: 'PRIMARY_1',
      description: 'Alternator field excitation & ACU overvoltage sensing circuit.',
    },
    {
      id: 'PFD',
      label: 'PFD',
      ratingAmps: 5,
      loadAmps: 3.2,
      bus: 'ESSENTIAL',
      description: 'Garmin G1000 Primary Flight Display & AHRS/ADC unit.',
    },
    {
      id: 'MFD',
      label: 'MFD',
      ratingAmps: 5,
      loadAmps: 3.4,
      bus: 'AVIONICS_2',
      description: 'Garmin G1000 Multi-Function Display & EIS display unit.',
    },
    {
      id: 'NAV_COM_1',
      label: 'NAV/COM 1',
      ratingAmps: 7.5,
      loadAmps: 2.6,
      bus: 'ESSENTIAL',
      description: 'GIA 63 #1 Integrated Avionics Unit (COM1 / NAV1 / GPS1).',
    },
    {
      id: 'NAV_COM_2',
      label: 'NAV/COM 2',
      ratingAmps: 7.5,
      loadAmps: 2.6,
      bus: 'AVIONICS_2',
      description: 'GIA 63 #2 Integrated Avionics Unit (COM2 / NAV2 / GPS2).',
    },
    {
      id: 'FUEL_PUMP',
      label: 'FUEL PUMP',
      ratingAmps: 5,
      loadAmps: 3.5,
      bus: 'PRIMARY_1',
      description: 'Auxiliary electric fuel boost pump for IO-360-L2A priming & backup.',
    },
    {
      id: 'FLAPS',
      label: 'FLAPS',
      ratingAmps: 10,
      loadAmps: 4.0,
      bus: 'PRIMARY_2',
      description: 'Electric wing flap actuator motor (0° / 10° / 20° / 30°).',
    },
    {
      id: 'LDG_TAXI',
      label: 'LDG/TAXI',
      ratingAmps: 10,
      loadAmps: 6.2,
      bus: 'PRIMARY_1',
      description: 'Left wing leading-edge landing and taxi lamps.',
    },
    {
      id: 'BCN_STRB',
      label: 'BCN/STRB',
      ratingAmps: 10,
      loadAmps: 4.8,
      bus: 'PRIMARY_2',
      description: 'Vertical fin flashing beacon, wingtip nav, and strobe lights.',
    },
    {
      id: 'PITOT_HEAT',
      label: 'PITOT HT',
      ratingAmps: 10,
      loadAmps: 5.5,
      bus: 'PRIMARY_2',
      description: 'Left wing pitot tube anti-ice heating element.',
    },
  ] as readonly CircuitBreakerSpec[],
} as const;

export const WEIGHT_BALANCE_SPECS = {
  datumDescription: 'Lower portion of front face of engine firewall (Station 0.0 in)',
  defaultEmptyWeightLbs: 1663,
  defaultEmptyArmIn: 40.5,
  maxRampWeightNormalLbs: 2558,
  maxTakeoffWeightNormalLbs: 2550,
  maxTakeoffWeightUtilityLbs: 2200,
  maxBaggage1Lbs: 120,
  maxBaggage2Lbs: 50,
  maxBaggageCombinedLbs: 120,
  stations: {
    frontSeatsDefaultArmIn: 37.0,
    frontSeatsMinArmIn: 34.0,
    frontSeatsMaxArmIn: 46.0,
    rearSeatsArmIn: 73.0,
    fuelArmIn: 48.0,
    baggage1ArmIn: 95.0,
    baggage2ArmIn: 123.0,
  },
  // Verified POH Section 2 & 6 Normal Category CG Envelope vertices [cgIn, weightLbs]
  normalEnvelope: [
    [35.0, 1500],
    [35.0, 1950],
    [41.0, 2550],
    [47.3, 2550],
    [47.3, 1500],
  ] as readonly (readonly [number, number])[],
  // Verified POH Utility Category CG Envelope vertices [cgIn, weightLbs]
  utilityEnvelope: [
    [35.0, 1500],
    [35.0, 1950],
    [37.5, 2200],
    [40.5, 2200],
    [40.5, 1500],
  ] as readonly (readonly [number, number])[],
} as const;

export type WeatherPresetId =
  | 'calm'
  | 'light_wind'
  | 'strong_crosswind'
  | 'gusty_wind'
  | 'turbulent';

export interface WeatherPreset {
  id: WeatherPresetId;
  name: string;
  description: string;
  windSpeedKts: number;
  windDirectionDeg: number; // Direction wind blows FROM relative to nose (0° = headwind)
  gustSpeedKts: number;
  temperatureC: number;
  pressureInHg: number;
  humidityPct: number;
  turbulence: number; // 0..1
  windShear: number; // 0..1
}

export const WEATHER_PRESETS: readonly WeatherPreset[] = [
  {
    id: 'calm',
    name: 'Calm Hangar / ISA',
    description: 'Standard day (15°C, 29.92 inHg), minimal ambient breeze.',
    windSpeedKts: 2,
    windDirectionDeg: 0,
    gustSpeedKts: 0,
    temperatureC: 15,
    pressureInHg: 29.92,
    humidityPct: 40,
    turbulence: 0.05,
    windShear: 0.0,
  },
  {
    id: 'light_wind',
    name: 'Light Headwind',
    description: '12 kt steady headwind aligned along nose for clean wing airflow.',
    windSpeedKts: 12,
    windDirectionDeg: 0,
    gustSpeedKts: 2,
    temperatureC: 18,
    pressureInHg: 30.05,
    humidityPct: 45,
    turbulence: 0.15,
    windShear: 0.1,
  },
  {
    id: 'strong_crosswind',
    name: 'Strong Crosswind',
    description: '24 kt 65° starboard crosswind demonstrating asymmetric flow & yaw deflection.',
    windSpeedKts: 24,
    windDirectionDeg: 65,
    gustSpeedKts: 5,
    temperatureC: 12,
    pressureInHg: 29.75,
    humidityPct: 60,
    turbulence: 0.35,
    windShear: 0.3,
  },
  {
    id: 'gusty_wind',
    name: 'Gusty Wind',
    description: '18 kt wind gusting +14 kt with noticeable velocity surges.',
    windSpeedKts: 18,
    windDirectionDeg: 20,
    gustSpeedKts: 14,
    temperatureC: 22,
    pressureInHg: 29.62,
    humidityPct: 55,
    turbulence: 0.55,
    windShear: 0.45,
  },
  {
    id: 'turbulent',
    name: 'Turbulent Conditions',
    description: 'High-shear convective turbulence with chaotic eddies & vortex breakdown.',
    windSpeedKts: 28,
    windDirectionDeg: 35,
    gustSpeedKts: 16,
    temperatureC: 31,
    pressureInHg: 29.45,
    humidityPct: 75,
    turbulence: 0.9,
    windShear: 0.8,
  },
] as const;

export interface ComponentMetadata {
  id: string;
  name: string;
  subsystem: SubsystemVisibilityKey;
  summary: string;
  specs: string[];
}

export type SubsystemVisibilityKey =
  | 'fuselage'
  | 'wings'
  | 'cowling'
  | 'engine'
  | 'fuelTanks'
  | 'electrical'
  | 'cockpit'
  | 'landingGear';

export const COMPONENT_CATALOG: Record<string, ComponentMetadata> = {
  fuselage: {
    id: 'fuselage',
    name: 'Semi-Monocoque Fuselage',
    subsystem: 'fuselage',
    summary: 'Riveted 2024-T3 aluminum alloy stressed-skin structure enclosing cabin, firewall, and tailcone.',
    specs: ['Overall Length: 27 ft 2 in (8.28 m)', 'Firewall Datum: Station 0.0 in', '4-seat high-wing cabin'],
  },
  wings: {
    id: 'wings',
    name: 'Strut-Braced High Wings (NACA 2412)',
    subsystem: 'wings',
    summary: 'All-metal two-spar cambered wings housing integral 28-gal fuel bays, slotted flaps, and Frise ailerons.',
    specs: ['Wingspan: 36 ft 1 in (11.00 m)', 'Wing Area: 174 sq ft (16.17 m²)', 'Flap Travel: 0° / 10° / 20° / 30°'],
  },
  cowling: {
    id: 'cowling',
    name: 'Split Engine Cowling',
    subsystem: 'cowling',
    summary: 'Upper and lower fiberglass/aluminum aerodynamic cowling directing ram cooling air over IO-360 cylinders.',
    specs: ['Removable inspection panels', 'Dual forward cooling intakes', 'Lower cowl cooling outlet'],
  },
  engine: {
    id: 'engine',
    name: 'Lycoming IO-360-L2A Powerplant',
    subsystem: 'engine',
    summary: '4-cylinder horizontally opposed, direct-drive, air-cooled, fuel-injected engine rated at 180 BHP.',
    specs: ['Firing Order: 1–3–2–4', 'Max Rated: 180 BHP @ 2700 RPM', 'Displacement: 360 cu in (5.9 L)'],
  },
  propeller: {
    id: 'propeller',
    name: 'McCauley 1C235/LFA7570 Propeller',
    subsystem: 'engine',
    summary: 'Fixed-pitch 2-blade forged aluminum alloy propeller bolted directly to the IO-360 crankshaft flange.',
    specs: ['Diameter: 75 in (1.905 m)', 'Direct Drive 1:1 with Crankshaft', 'Spinner Fairing Mounted'],
  },
  fuelTanks: {
    id: 'fuelTanks',
    name: 'Integral Wing Fuel Tanks (Left & Right)',
    subsystem: 'fuelTanks',
    summary: 'Sealed wet-wing bays gravity-feeding through a 3-position selector valve and emergency shutoff.',
    specs: ['Total: 56.0 US gal (53.0 usable)', 'Fuel Grade: 100LL Avgas (6.0 lbs/gal)', 'CG Station Arm: 48.0 in'],
  },
  electrical: {
    id: 'electrical',
    name: '28V DC Electrical Distribution System',
    subsystem: 'electrical',
    summary: 'Dual-battery architecture (24V Main + 24V Standby) paired with a 28V/60A alternator and split buses.',
    specs: ['Alternator: 28V / 60A belt-driven', 'Main Battery: 24V Left Firewall', 'Standby Battery powers Essential Bus'],
  },
  cockpit: {
    id: 'cockpit',
    name: 'Garmin G1000 NAV III Flight Deck',
    subsystem: 'cockpit',
    summary: 'Integrated dual-screen glass flight deck with Primary Flight Display, MFD/EIS, switches, and push-pull breakers.',
    specs: ['PFD on Essential Bus', 'MFD on Avionics Bus 2', 'Interactive switches, levers & breakers'],
  },
  landingGear: {
    id: 'landingGear',
    name: 'Fixed Tricycle Landing Gear',
    subsystem: 'landingGear',
    summary: 'Tubular spring-steel main landing gear with aerodynamic wheel fairings and steerable air-oil nose strut.',
    specs: ['Wheel Track: 8 ft 3.5 in (2.53 m)', 'Oleo-Pneumatic Nose Strut', 'Hydraulic Disc Main Brakes'],
  },
};
