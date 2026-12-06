import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Compass,
  Cpu,
  Eye,
  Fuel,
  Gauge,
  Scale,
  SlidersHorizontal,
  Wind,
  X,
} from 'lucide-react';
import { AircraftState, MainNavTab } from './core/AircraftState';
import { COMPONENT_CATALOG } from './core/c172sSpecs';
import { SimulationEngine } from './core/SimulationEngine';
import { ControlDrawer } from './components/ControlDrawer';
import { WebGLFallback } from './components/WebGLFallback';
import {
  checkWebGL2Support,
  HoverInfo,
  LabSceneController,
} from './three/LabSceneController';

const NAV_TABS: {
  id: MainNavTab;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'EXTERIOR',
    label: 'Explore',
    subtitle: 'Quick demos, camera views, and moving parts',
    icon: Compass,
  },
  {
    id: 'COCKPIT',
    label: 'Cockpit',
    subtitle: 'Pilot switches and live flight screens',
    icon: Gauge,
  },
  {
    id: 'X-RAY',
    label: 'X-Ray',
    subtitle: 'See through the skin or pull parts apart',
    icon: Eye,
  },
  {
    id: 'SYSTEMS',
    label: 'Engine',
    subtitle: 'Engine controls, battery power, and fuses',
    icon: Cpu,
  },
  {
    id: 'FUEL',
    label: 'Fuel',
    subtitle: 'Wing fuel tanks, valves, and flow',
    icon: Fuel,
  },
  {
    id: 'WEIGHT_BALANCE',
    label: 'Balance',
    subtitle: 'Test passenger weight and plane balance',
    icon: Scale,
  },
  {
    id: 'WEATHER',
    label: 'Weather',
    subtitle: 'Change wind, gusts, and air temperature',
    icon: CloudSun,
  },
  {
    id: 'AIRFLOW',
    label: 'Airflow',
    subtitle: 'Wind tunnel streamlines and wing lift',
    icon: Wind,
  },
  {
    id: 'SETTINGS',
    label: 'Settings',
    subtitle: 'Sound, graphics quality, and 3D models',
    icon: SlidersHorizontal,
  },
];

export default function App() {
  const simRef = useRef<SimulationEngine | null>(null);
  if (!simRef.current) {
    simRef.current = new SimulationEngine();
  }
  const sim = simRef.current;

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<LabSceneController | null>(null);

  const [uiTick, setUiTick] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [hudHidden, setHudHidden] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [mountAttempt, setMountAttempt] = useState(0);

  useEffect(() => {
    return sim.subscribe(() => {
      setUiTick((v) => v + 1);
    });
  }, [sim]);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const probe = checkWebGL2Support();
    if (!probe.supported) {
      setWebglError(probe.rendererInfo);
      return;
    }

    setWebglError(null);
    const controller = new LabSceneController(container, sim, probe.isSoftwareGl, {
      onHoverChange: (info) => setHoverInfo(info),
      onContextLost: () => setWebglError('WebGL 2 rendering context lost.'),
    });
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, [sim, mountAttempt]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const key = e.key.toLowerCase();
      if (key === 'h') {
        setHudHidden((v) => !v);
      } else if (key === '1') {
        sim.setActiveTab('EXTERIOR');
      } else if (key === '2') {
        sim.setActiveTab('COCKPIT');
      } else if (key === '3') {
        sim.setActiveTab('X-RAY');
      } else if (key === '4') {
        sim.setActiveTab('AIRFLOW');
      } else if (key === 'x') {
        sim.updateInspection({ xrayEnabled: !sim.state.inspection.xrayEnabled });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sim]);

  const state: AircraftState = sim.state;
  void uiTick;

  const activeTabInfo = NAV_TABS.find((t) => t.id === state.activeTab) ?? NAV_TABS[0];
  const selectedPart = state.inspection.selectedComponentId
    ? COMPONENT_CATALOG[state.inspection.selectedComponentId]
    : null;
  const engineRunning = state.engine.rpm > 120;
  const balanceSafe = state.weightBalance.result.inNormalEnvelope;

  if (webglError) {
    return (
      <WebGLFallback
        reason={webglError}
        onRetry={() => {
          setWebglError(null);
          setMountAttempt((a) => a + 1);
        }}
      />
    );
  }

  return (
    <div
      className="relative w-screen h-screen overflow-hidden bg-black text-white select-none"
      data-mode={state.activeTab}
      data-engine-state={state.engine.operatingState}
    >
      {/* Full-Bleed 3D WebGL 2 Viewport */}
      <div
        ref={canvasMountRef}
        data-testid="aircraft-viewport"
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Minimalist Top-Left Status Bar (Plain English) */}
      {!hudHidden && (
        <header className="pointer-events-none fixed top-4 left-4 z-10 flex items-center">
          <div className="pointer-events-auto flex items-center gap-4 bg-black/90 border border-white/15 rounded-[3px] px-4 py-2.5">
            <h1 className="text-[14px] font-semibold tracking-tight text-white leading-none whitespace-nowrap">
              Cessna 172S Lab
            </h1>
            <span className="h-3.5 w-px bg-white/15" aria-hidden="true" />
            <div className="flex items-center gap-3.5 text-[12px] text-neutral-400 whitespace-nowrap">
              <span>
                Engine{' '}
                <strong className="font-mono tabular-nums font-medium text-white">
                  {engineRunning ? `${Math.round(state.engine.rpm)} RPM` : 'Off'}
                </strong>
              </span>
              <span aria-hidden="true" className="text-neutral-600">
                ·
              </span>
              <span>
                Fuel{' '}
                <strong className="font-mono tabular-nums font-medium text-white">
                  {state.fuel.totalUsableGal.toFixed(1)} gal
                </strong>
              </span>
              <span aria-hidden="true" className="text-neutral-600">
                ·
              </span>
              <span>
                Balance{' '}
                <strong
                  className={
                    balanceSafe
                      ? 'font-medium text-white'
                      : 'bg-white text-black px-1.5 py-0.5 rounded-[2px] font-semibold'
                  }
                >
                  {balanceSafe ? 'Safe' : 'Out of Range'}
                </strong>
              </span>
            </div>
          </div>
        </header>
      )}

      {/* Bottom-Left Selected Part Card + Discreet Mouse Hint */}
      {!hudHidden && (
        <div className="pointer-events-none fixed bottom-4 left-4 z-10 flex flex-col items-start gap-2 max-w-[340px]">
          {selectedPart && (
            <div className="pointer-events-auto w-full bg-black/92 border border-white/20 rounded-[3px] p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] text-neutral-400">Selected Part</div>
                  <div className="text-[13px] font-semibold text-white leading-snug">
                    {selectedPart.name}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => sim.updateInspection({ selectedComponentId: null })}
                  aria-label="Dismiss part details"
                  className="p-1 text-neutral-400 hover:text-white hover:bg-white/10 rounded-[2px] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[12px] leading-relaxed text-neutral-300">{selectedPart.summary}</p>
              <div className="text-[11px] text-neutral-400 font-mono space-y-0.5 pt-1 border-t border-white/10">
                {selectedPart.specs.slice(0, 2).map((sp) => (
                  <div key={sp}>{sp}</div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-black/80 border border-white/12 rounded-[3px] px-3 py-1.5 text-[11px] text-neutral-300">
            Drag to rotate · Scroll to zoom · Click any part to inspect
          </div>
        </div>
      )}

      {/* Cinema Mode Restore Button */}
      {hudHidden && (
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          className="fixed top-4 right-4 z-20 px-3.5 py-2 text-[12px] font-medium text-white bg-black/90 hover:bg-white hover:text-black border border-white/20 rounded-[3px] transition-colors cursor-pointer"
        >
          Show Controls (H)
        </button>
      )}

      {/* 3D Hover Tooltip */}
      {hoverInfo && !hudHidden && (
        <div
          className="pointer-events-none fixed z-30 bg-black/95 border border-white/25 rounded-[3px] px-3 py-2 text-[12px]"
          style={{
            left: Math.min(window.innerWidth - 280, hoverInfo.x + 14),
            top: Math.max(12, hoverInfo.y - 52),
          }}
        >
          <div className="font-medium text-white">{hoverInfo.label}</div>
          <div className="text-neutral-400 text-[11px]">{hoverInfo.hint}</div>
        </div>
      )}

      {/* Right-Sided Minimalist Monochrome Pop-Up Bar */}
      {!hudHidden && (
        <aside
          aria-label="Aircraft Laboratory Controls"
          className="fixed right-4 top-1/2 -translate-y-1/2 z-20 flex items-center gap-2 max-h-[88vh]"
        >
          {/* Pop-Up Control Panel (slides open to the left of the right rail) */}
          {drawerOpen && (
            <section
              aria-label={`${activeTabInfo.label} Panel`}
              className="w-[min(410px,calc(100vw-142px))] max-h-[86vh] flex flex-col bg-black/94 border border-white/15 rounded-[3px] overflow-hidden"
            >
              <div className="flex items-start justify-between gap-2 px-4 py-3 border-b border-white/12 bg-[#070707]">
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-white leading-tight">
                    {activeTabInfo.label}
                  </div>
                  <div className="text-[11px] text-neutral-400 mt-0.5 leading-snug">
                    {activeTabInfo.subtitle}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close panel"
                  className="p-1.5 text-neutral-400 hover:text-white hover:bg-white/10 rounded-[2px] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 overflow-y-auto lab-scroll">
                <ControlDrawer
                  state={state}
                  sim={sim}
                  uiTick={uiTick}
                  onUploadGlb={async (file) => {
                    await controllerRef.current?.loadExternalGlbFile(file);
                  }}
                  onClearGlb={() => controllerRef.current?.clearExternalGlb()}
                />
              </div>
            </section>
          )}

          {/* Pinned Right-Edge Vertical Navigation Rail */}
          <nav
            aria-label="Main Laboratory Modes"
            className="w-[104px] flex flex-col bg-black/94 border border-white/15 rounded-[3px] overflow-hidden shrink-0"
          >
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-expanded={drawerOpen}
              title={drawerOpen ? 'Hide Panel' : 'Open Panel'}
              className="flex items-center justify-center gap-1.5 py-2.5 border-b border-white/12 bg-[#080808] text-[11px] font-medium text-neutral-300 hover:text-white hover:bg-white/8 transition-colors cursor-pointer whitespace-nowrap"
            >
              {drawerOpen ? (
                <>
                  <ChevronRight className="w-3.5 h-3.5" /> Close
                </>
              ) : (
                <>
                  <ChevronLeft className="w-3.5 h-3.5" /> Menu
                </>
              )}
            </button>

            <div className="flex flex-col p-1.5 gap-1">
              {NAV_TABS.map((item) => {
                const active = state.activeTab === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (active && drawerOpen) {
                        setDrawerOpen(false);
                      } else {
                        sim.setActiveTab(item.id);
                        setDrawerOpen(true);
                      }
                    }}
                    className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-[2px] text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-black font-semibold'
                        : 'text-neutral-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setHudHidden(true)}
              title="Hide all controls (Press H to restore)"
              className="py-2.5 border-t border-white/12 bg-[#070707] text-[11px] font-medium text-neutral-400 hover:text-white hover:bg-white/8 transition-colors cursor-pointer whitespace-nowrap"
            >
              Hide UI (H)
            </button>
          </nav>
        </aside>
      )}
    </div>
  );
}
