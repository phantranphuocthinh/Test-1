import React, { useEffect, useRef } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { AircraftState, EisPageMode } from '../core/AircraftState';
import { SimulationEngine } from '../core/SimulationEngine';
import { drawG1000Mfd, drawG1000Pfd } from '../three/G1000CanvasRenderer';

interface AvionicsPanelProps {
  state: AircraftState;
  sim: SimulationEngine;
  uiTick: number;
}

const microBtn =
  'px-2 py-1 bg-[#101010] hover:bg-white hover:text-black border border-white/15 rounded-[2px] text-neutral-200 transition-colors cursor-pointer';

export const AvionicsPanel: React.FC<AvionicsPanelProps> = ({ state, sim, uiTick }) => {
  const pfdRef = useRef<HTMLCanvasElement | null>(null);
  const mfdRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const pCtx = pfdRef.current?.getContext('2d');
    if (pCtx) drawG1000Pfd(pCtx, state);
    const mCtx = mfdRef.current?.getContext('2d');
    if (mCtx) drawG1000Mfd(mCtx, state);
  }, [state, uiTick]);

  const av = state.avionics;
  const pages: { id: EisPageMode; label: string }[] = [
    { id: 'ENGINE', label: 'Engine' },
    { id: 'LEAN', label: 'Fuel Mix' },
    { id: 'SYSTEM', label: 'Systems' },
  ];

  return (
    <div className="space-y-4 text-[12px]">
      {/* Primary Flight Display (Left Screen) */}
      <div className="bg-[#090909] border border-white/15 rounded-[3px] p-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-semibold text-white">
              Flight Screen · {av.pfdPowered ? 'On' : 'Off'}
            </div>
            <div className="text-[11px] text-neutral-400">
              Shows airspeed, artificial horizon, compass, and altitude
            </div>
          </div>
        </div>

        <canvas
          ref={pfdRef}
          width={1024}
          height={768}
          className="w-full h-auto max-h-[240px] object-contain rounded-[2px] border border-white/12 bg-black"
        />

        <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
          <div className="flex items-center justify-between bg-black/70 border border-white/10 rounded-[2px] px-2 py-1.5">
            <span className="text-neutral-400">Altimeter</span>
            <div className="flex items-center gap-1 font-mono">
              <button
                type="button"
                onClick={() => sim.adjustBaro(-0.02)}
                className={microBtn}
                title="Decrease altimeter pressure"
              >
                −
              </button>
              <span className="tabular-nums text-white px-0.5">{av.baroInHg.toFixed(2)}</span>
              <button
                type="button"
                onClick={() => sim.adjustBaro(0.02)}
                className={microBtn}
                title="Increase altimeter pressure"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between bg-black/70 border border-white/10 rounded-[2px] px-2 py-1.5">
            <span className="text-neutral-400">Compass</span>
            <div className="flex items-center gap-1 font-mono">
              <button
                type="button"
                onClick={() => sim.adjustHeadingBug(-10)}
                className={microBtn}
                title="Turn compass marker left"
              >
                −
              </button>
              <span className="tabular-nums text-white px-0.5">
                {Math.round(av.headingBugDeg)}°
              </span>
              <button
                type="button"
                onClick={() => sim.adjustHeadingBug(10)}
                className={microBtn}
                title="Turn compass marker right"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between bg-black/70 border border-white/10 rounded-[2px] px-2 py-1.5">
            <span className="text-neutral-400">Nav Radio</span>
            <div className="flex items-center gap-1 font-mono">
              <button
                type="button"
                onClick={() => sim.adjustNav1Standby(-0.05)}
                className={microBtn}
              >
                −
              </button>
              <span className="tabular-nums text-white">{av.nav1StandbyMhz.toFixed(2)}</span>
              <button
                type="button"
                onClick={() => sim.adjustNav1Standby(0.05)}
                className={microBtn}
              >
                +
              </button>
              <button
                type="button"
                onClick={() => sim.swapNav1()}
                className={`inline-flex items-center ${microBtn}`}
                title="Activate standby frequency"
              >
                <ArrowLeftRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between bg-black/70 border border-white/10 rounded-[2px] px-2 py-1.5">
            <span className="text-neutral-400">Voice Radio</span>
            <div className="flex items-center gap-1 font-mono">
              <button
                type="button"
                onClick={() => sim.adjustCom1Standby(-0.025)}
                className={microBtn}
              >
                −
              </button>
              <span className="tabular-nums text-white">{av.com1StandbyMhz.toFixed(2)}</span>
              <button
                type="button"
                onClick={() => sim.adjustCom1Standby(0.025)}
                className={microBtn}
              >
                +
              </button>
              <button
                type="button"
                onClick={() => sim.swapCom1()}
                className={`inline-flex items-center ${microBtn}`}
                title="Activate standby radio frequency"
              >
                <ArrowLeftRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Multi-Function Engine Screen (Right Screen) */}
      <div className="bg-[#090909] border border-white/15 rounded-[3px] p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="font-semibold text-white">
              Engine Screen · {av.mfdPowered ? 'On' : 'Off'}
            </div>
            <div className="text-[11px] text-neutral-400">
              Live engine gauges, temperatures, and fuel
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {pages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => sim.setEisPage(p.id)}
                className={`px-2 py-1 rounded-[2px] border text-[11px] font-medium cursor-pointer transition-colors ${
                  av.eisPage === p.id
                    ? 'bg-white text-black border-white font-semibold'
                    : 'bg-[#101010] text-neutral-300 border-white/15 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <canvas
          ref={mfdRef}
          width={1024}
          height={768}
          className="w-full h-auto max-h-[240px] object-contain rounded-[2px] border border-white/12 bg-black"
        />

        <div className="flex items-center justify-between text-[11px] text-neutral-400 pt-0.5">
          <span>
            Airspeed{' '}
            <strong className="font-mono tabular-nums text-white">
              {av.indicatedAirspeedKts.toFixed(0)} kt
            </strong>
          </span>
          <span>
            Altitude{' '}
            <strong className="font-mono tabular-nums text-white">
              {av.pressureAltitudeFt} ft
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
};
