import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { AircraftState } from '../core/AircraftState';
import { WEIGHT_BALANCE_SPECS } from '../core/c172sSpecs';
import { SimulationEngine } from '../core/SimulationEngine';

interface WeightBalancePanelProps {
  state: AircraftState;
  sim: SimulationEngine;
}

const inputClass =
  'bg-black border border-white/15 focus:border-white/50 outline-none rounded-[2px] px-2 py-1.5 font-mono text-[11px] tabular-nums text-white';

export const WeightBalancePanel: React.FC<WeightBalancePanelProps> = ({ state, sim }) => {
  const [showTechDetails, setShowTechDetails] = useState(false);

  const wb = state.weightBalance;
  const res = wb.result;

  const parseNum = (val: string, min: number, max: number, fallback: number): number => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  };

  const applyPreset = (preset: 'solo' | 'family' | 'unsafe') => {
    if (preset === 'solo') {
      sim.setFuelTanks(20, 20);
      sim.updateWeightBalance({
        pilotWeightLbs: 175,
        frontPassengerWeightLbs: 0,
        rearPassengersWeightLbs: 0,
        baggage1WeightLbs: 20,
        baggage2WeightLbs: 0,
      });
    } else if (preset === 'family') {
      sim.setFuelTanks(18, 18);
      sim.updateWeightBalance({
        pilotWeightLbs: 180,
        frontPassengerWeightLbs: 155,
        rearPassengersWeightLbs: 220,
        baggage1WeightLbs: 65,
        baggage2WeightLbs: 15,
      });
    } else {
      sim.setFuelTanks(26.5, 26.5);
      sim.updateWeightBalance({
        pilotWeightLbs: 170,
        frontPassengerWeightLbs: 160,
        rearPassengersWeightLbs: 420,
        baggage1WeightLbs: 120,
        baggage2WeightLbs: 50,
      });
    }
  };

  const svgW = 340;
  const svgH = 196;
  const padL = 44;
  const padR = 14;
  const padT = 16;
  const padB = 30;
  const minCg = 33;
  const maxCg = 49;
  const minW = 1400;
  const maxW = 2700;

  const toX = (cg: number) =>
    padL +
    ((Math.max(minCg, Math.min(maxCg, cg)) - minCg) / (maxCg - minCg)) * (svgW - padL - padR);
  const toY = (w: number) =>
    svgH -
    padB -
    ((Math.max(minW, Math.min(maxW, w)) - minW) / (maxW - minW)) * (svgH - padT - padB);

  const polyToPoints = (pts: readonly (readonly [number, number])[]) =>
    pts.map(([cg, wt]) => `${toX(cg).toFixed(1)},${toY(wt).toFixed(1)}`).join(' ');

  return (
    <div className="space-y-4 text-[12px]">
      {/* Quick Load Scenarios */}
      <div className="space-y-2">
        <div className="font-semibold text-white">Try a Load Example</div>
        <p className="text-[11px] text-neutral-400 leading-relaxed">
          Just like a seesaw, an airplane needs its weight balanced inside the safe white box below.
        </p>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => applyPreset('solo')}
            className="px-2.5 py-2 rounded-[2px] bg-[#0e0e0e] hover:bg-white hover:text-black border border-white/15 text-[11px] font-medium text-neutral-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            Solo Pilot
          </button>
          <button
            type="button"
            onClick={() => applyPreset('family')}
            className="px-2.5 py-2 rounded-[2px] bg-[#0e0e0e] hover:bg-white hover:text-black border border-white/15 text-[11px] font-medium text-neutral-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            4-Seat Trip
          </button>
          <button
            type="button"
            onClick={() => applyPreset('unsafe')}
            className="px-2.5 py-2 rounded-[2px] bg-[#0e0e0e] hover:bg-white hover:text-black border border-white/15 text-[11px] font-medium text-neutral-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            Overloaded
          </button>
        </div>
      </div>

      {/* Safe Balance Status Banner */}
      {res.warnings.length === 0 ? (
        <div className="bg-[#090909] border border-white/20 rounded-[3px] px-3 py-2.5">
          <div className="text-white font-semibold">Safe to Fly — Balance Looks Good</div>
          <div className="text-[11px] text-neutral-400 font-mono tabular-nums mt-0.5">
            Total Weight {res.totalWeightLbs.toFixed(0)} / 2,550 lbs · Balance Point{' '}
            {res.cgArmIn.toFixed(1)}"
          </div>
        </div>
      ) : (
        <div className="bg-white text-black rounded-[3px] px-3 py-2.5 space-y-1">
          <div className="font-semibold">Unsafe Load — Out of Balance</div>
          {res.warnings.map((w, i) => (
            <div key={i} className="text-[11px] leading-snug">
              {w}
            </div>
          ))}
        </div>
      )}

      {/* Visual Balance Chart */}
      <div className="flex flex-col items-center bg-[#090909] border border-white/12 rounded-[3px] p-2.5">
        <div className="w-full flex items-center justify-between px-1 mb-1 text-[11px] text-neutral-400">
          <span>Safe Balance Zone</span>
          <span className="font-mono text-[10px]">White Dot = Current Plane</span>
        </div>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto max-h-[196px]">
          {[1600, 1950, 2200, 2550].map((wt) => (
            <g key={wt}>
              <line
                x1={padL}
                x2={svgW - padR}
                y1={toY(wt)}
                y2={toY(wt)}
                stroke="#1c1c1c"
                strokeWidth="1"
              />
              <text
                x={padL - 5}
                y={toY(wt) + 3}
                textAnchor="end"
                fill="#8a8a8a"
                fontSize="9"
                fontFamily="IBM Plex Mono, monospace"
              >
                {wt}
              </text>
            </g>
          ))}
          {[35, 38, 41, 44, 47.3].map((cg) => (
            <g key={cg}>
              <line
                x1={toX(cg)}
                x2={toX(cg)}
                y1={padT}
                y2={svgH - padB}
                stroke="#1c1c1c"
                strokeWidth="1"
              />
              <text
                x={toX(cg)}
                y={svgH - 14}
                textAnchor="middle"
                fill="#8a8a8a"
                fontSize="9"
                fontFamily="IBM Plex Mono, monospace"
              >
                {cg}"
              </text>
            </g>
          ))}

          {/* Plain-English Axis Hints */}
          <text
            x={padL}
            y={svgH - 2}
            textAnchor="start"
            fill="#a3a3a3"
            fontSize="8.5"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            ← Nose Heavy
          </text>
          <text
            x={svgW - padR}
            y={svgH - 2}
            textAnchor="end"
            fill="#a3a3a3"
            fontSize="8.5"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            Tail Heavy →
          </text>

          {/* Safe Normal Zone */}
          <polygon
            points={polyToPoints(WEIGHT_BALANCE_SPECS.normalEnvelope)}
            fill="rgba(255, 255, 255, 0.08)"
            stroke="#ffffff"
            strokeWidth="1.4"
          />

          {/* Utility Zone */}
          <polygon
            points={polyToPoints(WEIGHT_BALANCE_SPECS.utilityEnvelope)}
            fill="rgba(255, 255, 255, 0.04)"
            stroke="#8a8a8a"
            strokeWidth="1"
            strokeDasharray="3 3"
          />

          {/* Fuel Burn Line */}
          <line
            x1={toX(res.zeroFuelCgArmIn)}
            y1={toY(res.zeroFuelWeightLbs)}
            x2={toX(res.cgArmIn)}
            y2={toY(res.totalWeightLbs)}
            stroke="#a3a3a3"
            strokeWidth="1"
            strokeDasharray="2 2"
          />

          {/* Empty-Fuel Marker */}
          <circle
            cx={toX(res.zeroFuelCgArmIn)}
            cy={toY(res.zeroFuelWeightLbs)}
            r="3.2"
            fill="#090909"
            stroke="#a3a3a3"
            strokeWidth="1.2"
          />

          {/* Current Loaded Plane Marker */}
          {res.inNormalEnvelope ? (
            <circle
              cx={toX(res.cgArmIn)}
              cy={toY(res.totalWeightLbs)}
              r="5"
              fill="#ffffff"
              stroke="#000000"
              strokeWidth="1.4"
            />
          ) : (
            <g>
              <circle
                cx={toX(res.cgArmIn)}
                cy={toY(res.totalWeightLbs)}
                r="7"
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.4"
              />
              <circle
                cx={toX(res.cgArmIn)}
                cy={toY(res.totalWeightLbs)}
                r="3"
                fill="#ffffff"
              />
            </g>
          )}
        </svg>
      </div>

      {/* Easy Sliders for Passengers & Luggage */}
      <div className="space-y-3 pt-1">
        <div className="font-semibold text-white">Adjust Passengers & Luggage</div>

        <label className="block space-y-1.5">
          <div className="flex justify-between">
            <span className="text-neutral-200 font-medium">Pilot (Front Left)</span>
            <span className="font-mono text-[11px] tabular-nums text-white">
              {wb.pilotWeightLbs} lbs
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={300}
            step={5}
            value={wb.pilotWeightLbs}
            onChange={(e) => sim.updateWeightBalance({ pilotWeightLbs: Number(e.target.value) })}
            className="lab-slider w-full"
          />
        </label>

        <label className="block space-y-1.5">
          <div className="flex justify-between">
            <span className="text-neutral-200 font-medium">Front Passenger</span>
            <span className="font-mono text-[11px] tabular-nums text-white">
              {wb.frontPassengerWeightLbs} lbs
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={300}
            step={5}
            value={wb.frontPassengerWeightLbs}
            onChange={(e) =>
              sim.updateWeightBalance({ frontPassengerWeightLbs: Number(e.target.value) })
            }
            className="lab-slider w-full"
          />
        </label>

        <label className="block space-y-1.5">
          <div className="flex justify-between">
            <span className="text-neutral-200 font-medium">Back Seat Passengers (2 Seats)</span>
            <span className="font-mono text-[11px] tabular-nums text-white">
              {wb.rearPassengersWeightLbs} lbs
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={450}
            step={5}
            value={wb.rearPassengersWeightLbs}
            onChange={(e) =>
              sim.updateWeightBalance({ rearPassengersWeightLbs: Number(e.target.value) })
            }
            className="lab-slider w-full"
          />
        </label>

        <label className="block space-y-1.5">
          <div className="flex justify-between">
            <span className="text-neutral-200 font-medium">Main Trunk Luggage (Max 120 lbs)</span>
            <span className="font-mono text-[11px] tabular-nums text-white">
              {wb.baggage1WeightLbs} lbs
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={160}
            step={5}
            value={wb.baggage1WeightLbs}
            onChange={(e) =>
              sim.updateWeightBalance({ baggage1WeightLbs: Number(e.target.value) })
            }
            className="lab-slider w-full"
          />
        </label>

        <label className="block space-y-1.5">
          <div className="flex justify-between">
            <span className="text-neutral-200 font-medium">Rear Tail Luggage (Max 50 lbs)</span>
            <span className="font-mono text-[11px] tabular-nums text-white">
              {wb.baggage2WeightLbs} lbs
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={90}
            step={5}
            value={wb.baggage2WeightLbs}
            onChange={(e) =>
              sim.updateWeightBalance({ baggage2WeightLbs: Number(e.target.value) })
            }
            className="lab-slider w-full"
          />
        </label>

        <div className="flex items-center justify-between bg-[#090909] border border-white/12 rounded-[3px] px-3 py-2 text-[11px]">
          <span className="text-neutral-400">Fuel in Wings (Change in Fuel tab)</span>
          <span className="font-mono tabular-nums text-white">
            {state.fuel.totalUsableGal.toFixed(1)} gal · {state.fuel.totalWeightLbs.toFixed(0)} lbs
          </span>
        </div>
      </div>

      {/* Collapsible Advanced Engineering Table */}
      <div className="pt-3 border-t border-white/10">
        <button
          type="button"
          onClick={() => setShowTechDetails((v) => !v)}
          className="w-full flex items-center justify-between py-1 text-neutral-200 hover:text-white cursor-pointer"
        >
          <span className="font-semibold">Technical Numbers & Station Table</span>
          {showTechDetails ? (
            <ChevronUp className="w-4 h-4 text-neutral-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-neutral-400" />
          )}
        </button>

        {showTechDetails && (
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-3 gap-2 text-[11px] text-neutral-400">
              <label className="flex flex-col gap-1">
                <span>Empty Wt</span>
                <input
                  type="number"
                  min={1400}
                  max={2000}
                  value={wb.emptyWeightLbs}
                  onChange={(e) =>
                    sim.updateWeightBalance({
                      emptyWeightLbs: parseNum(e.target.value, 1400, 2000, wb.emptyWeightLbs),
                    })
                  }
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span>Empty Arm</span>
                <input
                  type="number"
                  step={0.1}
                  min={36}
                  max={45}
                  value={wb.emptyArmIn}
                  onChange={(e) =>
                    sim.updateWeightBalance({
                      emptyArmIn: parseNum(e.target.value, 36, 45, wb.emptyArmIn),
                    })
                  }
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span>Front Arm</span>
                <input
                  type="number"
                  step={0.5}
                  min={34}
                  max={46}
                  value={wb.frontSeatsArmIn}
                  onChange={(e) =>
                    sim.updateWeightBalance({
                      frontSeatsArmIn: parseNum(e.target.value, 34, 46, wb.frontSeatsArmIn),
                    })
                  }
                  className={inputClass}
                />
              </label>
            </div>

            <div className="overflow-x-auto border border-white/12 rounded-[3px] bg-[#080808]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/12 text-[10px] font-mono text-neutral-400">
                    <th className="py-1.5 px-2 font-normal">Station</th>
                    <th className="py-1.5 px-2 font-normal text-right">Lbs</th>
                    <th className="py-1.5 px-2 font-normal text-right">Arm</th>
                    <th className="py-1.5 px-2 font-normal text-right">Moment</th>
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums text-[11px] divide-y divide-white/8">
                  {res.stations.map((s) => (
                    <tr key={s.name}>
                      <td className="py-1 px-2 text-neutral-300">{s.name}</td>
                      <td className="py-1 px-2 text-right text-white">{s.weightLbs.toFixed(0)}</td>
                      <td className="py-1 px-2 text-right text-neutral-400">
                        {s.armIn.toFixed(1)}"
                      </td>
                      <td className="py-1 px-2 text-right text-neutral-300">
                        {Math.round(s.momentLbIn).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-white/8 font-semibold">
                    <td className="py-1.5 px-2 text-white">Total</td>
                    <td className="py-1.5 px-2 text-right text-white">
                      {res.totalWeightLbs.toFixed(0)}
                    </td>
                    <td className="py-1.5 px-2 text-right text-white">
                      {res.cgArmIn.toFixed(2)}"
                    </td>
                    <td className="py-1.5 px-2 text-right text-white">
                      {Math.round(res.totalMomentLbIn).toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
