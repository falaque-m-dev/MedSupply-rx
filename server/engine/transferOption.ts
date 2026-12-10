import type {
  Facility,
  ForecastResult,
  InventoryBatch,
  MedicineCatalogItem,
  OptimizationOption,
  TransferLeg,
} from '../../shared/types.ts';
import { NEAR_EXPIRY_BATCH_DAYS, weightedScore } from './constants.ts';
import { MinHeap, SupplyGraph } from './dataStructures.ts';

interface DonorCandidate {
  facilityId: string;
  facilityName: string;
  surplusUnits: number;
  dailyDemand: number;
  safetyFloorUnits: number;
  currentStock: number;
}

interface DonorBatchNode {
  donor: DonorCandidate;
  batch: InventoryBatch;
  pathResult: ReturnType<SupplyGraph['findOptimalRoute']>;
}

export interface TransferContext {
  facilities: Facility[];
  batches: InventoryBatch[];
  forecastMap: Map<string, ForecastResult>;
  graph: SupplyGraph;
  disableColdChainRoutes: boolean;
  targetFac: Facility;
  med: MedicineCatalogItem;
  targetForecast: ForecastResult;
  neededUnits: number;
  allocatedFromBatch: Map<string, number>;
  allocatedFromFacilitySku: Map<string, number>;
}

export interface TransferResult {
  option: OptimizationOption;
  legs: TransferLeg[];
  totalWasteSaved: number;
  coldChainBlockedAny: boolean;
  shelfLifeBlockedAny: boolean;
  wasteShiftBlockedAny: boolean;
}

export function buildTransferOption(ctx: TransferContext): TransferResult {
  const {
    facilities,
    batches,
    forecastMap,
    graph,
    disableColdChainRoutes,
    targetFac,
    med,
    targetForecast,
    neededUnits,
    allocatedFromBatch,
    allocatedFromFacilitySku,
  } = ctx;

  const donorCandidates: DonorCandidate[] = [];
  for (const fac of facilities) {
    if (fac.id === targetFac.id) continue;
    const donorForecast = forecastMap.get(`${fac.id}::${med.sku}`);
    if (!donorForecast) continue;

    const safetyFloorUnits = Math.ceil(fac.safetyFloorDays * donorForecast.effectiveDailyDemand);
    const alreadyAllocated = allocatedFromFacilitySku.get(`${fac.id}::${med.sku}`) ?? 0;
    const availableSurplus = Math.floor(
      donorForecast.currentStock - safetyFloorUnits - alreadyAllocated
    );

    if (availableSurplus > 0) {
      donorCandidates.push({
        facilityId: fac.id,
        facilityName: fac.name,
        surplusUnits: availableSurplus,
        dailyDemand: donorForecast.effectiveDailyDemand,
        safetyFloorUnits,
        currentStock: donorForecast.currentStock,
      });
    }
  }

  const legs: TransferLeg[] = [];
  const transferRejections: string[] = [];
  let remainingNeed = neededUnits;
  let totalTransferFreight = 0;
  let totalWasteSaved = 0;
  let maxTransitHours = 0;

  const fefoHeap = new MinHeap<DonorBatchNode>((a, b) => {
    if (a.batch.daysToExpiry !== b.batch.daysToExpiry) {
      return a.batch.daysToExpiry - b.batch.daysToExpiry;
    }

    if (a.batch.imputedExpiry !== b.batch.imputedExpiry) {
      return a.batch.imputedExpiry ? 1 : -1;
    }
    return a.pathResult.totalTransitHours - b.pathResult.totalTransitHours;
  });

  let coldChainBlockedAny = false;
  let shelfLifeBlockedAny = false;
  let wasteShiftBlockedAny = false;

  for (const donor of donorCandidates) {
    const pathRes = graph.findOptimalRoute(
      donor.facilityId,
      targetFac.id,
      med.coldChainRequired,
      disableColdChainRoutes
    );

    if (!pathRes.reachable) {
      coldChainBlockedAny = true;
      transferRejections.push(`${donor.facilityName}: ${pathRes.rejectionReason}`);
      continue;
    }

    const donorBatches = batches.filter(
      (b) =>
        b.facilityId === donor.facilityId &&
        b.sku === med.sku &&
        b.quantity > 0 &&
        b.daysToExpiry > 0 &&
        !b.quarantined
    );
    for (const batch of donorBatches) {
      fefoHeap.push({ donor, batch, pathResult: pathRes });
    }
  }

  while (fefoHeap.size > 0 && remainingNeed > 0) {
    const node = fefoHeap.pop()!;
    const { donor, batch, pathResult } = node;

    const batchUsed = allocatedFromBatch.get(batch.id) ?? 0;
    const batchRemaining = batch.quantity - batchUsed;
    const donorAllocated = allocatedFromFacilitySku.get(`${donor.facilityId}::${med.sku}`) ?? 0;
    const donorSurplusRemaining = Math.floor(
      donor.currentStock - donorAllocated - donor.safetyFloorUnits
    );

    if (batchRemaining <= 0 || donorSurplusRemaining <= 0) continue;

    const transitDays = pathResult.totalTransitHours / 24;
    const remainingShelfAfterTransit = batch.daysToExpiry - transitDays;

    if (remainingShelfAfterTransit < med.minDispensingWindowDays) {
      shelfLifeBlockedAny = true;
      transferRejections.push(
        `Batch ${batch.batchNumber ?? batch.id} (${batch.daysToExpiry}d left) fails transit-adjusted shelf life (${remainingShelfAfterTransit.toFixed(1)}d < ${med.minDispensingWindowDays}d min)`
      );
      continue;
    }

    if (batch.imputedExpiry && med.coldChainRequired) {
      transferRejections.push(
        `Batch ${batch.batchNumber ?? batch.id} held for manual expiry verification (missing expiry record on cold-chain item)`
      );
      continue;
    }

    const isNearExpiry = batch.daysToExpiry <= NEAR_EXPIRY_BATCH_DAYS;
    const receiverDispenseCapacity = Math.floor(
      targetForecast.effectiveDailyDemand * Math.max(1, remainingShelfAfterTransit - 2)
    );

    let takeQty = Math.min(remainingNeed, batchRemaining, donorSurplusRemaining);
    if (isNearExpiry && takeQty > receiverDispenseCapacity) {
      if (receiverDispenseCapacity <= 0) {
        wasteShiftBlockedAny = true;
        transferRejections.push(
          `FEFO guard blocked moving ${batch.batchNumber ?? batch.id} (${batch.daysToExpiry}d expiry) to ${targetFac.name} (insufficient dispense velocity)`
        );
        continue;
      }
      takeQty = receiverDispenseCapacity;
    }

    if (takeQty <= 0) continue;

    allocatedFromBatch.set(batch.id, batchUsed + takeQty);
    allocatedFromFacilitySku.set(`${donor.facilityId}::${med.sku}`, donorAllocated + takeQty);

    const donorAfterUnits = donor.currentStock - donorAllocated - takeQty;
    const donorRemainingDaysAfter =
      donor.dailyDemand > 0 ? Number((donorAfterUnits / donor.dailyDemand).toFixed(1)) : 99;

    const freightCost = Number((takeQty * pathResult.totalCostPerUnit).toFixed(2));
    totalTransferFreight += freightCost;
    maxTransitHours = Math.max(maxTransitHours, pathResult.totalTransitHours);
    remainingNeed -= takeQty;

    const donorCanConsumeInTime = donor.dailyDemand * batch.daysToExpiry;
    if (isNearExpiry && donorCanConsumeInTime < batch.quantity) {
      totalWasteSaved += Number((takeQty * med.unitCost).toFixed(2));
    }

    legs.push({
      fromFacilityId: donor.facilityId,
      fromFacilityName: donor.facilityName,
      toFacilityId: targetFac.id,
      toFacilityName: targetFac.name,
      routePathNames: pathResult.pathFacilityNames,
      batchId: batch.id,
      batchNumber: batch.batchNumber ?? `UNVERIFIED-${batch.id}`,
      quantity: takeQty,
      daysToExpiry: batch.daysToExpiry,
      transitHours: pathResult.totalTransitHours,
      hopCount: pathResult.edges.length,
      coldChainCapable: pathResult.coldChainCompliant,
      donorRemainingDaysAfter,
      freightCost,
    });
  }

  const totalTransferred = legs.reduce((s, l) => s + l.quantity, 0);
  const partialCoverage = totalTransferred > 0 && totalTransferred < neededUnits;
  const transferFeasible = totalTransferred >= neededUnits;

  if (partialCoverage) {
    transferRejections.push(
      `Partial coverage only: ${totalTransferred}/${neededUnits} units secured; shortfall of ${neededUnits - totalTransferred} units cannot be auto-approved`
    );
  }

  if (!transferFeasible && legs.length === 0 && transferRejections.length === 0) {
    transferRejections.push('No donor facility has surplus above its 7-day critical safety floor');
  }

  const transferSpeedScore = Math.max(0, 100 - maxTransitHours * 2.2);
  const transferCostScore = Math.max(0, 100 - (totalTransferFreight / Math.max(1, totalTransferred)) * 0.8);
  const transferWasteScore = totalWasteSaved > 0 ? Math.min(100, 50 + totalWasteSaved * 0.005) : 35;
  const transferResilienceScore = transferFeasible ? 95 : 0;

  const transferScore = transferFeasible
    ? weightedScore(transferSpeedScore, transferCostScore, transferWasteScore, transferResilienceScore)
    : 0;

  const option: OptimizationOption = {
    kind: 'inter_facility_transfer',
    title:
      legs.length > 1
        ? `Split FEFO Network Transfer (${legs.length} donor legs)`
        : legs[0]?.hopCount && legs[0].hopCount > 1
          ? `Multi-Hop FEFO Transfer (${legs[0].routePathNames.join(' -> ')})`
          : 'Direct FEFO Inter-Facility Transfer',
    score: transferScore,
    estimatedCost: Number(totalTransferFreight.toFixed(2)),
    fulfillmentHours: maxTransitHours || 12,
    wasteSavedValue: Number(totalWasteSaved.toFixed(2)),
    feasible: transferFeasible,
    rejectionReasons: transferRejections,
    partialCoverage,
    unmetUnits: Math.max(0, neededUnits - totalTransferred),
    legs,
  };

  return {
    option,
    legs,
    totalWasteSaved,
    coldChainBlockedAny,
    shelfLifeBlockedAny,
    wasteShiftBlockedAny,
  };
}
