import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Gauge,
  Play,
  Power,
  RotateCcw,
  Upload,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
} from 'lucide-react';
import {
  AircraftState,
  CameraPresetId,
  FuelSelectorPosition,
  GraphicsQuality,
  MagnetoPosition,
  StandbyBatteryMode,
} from '../core/AircraftState';
import {
  COMPONENT_CATALOG,
  ELECTRICAL_SPECS,
  SubsystemVisibilityKey,
  WEATHER_PRESETS,
} from '../core/c172sSpecs';
import { SimulationEngine } from '../core/SimulationEngine';
import { AvionicsPanel } from './AvionicsPanel';
import { WeightBalancePanel } from './WeightBalancePanel';

interface ControlDrawerProps {
  state: AircraftState;
  sim: SimulationEngine;
  uiTick: number;
  onUploadGlb: (file: File) => Promise<void>;
  onClearGlb: () => void;
}

const VISIBILITY_LABELS: { key: SubsystemVisibilityKey; label: string }[] = [
  { key: 'fuselage', label: 'Plane Body' },
  { key: 'wings', label: 'Wings' },
  { key: 'cowling', label: 'Engine Hood' },
  { key: 'engine', label: 'Engine' },
  { key: 'fuelTanks', label: 'Fuel Tanks' },
  { key: 'electrical', label: 'Wiring & Battery' },
  { key: 'cockpit', label: 'Cockpit' },
  { key: 'landingGear', label: 'Wheels' },
];

const CAMERA_LABELS: { id: CameraPresetId; label: string }[] = [
  { id: 'exterior', label: 'Outside View' },
  { id: 'tail', label: 'Front View' },
  { id: 'cockpit', label: 'Pilot Seat' },
  { id: 'engine', label: 'Engine Bay' },
  { id: 'xray', label: 'Top Angle' },
  { id: 'airflow', label: 'Wind Tunnel' },
];

const btnClass = (active: boolean) =>
  `px-3 py-2 rounded-[2px] text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer border ${
    active
      ? 'bg-white text-black border-white font-semibold'
      : 'bg-[#0e0e0e] text-neutral-300 border-white/15 hover:text-white hover:border-white/35'
  }`;

const sectionTitle = 'text-[12px] font-semibold text-white';
const helperText = 'text-[11px] text-neutral-400 leading-relaxed';
const divider = 'pt-4 border-t border-white/10';

export const ControlDrawer: React.FC<ControlDrawerProps> = ({
  state,
  sim,
  uiTick,
  onUploadGlb,
  onClearGlb,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [glbStatus, setGlbStatus] = useState<string | null>(null);
  const [systemsSubTab, setSystemsSubTab] = useState<'ENGINE' | 'ELECTRICAL' | 'AVIONICS'>('ENGINE');
  const [showBreakers, setShowBreakers] = useState(false);
  const [showAdvancedWeather, setShowAdvancedWeather] = useState(false);

  const tab = state.activeTab;
  const eng = state.engine;
  const el = state.electrical;
  const fuel = state.fuel;
  const insp = state.inspection;
  const wx = state.weather;
  const af = state.airflow;

  const selectedMeta = insp.selectedComponentId
    ? COMPONENT_CATALOG[insp.selectedComponentId]
    : null;

  const handleGlbChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setGlbStatus('Loading model...');
    try {
      await onUploadGlb(file);
      setGlbStatus(`Loaded: ${file.name}`);
    } catch (err) {
      setGlbStatus(err instanceof Error ? err.message : 'Could not load model');
    } finally {
      e.target.value = '';
    }
  };

  const resetAllDemo = () => {
    sim.quickShutdownEngine();
    sim.updateInspection(
      {
        leftDoorOpen: false,
        rightDoorOpen: false,
        cowlingOpen: false,
        flapsDeg: 0,
        xrayEnabled: false,
        explodedAmount: 0,
        controlTestAileron: 0,
        controlTestElevator: 0,
        controlTestRudder: 0,
        selectedComponentId: null,
      },
      {
        fuselage: true,
        wings: true,
        cowling: true,
        engine: true,
        fuelTanks: true,
        electrical: true,
        cockpit: true,
        landingGear: true,
      }
    );
    sim.updateAirflow({
      windTunnelEnabled: false,
      isolatePropFlow: false,
      isolateWingtipVortices: false,
    });
    sim.setWeatherPreset('light_wind');
    sim.setCameraPreset('exterior');
  };

  // =========================================================================
  // 1. EXPLORE TAB — Beginner-Friendly Quick Demos + Moving Parts + Cameras
  // =========================================================================
  if (tab === 'EXTERIOR') {
    const engineRunning = eng.rpm > 120;
    const controlsMoved =
      insp.controlTestAileron !== 0 ||
      insp.controlTestElevator !== 0 ||
      insp.controlTestRudder !== 0;

    return (
      <div className="space-y-4 text-[12px]">
        {/* One-Click Guided Demos */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className={sectionTitle}>Try These First</span>
            <button
              type="button"
              onClick={resetAllDemo}
              className="inline-flex items-center gap-1 text-[11px] text-neutral-400 hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset All
            </button>
          </div>
          <p className={helperText}>
            Pick any demo below to see the aircraft in action right away.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                if (engineRunning) {
                  sim.quickShutdownEngine();
                } else {
                  sim.quickStartEngine();
                  sim.setThrottle(0.32);
                }
              }}
              className={`flex items-center gap-2 px-3 py-2.5 rounded-[2px] border text-left transition-colors cursor-pointer ${
                engineRunning
                  ? 'bg-white text-black border-white font-semibold'
                  : 'bg-[#101010] text-white border-white/20 hover:border-white/50'
              }`}
            >
              <Play className="w-3.5 h-3.5 shrink-0 fill-current" />
              <span className="truncate">{engineRunning ? 'Stop Engine' : 'Start Engine'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const opening = !(insp.cowlingOpen && insp.leftDoorOpen);
                sim.updateInspection({
                  leftDoorOpen: opening,
                  rightDoorOpen: opening,
                  cowlingOpen: opening,
                  xrayEnabled: false,
                });
                sim.setCameraPreset(opening ? 'engine' : 'exterior');
              }}
              className={`flex items-center gap-2 px-3 py-2.5 rounded-[2px] border text-left transition-colors cursor-pointer ${
                insp.cowlingOpen
                  ? 'bg-white text-black border-white font-semibold'
                  : 'bg-[#101010] text-white border-white/20 hover:border-white/50'
              }`}
            >
              <Wrench className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {insp.cowlingOpen ? 'Close Panels' : 'Open Doors & Hood'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                sim.setActiveTab('X-RAY');
                sim.updateInspection({ xrayEnabled: true });
              }}
              className="flex items-center gap-2 px-3 py-2.5 rounded-[2px] border bg-[#101010] text-white border-white/20 hover:border-white/50 text-left transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">X-Ray Inside</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sim.setWeatherPreset('light_wind');
                sim.updateWeather({ windSpeedKts: 22 });
                sim.setActiveTab('AIRFLOW');
              }}
              className="flex items-center gap-2 px-3 py-2.5 rounded-[2px] border bg-[#101010] text-white border-white/20 hover:border-white/50 text-left transition-colors cursor-pointer"
            >
              <Wind className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">See Wind & Lift</span>
            </button>

            <button
              type="button"
              onClick={() => sim.setActiveTab('COCKPIT')}
              className="col-span-2 flex items-center justify-center gap-2 px-3 py-2 rounded-[2px] border bg-[#0c0c0c] text-neutral-200 border-white/15 hover:text-white hover:border-white/40 transition-colors cursor-pointer"
            >
              <Gauge className="w-3.5 h-3.5 shrink-0" />
              <span>Sit Inside the Pilot Seat</span>
            </button>
          </div>
        </div>

        {/* Camera Angles */}
        <div className={`space-y-2 ${divider}`}>
          <div className={sectionTitle}>Camera View</div>
          <div className="grid grid-cols-3 gap-1.5">
            {CAMERA_LABELS.map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => sim.setCameraPreset(cam.id)}
                className={btnClass(state.cameraPreset === cam.id)}
              >
                {cam.label}
              </button>
            ))}
          </div>
        </div>

        {/* Doors, Hood & Wing Flaps */}
        <div className={`space-y-2.5 ${divider}`}>
          <div className={sectionTitle}>Doors, Hood & Wing Flaps</div>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => sim.updateInspection({ leftDoorOpen: !insp.leftDoorOpen })}
              className={btnClass(insp.leftDoorOpen)}
            >
              Left Door
            </button>
            <button
              type="button"
              onClick={() => sim.updateInspection({ rightDoorOpen: !insp.rightDoorOpen })}
              className={btnClass(insp.rightDoorOpen)}
            >
              Right Door
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !insp.cowlingOpen;
                sim.updateInspection({ cowlingOpen: next });
                if (next) sim.setCameraPreset('engine');
              }}
              className={btnClass(insp.cowlingOpen)}
            >
              Engine Hood
            </button>
          </div>

          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-neutral-300 font-medium">Wing Flaps</span>
              <span className="text-[11px] text-neutral-400">Extra lift for slow flight</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {([0, 10, 20, 30] as const).map((deg) => (
                <button
                  key={deg}
                  type="button"
                  onClick={() => sim.updateInspection({ flapsDeg: deg })}
                  className={btnClass(insp.flapsDeg === deg)}
                >
                  {deg === 0 ? 'Up (0°)' : `${deg}°`}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Engine Power & Moving Flight Controls */}
        <div className={`space-y-3 ${divider}`}>
          <div className="flex items-center justify-between gap-2">
            <span className={sectionTitle}>Engine & Steering Surfaces</span>
            {controlsMoved && (
              <button
                type="button"
                onClick={() =>
                  sim.updateInspection({
                    controlTestAileron: 0,
                    controlTestElevator: 0,
                    controlTestRudder: 0,
                  })
                }
                className="text-[11px] text-neutral-400 hover:text-white underline cursor-pointer"
              >
                Center all
              </button>
            )}
          </div>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-neutral-200 font-medium">Engine Power (Throttle)</span>
              <span className="font-mono text-[11px] tabular-nums text-white">
                {Math.round(state.controls.throttle * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={state.controls.throttle}
              onChange={(e) => sim.setThrottle(Number(e.target.value))}
              className="lab-slider w-full"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-neutral-200 font-medium">Roll Wings (Ailerons)</span>
              <span className="font-mono text-[11px] tabular-nums text-neutral-300">
                {insp.controlTestAileron === 0
                  ? 'Level'
                  : insp.controlTestAileron < 0
                    ? `Left ${Math.abs(Math.round(insp.controlTestAileron * 20))}°`
                    : `Right ${Math.round(insp.controlTestAileron * 20)}°`}
              </span>
            </div>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={insp.controlTestAileron}
              onChange={(e) =>
                sim.updateInspection({ controlTestAileron: Number(e.target.value) })
              }
              className="lab-slider w-full"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-neutral-200 font-medium">Nose Up / Down (Elevator)</span>
              <span className="font-mono text-[11px] tabular-nums text-neutral-300">
                {insp.controlTestElevator === 0
                  ? 'Level'
                  : insp.controlTestElevator > 0
                    ? `Up ${Math.round(insp.controlTestElevator * 24)}°`
                    : `Down ${Math.abs(Math.round(insp.controlTestElevator * 24))}°`}
              </span>
            </div>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={insp.controlTestElevator}
              onChange={(e) =>
                sim.updateInspection({ controlTestElevator: Number(e.target.value) })
              }
              className="lab-slider w-full"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-neutral-200 font-medium">Turn Tail (Rudder)</span>
              <span className="font-mono text-[11px] tabular-nums text-neutral-300">
                {insp.controlTestRudder === 0
                  ? 'Straight'
                  : insp.controlTestRudder < 0
                    ? `Left ${Math.abs(Math.round(insp.controlTestRudder * 18))}°`
                    : `Right ${Math.round(insp.controlTestRudder * 18)}°`}
              </span>
            </div>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={insp.controlTestRudder}
              onChange={(e) =>
                sim.updateInspection({ controlTestRudder: Number(e.target.value) })
              }
              className="lab-slider w-full"
            />
          </label>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. COCKPIT TAB — Plain-English Switches & Live Flight Screens
  // =========================================================================
  if (tab === 'COCKPIT') {
    return (
      <div className="space-y-4 text-[12px]">
        <div className="space-y-2.5 pb-4 border-b border-white/10">
          <div className={sectionTitle}>Power & Ignition Switches</div>
          <p className={helperText}>
            Turn on Battery and Flight Screens to light up the dashboard, or press Start to fire up
            the engine.
          </p>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => sim.setElectricalSwitch('masterBat', !el.masterBat)}
              className={btnClass(el.masterBat)}
            >
              Battery: {el.masterBat ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => sim.setElectricalSwitch('masterAlt', !el.masterAlt)}
              className={btnClass(el.masterAlt)}
            >
              Generator: {el.masterAlt ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() =>
                sim.setElectricalSwitch('avionicsBus1Switch', !el.avionicsBus1Switch)
              }
              className={btnClass(el.avionicsBus1Switch)}
            >
              Left Screen: {el.avionicsBus1Switch ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() =>
                sim.setElectricalSwitch('avionicsBus2Switch', !el.avionicsBus2Switch)
              }
              className={btnClass(el.avionicsBus2Switch)}
            >
              Right Screen: {el.avionicsBus2Switch ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => sim.setAuxFuelPump(!fuel.auxPumpSwitch)}
              className={btnClass(fuel.auxPumpSwitch)}
            >
              Fuel Pump: {fuel.auxPumpSwitch ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => sim.setParkingBrake(!state.controls.parkingBrake)}
              className={btnClass(state.controls.parkingBrake)}
            >
              Parking Brake: {state.controls.parkingBrake ? 'Set' : 'Off'}
            </button>
          </div>

          <div className="space-y-1.5 pt-1">
            <div className="text-[11px] text-neutral-400">Ignition Key</div>
            <div className="grid grid-cols-5 gap-1">
              {(['OFF', 'R', 'L', 'BOTH', 'START'] as MagnetoPosition[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => (m === 'START' ? sim.quickStartEngine() : sim.setMagneto(m))}
                  className={`py-1.5 rounded-[2px] text-[11px] font-medium border cursor-pointer transition-colors ${
                    state.controls.magneto === m
                      ? 'bg-white text-black border-white font-semibold'
                      : 'bg-[#0e0e0e] text-neutral-300 border-white/15 hover:text-white'
                  }`}
                >
                  {m === 'OFF' ? 'Off' : m === 'BOTH' ? 'Both' : m === 'START' ? 'Start' : m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <AvionicsPanel state={state} sim={sim} uiTick={uiTick} />
      </div>
    );
  }

  // =========================================================================
  // 3. X-RAY TAB — See Inside & Pull Parts Apart
  // =========================================================================
  if (tab === 'X-RAY') {
    return (
      <div className="space-y-4 text-[12px]">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className={sectionTitle}>X-Ray Vision</span>
            <button
              type="button"
              onClick={() => sim.updateInspection({ xrayEnabled: !insp.xrayEnabled })}
              className={btnClass(insp.xrayEnabled)}
            >
              {insp.xrayEnabled ? 'X-Ray On' : 'X-Ray Off'}
            </button>
          </div>
          <p className={helperText}>
            Make the aluminum shell see-through or pull the aircraft apart to inspect the engine,
            fuel tanks, and structure.
          </p>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-neutral-200 font-medium">Outer Skin Opacity</span>
              <span className="font-mono text-[11px] tabular-nums text-white">
                {Math.round(insp.xrayOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.08}
              max={0.45}
              step={0.01}
              value={insp.xrayOpacity}
              onChange={(e) => sim.updateInspection({ xrayOpacity: Number(e.target.value) })}
              className="lab-slider w-full"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-neutral-200 font-medium">Pull Parts Apart (Exploded View)</span>
              <span className="font-mono text-[11px] tabular-nums text-white">
                {Math.round(insp.explodedAmount * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={insp.explodedAmount}
              onChange={(e) => sim.updateInspection({ explodedAmount: Number(e.target.value) })}
              className="lab-slider w-full"
            />
          </label>

          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => sim.setCameraPreset('engine')}
              className={btnClass(false)}
            >
              Zoom to Engine
            </button>
            <button
              type="button"
              onClick={() =>
                sim.updateInspection(
                  { explodedAmount: 0, xrayEnabled: false, cowlingOpen: false },
                  {
                    fuselage: true,
                    wings: true,
                    cowling: true,
                    engine: true,
                    fuelTanks: true,
                    electrical: true,
                    cockpit: true,
                    landingGear: true,
                  }
                )
              }
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[2px] bg-[#0e0e0e] text-neutral-300 hover:text-white border border-white/15 text-[12px] font-medium cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Put Back Together
            </button>
          </div>
        </div>

        {/* Show / Hide Sections */}
        <div className={`space-y-2 ${divider}`}>
          <div className={sectionTitle}>Show or Hide Parts</div>
          <div className="grid grid-cols-2 gap-1.5">
            {VISIBILITY_LABELS.map(({ key, label }) => {
              const on = insp.visibility[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => sim.updateInspection({}, { [key]: !on })}
                  className={`flex items-center justify-between px-3 py-2 rounded-[2px] text-[12px] cursor-pointer transition-colors border ${
                    on
                      ? 'bg-[#121212] border-white/30 text-white'
                      : 'bg-black border-white/10 text-neutral-500 line-through'
                  }`}
                >
                  <span>{label}</span>
                  <span className="text-[10px] font-mono">{on ? 'Shown' : 'Hidden'}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Part Inspector */}
        <div className="bg-[#090909] border border-white/15 rounded-[3px] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className={sectionTitle}>Learn About a Part</span>
            <select
              aria-label="Inspect Aircraft Component"
              value={insp.selectedComponentId ?? ''}
              onChange={(e) =>
                sim.updateInspection({
                  selectedComponentId: e.target.value || null,
                })
              }
              className="bg-black border border-white/20 rounded-[2px] px-2 py-1 text-[11px] text-white max-w-[180px]"
            >
              <option value="">Choose a part...</option>
              {Object.values(COMPONENT_CATALOG).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {selectedMeta ? (
            <div className="space-y-1.5">
              <div className="text-[12px] font-semibold text-white">{selectedMeta.name}</div>
              <p className={helperText}>{selectedMeta.summary}</p>
              <ul className="space-y-0.5 text-[11px] font-mono text-neutral-300 pt-1">
                {selectedMeta.specs.map((sp) => (
                  <li key={sp}>· {sp}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className={helperText}>
              Click any part directly on the 3D airplane or choose one above to see how it works.
            </p>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 4. ENGINE & POWER TAB (SYSTEMS)
  // =========================================================================
  if (tab === 'SYSTEMS') {
    return (
      <div className="space-y-4 text-[12px]">
        <div className="grid grid-cols-3 gap-1.5 border-b border-white/10 pb-3">
          {(
            [
              { id: 'ENGINE', label: 'Engine' },
              { id: 'ELECTRICAL', label: 'Power' },
              { id: 'AVIONICS', label: 'Screens' },
            ] as const
          ).map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => setSystemsSubTab(sub.id)}
              className={btnClass(systemsSubTab === sub.id)}
            >
              {sub.label}
            </button>
          ))}
        </div>

        {systemsSubTab === 'ENGINE' && (
          <div className="space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className={sectionTitle}>4-Cylinder Piston Engine</div>
                  <div className="text-[11px] text-neutral-400">
                    Status:{' '}
                    <span className="text-white font-medium">
                      {eng.operatingState === 'RUNNING'
                        ? 'Running'
                        : eng.operatingState === 'CRANKING' || eng.operatingState === 'STARTING'
                          ? 'Starting...'
                          : eng.operatingState === 'SHUTTING_DOWN'
                            ? 'Spinning Down'
                            : 'Off'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => sim.quickStartEngine()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[2px] bg-white text-black hover:bg-neutral-200 text-[12px] font-semibold cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" /> Start
                  </button>
                  <button
                    type="button"
                    onClick={() => sim.quickShutdownEngine()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[2px] bg-[#0e0e0e] hover:bg-white/12 text-neutral-300 border border-white/15 text-[12px] font-medium cursor-pointer"
                  >
                    <Power className="w-3 h-3" /> Stop
                  </button>
                </div>
              </div>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-200 font-medium">Engine Power (Throttle)</span>
                  <span className="font-mono text-[11px] tabular-nums text-white">
                    {Math.round(state.controls.throttle * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={state.controls.throttle}
                  onChange={(e) => sim.setThrottle(Number(e.target.value))}
                  className="lab-slider w-full"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-200 font-medium">Fuel Mixture (Rich / Cutoff)</span>
                  <span className="font-mono text-[11px] tabular-nums text-white">
                    {state.controls.mixture < 0.08
                      ? 'Fuel Cut Off'
                      : `${Math.round(state.controls.mixture * 100)}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={state.controls.mixture}
                  onChange={(e) => sim.setMixture(Number(e.target.value))}
                  className="lab-slider w-full"
                />
                <div className="text-[10px] text-neutral-500">
                  Pull to 0% to starve the engine of fuel and shut it down cleanly.
                </div>
              </label>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-200 font-medium">Spark Plugs (Magnetos)</span>
                  <button
                    type="button"
                    onMouseDown={() => sim.setStarterEngaged(true)}
                    onMouseUp={() => sim.setStarterEngaged(false)}
                    onMouseLeave={() => {
                      if (state.controls.starterEngaged) sim.setStarterEngaged(false);
                    }}
                    className={`px-2.5 py-1 rounded-[2px] text-[11px] border cursor-pointer ${
                      state.controls.starterEngaged
                        ? 'bg-white text-black border-white font-semibold'
                        : 'bg-[#0e0e0e] text-neutral-300 border-white/15 hover:text-white'
                    }`}
                  >
                    Hold to Crank
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['OFF', 'R', 'L', 'BOTH'] as MagnetoPosition[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => sim.setMagneto(m)}
                      className={btnClass(state.controls.magneto === m)}
                    >
                      {m === 'OFF'
                        ? 'Off'
                        : m === 'R'
                          ? 'Right'
                          : m === 'L'
                            ? 'Left'
                            : 'Both'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 tabular-nums">
              <div className="bg-[#090909] border border-white/12 rounded-[3px] p-3">
                <div className="text-[11px] text-neutral-400">Propeller Speed</div>
                <div className="text-base font-mono font-semibold text-white mt-0.5">
                  {Math.round(eng.rpm)} RPM
                </div>
                <div className="text-[11px] font-mono text-neutral-400">
                  {eng.horsepower.toFixed(0)} Horsepower
                </div>
              </div>
              <div className="bg-[#090909] border border-white/12 rounded-[3px] p-3">
                <div className="text-[11px] text-neutral-400">Oil Pressure</div>
                <div className="text-base font-mono font-semibold text-white mt-0.5">
                  {eng.oilPressurePsi.toFixed(0)} PSI
                </div>
                <div className="text-[11px] font-mono text-neutral-400">
                  Temp {eng.oilTempF.toFixed(0)} °F
                </div>
              </div>
              <div className="bg-[#090909] border border-white/12 rounded-[3px] p-3">
                <div className="text-[11px] text-neutral-400">Engine Heat</div>
                <div className="text-base font-mono font-semibold text-white mt-0.5">
                  {eng.chtAvgF.toFixed(0)} °F
                </div>
                <div className="text-[11px] font-mono text-neutral-400">
                  Exhaust {eng.egtAvgF.toFixed(0)} °F
                </div>
              </div>
              <div className="bg-[#090909] border border-white/12 rounded-[3px] p-3">
                <div className="text-[11px] text-neutral-400">Fuel Burn</div>
                <div className="text-base font-mono font-semibold text-white mt-0.5">
                  {eng.fuelFlowGph.toFixed(1)} gal/hr
                </div>
                <div className="text-[11px] font-mono text-neutral-400">
                  Crank {Math.round(eng.cycleAngleDeg)}°
                </div>
              </div>
            </div>
          </div>
        )}

        {systemsSubTab === 'ELECTRICAL' && (
          <div className="space-y-4">
            <div className="space-y-3">
              <p className={helperText}>
                The battery powers the plane before start. Once running, the engine generator
                recharges the battery.
              </p>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => sim.setElectricalSwitch('masterBat', !el.masterBat)}
                  className={btnClass(el.masterBat)}
                >
                  Main Battery: {el.masterBat ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() => sim.setElectricalSwitch('masterAlt', !el.masterAlt)}
                  className={btnClass(el.masterAlt)}
                >
                  Generator: {el.masterAlt ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    sim.setElectricalSwitch('alternatorFailed', !el.alternatorFailed)
                  }
                  className={`col-span-2 ${btnClass(el.alternatorFailed)}`}
                >
                  {el.alternatorFailed
                    ? 'Generator Failure Active (Click to Fix)'
                    : 'Test Generator Failure'}
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] text-neutral-400">Backup Emergency Battery</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['OFF', 'ARM', 'TEST'] as StandbyBatteryMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => sim.setStandbyBatteryMode(mode)}
                      className={btnClass(el.standbyBatteryMode === mode)}
                    >
                      {mode === 'OFF' ? 'Off' : mode === 'ARM' ? 'Ready' : 'Test'}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-200 font-medium">Battery Charge Level</span>
                  <span className="font-mono text-[11px] tabular-nums text-white">
                    {Math.round(el.mainBatterySoc * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={el.mainBatterySoc}
                  onChange={(e) => sim.setBatterySoc(Number(e.target.value))}
                  className="lab-slider w-full"
                />
              </label>

              <div className="grid grid-cols-3 gap-2 tabular-nums bg-[#090909] border border-white/12 rounded-[3px] p-3">
                <div>
                  <div className="text-[10px] text-neutral-400">Main Power</div>
                  <div className="font-mono text-[13px] font-semibold text-white">
                    {el.mainBusVolts.toFixed(1)} V
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-neutral-400">Backup Bus</div>
                  <div className="font-mono text-[13px] font-semibold text-white">
                    {el.essentialBusVolts.toFixed(1)} V
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-neutral-400">Charge Flow</div>
                  <div className="font-mono text-[13px] text-neutral-200">
                    {el.batteryAmps >= 0 ? '+' : ''}
                    {el.batteryAmps.toFixed(0)} A
                  </div>
                </div>
              </div>
            </div>

            <div className={divider}>
              <button
                type="button"
                onClick={() => setShowBreakers((v) => !v)}
                className="w-full flex items-center justify-between text-left py-1 text-neutral-200 hover:text-white cursor-pointer"
              >
                <span className={sectionTitle}>Circuit Breakers (Fuses)</span>
                {showBreakers ? (
                  <ChevronUp className="w-4 h-4 text-neutral-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-neutral-400" />
                )}
              </button>

              {showBreakers && (
                <div className="mt-2 space-y-2">
                  <p className={helperText}>
                    Click any breaker to pull it out and cut power to that individual system.
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ELECTRICAL_SPECS.breakers.map((b) => {
                      const closed = el.breakers[b.id];
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => sim.toggleCircuitBreaker(b.id)}
                          title={b.description}
                          className={`flex items-center justify-between px-2.5 py-2 rounded-[2px] border text-left cursor-pointer transition-colors ${
                            closed
                              ? 'bg-[#0e0e0e] border-white/15 text-white hover:border-white/40'
                              : 'bg-white border-white text-black'
                          }`}
                        >
                          <span className="text-[11px] font-medium truncate">{b.label}</span>
                          <span
                            className={`font-mono text-[10px] shrink-0 ml-1 ${
                              closed ? 'text-neutral-400' : 'text-black font-semibold'
                            }`}
                          >
                            {closed ? 'In' : 'Out'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {systemsSubTab === 'AVIONICS' && <AvionicsPanel state={state} sim={sim} uiTick={uiTick} />}
      </div>
    );
  }

  // =========================================================================
  // 5. FUEL TAB — Wing Tanks & Valves in Plain English
  // =========================================================================
  if (tab === 'FUEL') {
    return (
      <div className="space-y-4 text-[12px]">
        <div className="space-y-3">
          <div className={sectionTitle}>Wing Fuel Tanks (Max 53 Gallons)</div>
          <p className={helperText}>
            Fuel is stored inside the left and right wings and flows down by gravity to the engine.
          </p>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-neutral-200 font-medium">Left Wing Tank</span>
              <span className="font-mono text-[11px] tabular-nums text-white">
                {fuel.leftTankGal.toFixed(1)} gal
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={26.5}
              step={0.5}
              value={fuel.leftTankGal}
              onChange={(e) => sim.setFuelTanks(Number(e.target.value), fuel.rightTankGal)}
              className="lab-slider w-full"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-neutral-200 font-medium">Right Wing Tank</span>
              <span className="font-mono text-[11px] tabular-nums text-white">
                {fuel.rightTankGal.toFixed(1)} gal
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={26.5}
              step={0.5}
              value={fuel.rightTankGal}
              onChange={(e) => sim.setFuelTanks(fuel.leftTankGal, Number(e.target.value))}
              className="lab-slider w-full"
            />
          </label>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => sim.setFuelTanks(26.5, 26.5)}
              className={btnClass(false)}
            >
              Fill Full
            </button>
            <button
              type="button"
              onClick={() => sim.setFuelTanks(17.5, 17.5)}
              className={btnClass(false)}
            >
              Tabs (35 gal)
            </button>
            <button
              type="button"
              onClick={() => sim.setFuelTanks(0, 0)}
              className={btnClass(false)}
            >
              Empty
            </button>
          </div>
        </div>

        <div className={`space-y-2.5 ${divider}`}>
          <div className={sectionTitle}>Which Wing Feeds the Engine?</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(['LEFT', 'BOTH', 'RIGHT'] as FuelSelectorPosition[]).map((sel) => (
              <button
                key={sel}
                type="button"
                onClick={() => sim.setFuelSelector(sel)}
                className={btnClass(fuel.selector === sel)}
              >
                {sel === 'LEFT' ? 'Left Only' : sel === 'BOTH' ? 'Both Wings' : 'Right Only'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => sim.setFuelShutoff(!fuel.shutoffValveOpen)}
              className={btnClass(fuel.shutoffValveOpen)}
            >
              Main Valve: {fuel.shutoffValveOpen ? 'Open' : 'Closed'}
            </button>
            <button
              type="button"
              onClick={() => sim.setAuxFuelPump(!fuel.auxPumpSwitch)}
              className={btnClass(fuel.auxPumpRunning)}
            >
              Boost Pump: {fuel.auxPumpRunning ? 'On' : fuel.auxPumpSwitch ? 'No Power' : 'Off'}
            </button>
          </div>
        </div>

        <div className="bg-[#090909] border border-white/12 rounded-[3px] p-3 text-[12px] space-y-2">
          <div className="flex justify-between">
            <span className="text-neutral-400">Total Usable Fuel</span>
            <span className="font-mono tabular-nums text-white">
              {fuel.totalUsableGal.toFixed(1)} gal
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-400">Fuel Weight</span>
            <span className="font-mono tabular-nums text-white">
              {fuel.totalWeightLbs.toFixed(0)} lbs
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-400">Fuel Burn / Pressure</span>
            <span className="font-mono tabular-nums text-white">
              {eng.fuelFlowGph.toFixed(1)} gal/hr · {fuel.fuelPressurePsi.toFixed(1)} PSI
            </span>
          </div>
          <div className="flex justify-between items-center pt-1 border-t border-white/10">
            <span className="text-neutral-400">Reaching Engine</span>
            <span
              className={
                fuel.fuelAvailable
                  ? 'text-white font-semibold'
                  : 'bg-white text-black px-2 py-0.5 rounded-[2px] font-semibold'
              }
            >
              {fuel.fuelAvailable ? 'Yes — Flowing' : 'Blocked'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 6. BALANCE TAB (WEIGHT & BALANCE)
  // =========================================================================
  if (tab === 'WEIGHT_BALANCE') {
    return <WeightBalancePanel state={state} sim={sim} />;
  }

  // =========================================================================
  // 7. WEATHER TAB — Simple Presets + Expandable Fine Tuning
  // =========================================================================
  if (tab === 'WEATHER') {
    return (
      <div className="space-y-4 text-[12px]">
        <div className="space-y-2">
          <div className={sectionTitle}>Choose Weather Conditions</div>
          <p className={helperText}>
            Wind and temperature change how air moves over the wings and how much power the engine
            makes.
          </p>
          <div className="grid grid-cols-1 gap-1.5">
            {WEATHER_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => sim.setWeatherPreset(p.id)}
                className={`flex flex-col items-start px-3 py-2 rounded-[2px] border cursor-pointer transition-colors text-left ${
                  wx.presetId === p.id
                    ? 'bg-white text-black border-white'
                    : 'bg-[#0e0e0e] text-neutral-200 border-white/15 hover:border-white/40'
                }`}
              >
                <div className="w-full flex items-center justify-between font-medium">
                  <span>{p.name}</span>
                  <span className="font-mono text-[11px] opacity-80">
                    {p.windSpeedKts} kt wind
                  </span>
                </div>
                <span
                  className={`text-[11px] mt-0.5 ${
                    wx.presetId === p.id ? 'text-black/75' : 'text-neutral-400'
                  }`}
                >
                  {p.description}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Essential Wind & Temperature Sliders */}
        <div className={`space-y-3 ${divider}`}>
          <label className="block space-y-1.5">
            <div className="flex justify-between">
              <span className="text-neutral-200 font-medium">Wind Speed</span>
              <span className="font-mono text-[11px] tabular-nums text-white">
                {wx.windSpeedKts} kt ({Math.round(wx.windSpeedKts * 1.15)} mph)
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={45}
              step={1}
              value={wx.windSpeedKts}
              onChange={(e) => sim.updateWeather({ windSpeedKts: Number(e.target.value) })}
              className="lab-slider w-full"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex justify-between">
              <span className="text-neutral-200 font-medium">Wind Direction</span>
              <span className="font-mono text-[11px] tabular-nums text-white">
                {wx.windDirectionDeg}° {wx.windDirectionDeg === 0 ? '(Straight Ahead)' : ''}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={359}
              step={5}
              value={wx.windDirectionDeg}
              onChange={(e) => sim.updateWeather({ windDirectionDeg: Number(e.target.value) })}
              className="lab-slider w-full"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex justify-between">
              <span className="text-neutral-200 font-medium">Outside Temperature</span>
              <span className="font-mono text-[11px] tabular-nums text-white">
                {wx.temperatureC}°C ({Math.round((wx.temperatureC * 9) / 5 + 32)}°F)
              </span>
            </div>
            <input
              type="range"
              min={-20}
              max={45}
              step={1}
              value={wx.temperatureC}
              onChange={(e) => sim.updateWeather({ temperatureC: Number(e.target.value) })}
              className="lab-slider w-full"
            />
          </label>
        </div>

        {/* Collapsible Extra Atmosphere Controls */}
        <div className={divider}>
          <button
            type="button"
            onClick={() => setShowAdvancedWeather((v) => !v)}
            className="w-full flex items-center justify-between py-1 text-neutral-200 hover:text-white cursor-pointer"
          >
            <span className={sectionTitle}>More Weather Options</span>
            {showAdvancedWeather ? (
              <ChevronUp className="w-4 h-4 text-neutral-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-neutral-400" />
            )}
          </button>

          {showAdvancedWeather && (
            <div className="mt-3 space-y-3">
              <label className="block space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-neutral-300">Wind Gusts</span>
                  <span className="font-mono text-[11px] text-white">+{wx.gustSpeedKts} kt</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  step={1}
                  value={wx.gustSpeedKts}
                  onChange={(e) => sim.updateWeather({ gustSpeedKts: Number(e.target.value) })}
                  className="lab-slider w-full"
                />
              </label>
              <label className="block space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-neutral-300">Air Bumpiness (Turbulence)</span>
                  <span className="font-mono text-[11px] text-white">
                    {Math.round(wx.turbulence * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={wx.turbulence}
                  onChange={(e) => sim.updateWeather({ turbulence: Number(e.target.value) })}
                  className="lab-slider w-full"
                />
              </label>
              <label className="block space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-neutral-300">Air Pressure</span>
                  <span className="font-mono text-[11px] text-white">
                    {wx.pressureInHg.toFixed(2)} inHg
                  </span>
                </div>
                <input
                  type="range"
                  min={28.8}
                  max={30.8}
                  step={0.02}
                  value={wx.pressureInHg}
                  onChange={(e) => sim.updateWeather({ pressureInHg: Number(e.target.value) })}
                  className="lab-slider w-full"
                />
              </label>
              <label className="block space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-neutral-300">Humidity</span>
                  <span className="font-mono text-[11px] text-white">{wx.humidityPct}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  step={5}
                  value={wx.humidityPct}
                  onChange={(e) => sim.updateWeather({ humidityPct: Number(e.target.value) })}
                  className="lab-slider w-full"
                />
              </label>
              <label className="block space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-neutral-300">Wind Shear</span>
                  <span className="font-mono text-[11px] text-white">
                    {Math.round(wx.windShear * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={wx.windShear}
                  onChange={(e) => sim.updateWeather({ windShear: Number(e.target.value) })}
                  className="lab-slider w-full"
                />
              </label>
            </div>
          )}
        </div>

        <div className="bg-[#090909] border border-white/12 rounded-[3px] p-3 text-[12px] space-y-1.5">
          <div className="flex justify-between">
            <span className="text-neutral-400">Live Wind Speed</span>
            <span className="font-mono tabular-nums text-white">
              {wx.effectiveWindKts.toFixed(1)} kt
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-400">Air Thickness (Density)</span>
            <span className="font-mono tabular-nums text-white">
              {wx.airDensityKgM3.toFixed(3)} kg/m³
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-400">Feels-Like Altitude</span>
            <span className="font-mono tabular-nums text-white">{wx.densityAltitudeFt} ft</span>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 8. AIRFLOW TAB — Interactive Wind Tunnel
  // =========================================================================
  if (tab === 'AIRFLOW') {
    const layers: { key: keyof typeof af.layers; label: string }[] = [
      { key: 'particles', label: 'Air Particles' },
      { key: 'streamlines', label: 'Flow Ribbons' },
      { key: 'velocityVectors', label: 'Wind Arrows' },
      { key: 'propSlipstream', label: 'Propeller Swirl' },
      { key: 'wingtipVortices', label: 'Wingtip Swirls' },
      { key: 'turbulence', label: 'Bumpy Wake' },
      { key: 'pressureOverlay', label: 'Wing Pressure Map' },
    ];

    return (
      <div className="space-y-4 text-[12px]">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className={sectionTitle}>Wind Tunnel</span>
            <button
              type="button"
              onClick={() => sim.updateAirflow({ windTunnelEnabled: !af.windTunnelEnabled })}
              className={btnClass(af.windTunnelEnabled)}
            >
              {af.windTunnelEnabled ? 'Wind Tunnel On' : 'Wind Tunnel Off'}
            </button>
          </div>
          <p className={helperText}>
            Watch how air flows over the curved wings to create lift. Try starting the engine or
            lowering wing flaps while this is on.
          </p>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => {
                sim.updateAirflow({ windTunnelEnabled: true });
                sim.updateWeather({ windSpeedKts: 12, windDirectionDeg: 0 });
              }}
              className={btnClass(false)}
            >
              Light Wind
            </button>
            <button
              type="button"
              onClick={() => {
                sim.updateAirflow({ windTunnelEnabled: true });
                sim.updateWeather({ windSpeedKts: 35, windDirectionDeg: 0 });
              }}
              className={btnClass(false)}
            >
              Fast Takeoff
            </button>
            <button
              type="button"
              onClick={() => {
                sim.updateAirflow({ windTunnelEnabled: true });
                sim.updateWeather({ windSpeedKts: 26, windDirectionDeg: 65 });
              }}
              className={btnClass(false)}
            >
              Side Wind
            </button>
          </div>
        </div>

        <div className={`space-y-2 ${divider}`}>
          <div className={sectionTitle}>What to Show</div>
          <div className="grid grid-cols-2 gap-1.5">
            {layers.map((l) => {
              const active = af.layers[l.key];
              return (
                <button
                  key={l.key}
                  type="button"
                  onClick={() => sim.updateAirflow({}, { [l.key]: !active })}
                  className={`flex items-center justify-between px-3 py-2 rounded-[2px] border text-[12px] cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#121212] border-white/35 text-white'
                      : 'bg-black border-white/10 text-neutral-500'
                  }`}
                >
                  <span className="truncate">{l.label}</span>
                  <span className="font-mono text-[10px] ml-1">{active ? 'On' : 'Off'}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={`space-y-3 ${divider}`}>
          <label className="block space-y-1.5">
            <div className="flex justify-between">
              <span className="text-neutral-200 font-medium">Wind Speed</span>
              <span className="font-mono text-[11px] tabular-nums text-white">
                {wx.windSpeedKts} kt
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={45}
              step={1}
              value={wx.windSpeedKts}
              onChange={(e) => sim.updateWeather({ windSpeedKts: Number(e.target.value) })}
              className="lab-slider w-full"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex justify-between">
              <span className="text-neutral-200 font-medium">Wind Angle</span>
              <span className="font-mono text-[11px] tabular-nums text-white">
                {wx.windDirectionDeg}°
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={359}
              step={5}
              value={wx.windDirectionDeg}
              onChange={(e) => sim.updateWeather({ windDirectionDeg: Number(e.target.value) })}
              className="lab-slider w-full"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex justify-between">
              <span className="text-neutral-200 font-medium">Amount of Air Particles</span>
              <span className="font-mono text-[11px] tabular-nums text-white">
                {Math.round(af.particleDensity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.25}
              max={1}
              step={0.05}
              value={af.particleDensity}
              onChange={(e) => sim.updateAirflow({ particleDensity: Number(e.target.value) })}
              className="lab-slider w-full"
            />
          </label>

          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              type="button"
              onClick={() =>
                sim.updateAirflow({
                  isolatePropFlow: !af.isolatePropFlow,
                  isolateWingtipVortices: false,
                })
              }
              className={btnClass(af.isolatePropFlow)}
            >
              Only Propeller Flow
            </button>
            <button
              type="button"
              onClick={() =>
                sim.updateAirflow({
                  isolateWingtipVortices: !af.isolateWingtipVortices,
                  isolatePropFlow: false,
                })
              }
              className={btnClass(af.isolateWingtipVortices)}
            >
              Only Wingtip Swirls
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 9. SETTINGS TAB
  // =========================================================================
  return (
    <div className="space-y-4 text-[12px]">
      <div className="space-y-3">
        <div className={sectionTitle}>Graphics & Sound</div>
        <div className="grid grid-cols-3 gap-1.5">
          {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sim.updateSettings({ graphicsQuality: q })}
              className={btnClass(state.settings.graphicsQuality === q)}
            >
              {q === 'low' ? 'Low' : q === 'medium' ? 'Medium' : 'High'}
            </button>
          ))}
        </div>

        <label className="block space-y-1.5">
          <div className="flex justify-between">
            <span className="text-neutral-200 font-medium">Screen Sharpness</span>
            <span className="font-mono text-[11px] tabular-nums text-white">
              {Math.round(state.settings.resolutionScale * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.6}
            max={1.0}
            step={0.05}
            value={state.settings.resolutionScale}
            onChange={(e) => sim.updateSettings({ resolutionScale: Number(e.target.value) })}
            className="lab-slider w-full"
          />
        </label>

        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => sim.updateSettings({ audioEnabled: !state.settings.audioEnabled })}
            className={`inline-flex items-center gap-1.5 ${btnClass(state.settings.audioEnabled)}`}
          >
            {state.settings.audioEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            {state.settings.audioEnabled ? 'Sound On' : 'Muted'}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            aria-label="Audio Volume"
            value={state.settings.audioVolume}
            onChange={(e) => sim.updateSettings({ audioVolume: Number(e.target.value) })}
            className="lab-slider flex-1"
          />
        </div>
      </div>

      <div className={`space-y-2.5 ${divider}`}>
        <div className={sectionTitle}>Custom 3D Plane Model</div>
        <p className={helperText}>
          Optionally upload your own .GLB or .GLTF aircraft model to view inside the hangar.
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".glb,.gltf"
          onChange={handleGlbChange}
          className="hidden"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] bg-white text-black hover:bg-neutral-200 text-[12px] font-semibold cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> Upload .GLB File
          </button>
          {state.settings.externalModelName && (
            <>
              <button
                type="button"
                onClick={() => {
                  const showBuiltIn = !insp.visibility.fuselage;
                  sim.updateInspection(
                    {},
                    {
                      fuselage: showBuiltIn,
                      wings: showBuiltIn,
                      cowling: showBuiltIn,
                      landingGear: showBuiltIn,
                    }
                  );
                }}
                className={btnClass(insp.visibility.fuselage)}
              >
                {insp.visibility.fuselage ? 'Hide Built-In Shell' : 'Show Built-In Shell'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearGlb();
                  setGlbStatus(null);
                }}
                className={btnClass(false)}
              >
                Remove
              </button>
            </>
          )}
        </div>
        {glbStatus && <div className="text-[11px] text-neutral-400">{glbStatus}</div>}
      </div>

      <div className={`space-y-1.5 ${divider}`}>
        <div className={sectionTitle}>Keyboard Shortcuts</div>
        <div className="grid grid-cols-2 gap-1.5 text-[11px] text-neutral-400">
          <div>
            <span className="font-mono text-white">1</span> Explore View
          </div>
          <div>
            <span className="font-mono text-white">2</span> Pilot Seat
          </div>
          <div>
            <span className="font-mono text-white">3</span> X-Ray View
          </div>
          <div>
            <span className="font-mono text-white">4</span> Wind Tunnel
          </div>
          <div>
            <span className="font-mono text-white">X</span> Toggle X-Ray
          </div>
          <div>
            <span className="font-mono text-white">H</span> Hide / Show UI
          </div>
        </div>
      </div>
    </div>
  );
};
