import { AircraftState, WeightBalanceResult } from '../core/AircraftState';
import { WEIGHT_BALANCE_SPECS } from '../core/c172sSpecs';

/**
 * Exact C172S Normal Category CG envelope check (POH Section 2 & 6):
 * - Max Takeoff/Landing Weight: 2,550 lbs
 * - Forward Limit: 35.0" at <= 1,950 lbs, linear to 41.0" at 2,550 lbs
 * - Aft Limit: 47.3" at all weights
 */
export function isInsideNormalEnvelope(weightLbs: number, cgArmIn: number): boolean {
  if (weightLbs > WEIGHT_BALANCE_SPECS.maxTakeoffWeightNormalLbs || weightLbs < 1200) {
    return false;
  }
  const fwdLimit =
    weightLbs <= 1950
      ? 35.0
      : 35.0 + ((weightLbs - 1950) / (2550 - 1950)) * (41.0 - 35.0);
  const aftLimit = 47.3;
  return cgArmIn >= fwdLimit - 0.001 && cgArmIn <= aftLimit + 0.001;
}

/**
 * Exact C172S Utility Category CG envelope check (POH Section 2 & 6):
 * - Max Takeoff/Landing Weight: 2,200 lbs
 * - Forward Limit: 35.0" at <= 1,950 lbs, linear to 37.5" at 2,200 lbs
 * - Aft Limit: 40.5" at all weights
 */
export function isInsideUtilityEnvelope(weightLbs: number, cgArmIn: number): boolean {
  if (weightLbs > WEIGHT_BALANCE_SPECS.maxTakeoffWeightUtilityLbs || weightLbs < 1200) {
    return false;
  }
  const fwdLimit =
    weightLbs <= 1950
      ? 35.0
      : 35.0 + ((weightLbs - 1950) / (2200 - 1950)) * (37.5 - 35.0);
  const aftLimit = 40.5;
  return cgArmIn >= fwdLimit - 0.001 && cgArmIn <= aftLimit + 0.001;
}

/**
 * Computes live Weight & Balance directly coupled to state.fuel.totalWeightLbs.
 * Formula: CG = Total Moment / Total Weight
 */
export function computeWeightBalance(state: AircraftState): WeightBalanceResult {
  const wb = state.weightBalance;
  const fuelWeightLbs = state.fuel.totalWeightLbs;

  const frontTotalLbs = Math.max(0, wb.pilotWeightLbs) + Math.max(0, wb.frontPassengerWeightLbs);
  const rearLbs = Math.max(0, wb.rearPassengersWeightLbs);
  const bag1Lbs = Math.max(0, wb.baggage1WeightLbs);
  const bag2Lbs = Math.max(0, wb.baggage2WeightLbs);

  const stations = [
    {
      name: 'Basic Empty Weight',
      weightLbs: wb.emptyWeightLbs,
      armIn: wb.emptyArmIn,
      momentLbIn: wb.emptyWeightLbs * wb.emptyArmIn,
    },
    {
      name: 'Pilot & Front Passenger',
      weightLbs: frontTotalLbs,
      armIn: wb.frontSeatsArmIn,
      momentLbIn: frontTotalLbs * wb.frontSeatsArmIn,
    },
    {
      name: 'Rear Passengers',
      weightLbs: rearLbs,
      armIn: WEIGHT_BALANCE_SPECS.stations.rearSeatsArmIn,
      momentLbIn: rearLbs * WEIGHT_BALANCE_SPECS.stations.rearSeatsArmIn,
    },
    {
      name: 'Usable Fuel (100LL)',
      weightLbs: fuelWeightLbs,
      armIn: WEIGHT_BALANCE_SPECS.stations.fuelArmIn,
      momentLbIn: fuelWeightLbs * WEIGHT_BALANCE_SPECS.stations.fuelArmIn,
    },
    {
      name: 'Baggage Area 1',
      weightLbs: bag1Lbs,
      armIn: WEIGHT_BALANCE_SPECS.stations.baggage1ArmIn,
      momentLbIn: bag1Lbs * WEIGHT_BALANCE_SPECS.stations.baggage1ArmIn,
    },
    {
      name: 'Baggage Area 2',
      weightLbs: bag2Lbs,
      armIn: WEIGHT_BALANCE_SPECS.stations.baggage2ArmIn,
      momentLbIn: bag2Lbs * WEIGHT_BALANCE_SPECS.stations.baggage2ArmIn,
    },
  ];

  const totalWeightLbs = stations.reduce((acc, s) => acc + s.weightLbs, 0);
  const totalMomentLbIn = stations.reduce((acc, s) => acc + s.momentLbIn, 0);
  const cgArmIn = totalWeightLbs > 0 ? totalMomentLbIn / totalWeightLbs : 0;

  const zeroFuelWeightLbs = totalWeightLbs - fuelWeightLbs;
  const zeroFuelMomentLbIn = totalMomentLbIn - fuelWeightLbs * WEIGHT_BALANCE_SPECS.stations.fuelArmIn;
  const zeroFuelCgArmIn = zeroFuelWeightLbs > 0 ? zeroFuelMomentLbIn / zeroFuelWeightLbs : 0;

  const baggageCombinedLbs = bag1Lbs + bag2Lbs;
  const inNormalEnvelope = isInsideNormalEnvelope(totalWeightLbs, cgArmIn);
  const inUtilityEnvelope = isInsideUtilityEnvelope(totalWeightLbs, cgArmIn);

  const warnings: string[] = [];
  if (totalWeightLbs > WEIGHT_BALANCE_SPECS.maxTakeoffWeightNormalLbs) {
    warnings.push(
      `Exceeds Normal Category Max Takeoff Weight (${WEIGHT_BALANCE_SPECS.maxTakeoffWeightNormalLbs} lbs) by ${(totalWeightLbs - WEIGHT_BALANCE_SPECS.maxTakeoffWeightNormalLbs).toFixed(1)} lbs.`
    );
  }
  if (!inNormalEnvelope) {
    const fwdAtW =
      totalWeightLbs <= 1950
        ? 35.0
        : 35.0 +
          ((Math.min(2550, totalWeightLbs) - 1950) / (2550 - 1950)) *
            (41.0 - 35.0);
    if (cgArmIn < fwdAtW) {
      warnings.push(
        `CG (${cgArmIn.toFixed(2)}") is forward of the Normal Category forward limit (${fwdAtW.toFixed(2)}").`
      );
    } else if (cgArmIn > 47.3) {
      warnings.push(
        `CG (${cgArmIn.toFixed(2)}") exceeds the Normal Category aft limit (47.30").`
      );
    }
  }
  if (bag1Lbs > WEIGHT_BALANCE_SPECS.maxBaggage1Lbs) {
    warnings.push(`Baggage Area 1 exceeds ${WEIGHT_BALANCE_SPECS.maxBaggage1Lbs} lbs limit.`);
  }
  if (bag2Lbs > WEIGHT_BALANCE_SPECS.maxBaggage2Lbs) {
    warnings.push(`Baggage Area 2 exceeds ${WEIGHT_BALANCE_SPECS.maxBaggage2Lbs} lbs limit.`);
  }
  if (baggageCombinedLbs > WEIGHT_BALANCE_SPECS.maxBaggageCombinedLbs) {
    warnings.push(
      `Combined Baggage Area 1 + 2 (${baggageCombinedLbs.toFixed(0)} lbs) exceeds ${WEIGHT_BALANCE_SPECS.maxBaggageCombinedLbs} lbs structural limit.`
    );
  }
  if (!isInsideNormalEnvelope(zeroFuelWeightLbs, zeroFuelCgArmIn)) {
    warnings.push(
      `Zero-Fuel CG (${zeroFuelCgArmIn.toFixed(2)}") falls outside Normal Category envelope as fuel burns.`
    );
  }

  return {
    totalWeightLbs: Number(totalWeightLbs.toFixed(1)),
    zeroFuelWeightLbs: Number(zeroFuelWeightLbs.toFixed(1)),
    totalMomentLbIn: Number(totalMomentLbIn.toFixed(1)),
    zeroFuelMomentLbIn: Number(zeroFuelMomentLbIn.toFixed(1)),
    cgArmIn: Number(cgArmIn.toFixed(2)),
    zeroFuelCgArmIn: Number(zeroFuelCgArmIn.toFixed(2)),
    inNormalEnvelope,
    inUtilityEnvelope,
    baggageCombinedLbs: Number(baggageCombinedLbs.toFixed(1)),
    warnings,
    stations,
  };
}

export function stepWeightBalanceSystem(state: AircraftState): void {
  state.weightBalance.result = computeWeightBalance(state);
}
