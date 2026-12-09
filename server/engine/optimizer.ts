import {
  AgentTraceStep,
  ClinicalContextSignal,
  ConstraintCheck,
  DecisionProposal,
  ExecutionPacket,
  Facility,
  ForecastResult,
  InventoryBatch,
  MedicineCatalogItem,
  OptimizationOption,
  RouteEdge,
  ShockScenario,
  TransferLeg,
  VendorQuote,
} from '../../shared/types.ts';
import { MinHeap, SupplyGraph } from './dataStructures.ts';

interface DonorCandidate {
  facilityId: string;
  facilityName: string;
  surplusUnits: number;
  dailyDemand: number;
  safetyFloorUnits: number;
  currentStock: number;
}

/**
 * Multi-Constraint Operations Research + Agentic Decision Optimizer
 * 1) Uses Urgency Min-Heap to process highest-risk deficits first
 * 2) Uses FEFO Min-Heap for batch selection & waste-shifting guard
 * 3) Uses SupplyGraph (Dijkstra) for cold-chain-safe & multi-hop routing
 * 4) Evaluates Transfer vs Therapeutic Substitution vs Emergency Procurement
 */
export function generateProposals(
  facilities: Facility[],
  routes: RouteEdge[],
  catalog: MedicineCatalogItem[],
  batches: InventoryBatch[],
  forecasts: ForecastResult[],
  clinicalSignals: ClinicalContextSignal[],
  scenarios: ShockScenario[],
  simDate: string
): DecisionProposal[] {
  const facilityMap = new Map(facilities.map((f) => [f.id, f]));
  const catalogMap = new Map(catalog.map((c) => [c.sku, c]));
  const forecastMap = new Map(forecasts.map((f) => [`${f.facilityId}::${f.sku}`, f]));

  const disableColdChainRoutes = scenarios.some(
    (s) => s.active && s.disableColdChainRoutes
  );
  const supplierDelayDays = scenarios.reduce(
    (sum, s) => (s.active && s.supplierDelayDays ? sum + s.supplierDelayDays : sum),
    0
  );
  const holidayBufferDays = clinicalSignals.reduce(
    (sum, s) => (s.active ? sum + s.leadTimeBufferDays : sum),
    0
  );

  const graph = new SupplyGraph(facilities, routes);

  // Urgency Min-Heap: lowest daysUntilStockout first; if nominal, surface high near-expiry rescue
  const urgencyHeap = new MinHeap<ForecastResult>((a, b) => {
    const aScore = a.daysUntilStockout <= 9.5 ? a.daysUntilStockout : 50 - a.nearExpiryUnits15to45d * 0.1;
    const bScore = b.daysUntilStockout <= 9.5 ? b.daysUntilStockout : 50 - b.nearExpiryUnits15to45d * 0.1;
    return aScore - bScore;
  });

  for (const f of forecasts) {
    if (f.daysUntilStockout <= 9.5 || f.nearExpiryUnits15to45d >= 30) {
      urgencyHeap.push(f);
    }
  }

  // Track donor surplus allocations across proposals so we never double-allocate the same donor buffer
  const allocatedFromBatch = new Map<string, number>();
  const allocatedFromFacilitySku = new Map<string, number>();

  const proposals: DecisionProposal[] = [];

  while (urgencyHeap.size > 0) {
    const targetForecast = urgencyHeap.pop()!;
    const targetFac = facilityMap.get(targetForecast.facilityId);
    const med = catalogMap.get(targetForecast.sku);
    if (!targetFac || !med) continue;

    const triggerType: DecisionProposal['triggerType'] =
      targetForecast.daysUntilStockout <= 9.5 ? 'stockout_risk' : 'fefo_expiry_rescue';

    // Target deficit to reach comfortable 12-day coverage (minimum 15 units if triggered)
    const desiredCoverageDays = 12;
    const deficitRaw = Math.ceil(
      desiredCoverageDays * targetForecast.effectiveDailyDemand - targetForecast.currentStock
    );
    const neededUnits = Math.max(15, deficitRaw);

    const complianceChecks: ConstraintCheck[] = [];
    const options: OptimizationOption[] = [];

    // =========================================================================
    // OPTION 1: Inter-Facility Transfer (FEFO Cascade + Split + Multi-Hop)
    // =========================================================================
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

    // Sort donor batches globally via FEFO Min-Heap (near-expiry verified batches first)
    interface DonorBatchNode {
      donor: DonorCandidate;
      batch: InventoryBatch;
      pathResult: ReturnType<SupplyGraph['findOptimalRoute']>;
    }

    const fefoHeap = new MinHeap<DonorBatchNode>((a, b) => {
      // FEFO first: earliest expiry wins regardless of whether it was imputed.
      if (a.batch.daysToExpiry !== b.batch.daysToExpiry) {
        return a.batch.daysToExpiry - b.batch.daysToExpiry;
      }
      // Then prefer verified expiry over imputed, then the fastest corridor.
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

      // Hard Constraint: Transit-Adjusted Shelf Life >= Minimum Dispensing Window
      if (remainingShelfAfterTransit < med.minDispensingWindowDays) {
        shelfLifeBlockedAny = true;
        transferRejections.push(
          `Batch ${batch.batchNumber ?? batch.id} (${batch.daysToExpiry}d left) fails transit-adjusted shelf life (${remainingShelfAfterTransit.toFixed(1)}d < ${med.minDispensingWindowDays}d min)`
        );
        continue;
      }

      // Hard Constraint: Data Confidence Guard on missing expiry dates for near-expiry transfers
      if (batch.imputedExpiry && med.coldChainRequired) {
        transferRejections.push(
          `Batch ${batch.batchNumber ?? batch.id} held for manual expiry verification (missing expiry record on cold-chain item)`
        );
        continue;
      }

      // Hard Constraint: FEFO Waste-Shifting Guard
      // If batch expires within 45 days, only send what receiver can mathematically dispense before expiry
      const isNearExpiry = batch.daysToExpiry <= 45;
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

      // Calculate expiry waste saved if batch was at risk of expiring at donor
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
      ? Math.round(
          transferSpeedScore * 0.35 +
            transferCostScore * 0.25 +
            transferWasteScore * 0.25 +
            transferResilienceScore * 0.15
        )
      : 0;

    options.push({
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
    });

    // =========================================================================
    // OPTION 2: Therapeutic Substitution Intelligence
    // =========================================================================
    let bestSubOption: OptimizationOption | null = null;
    for (const eq of med.therapeuticEquivalents) {
      if (!Number.isFinite(eq.conversionRatio) || eq.conversionRatio <= 0) continue;
      const subMed = catalogMap.get(eq.targetSku);
      const subForecast = forecastMap.get(`${targetFac.id}::${eq.targetSku}`);
      if (!subMed || !subForecast) continue;

      const subSafetyFloor = Math.ceil(targetFac.safetyFloorDays * subForecast.effectiveDailyDemand);
      const subSurplus = Math.floor(subForecast.currentStock - subSafetyFloor);
      const unitsNeededInSub = neededUnits * eq.conversionRatio;

      if (subSurplus >= eq.conversionRatio * 5) {
        const usableSubUnits = Math.min(subSurplus, unitsNeededInSub);
        const equivPrimary = Math.floor(usableSubUnits / eq.conversionRatio);
        const fullyCoversNeed = equivPrimary >= neededUnits;
        const incrementalCost = Number(
          Math.max(0, usableSubUnits * subMed.unitCost - equivPrimary * med.unitCost).toFixed(2)
        );
        const subScore = Math.round(
          98 * 0.35 + // Immediate (1h internal pharmacy check)
            Math.max(50, 95 - incrementalCost * 0.02) * 0.25 +
            45 * 0.25 +
            (fullyCoversNeed ? 92 : 74) * 0.15
        );

        const candidate: OptimizationOption = {
          kind: 'therapeutic_substitution',
          title: `Local Therapeutic Substitution (${subMed.name})`,
          score: subScore,
          estimatedCost: incrementalCost,
          fulfillmentHours: 1,
          wasteSavedValue: 0,
          feasible: fullyCoversNeed,
          rejectionReasons: fullyCoversNeed
            ? []
            : [
                `Partial substitution only: covers ${equivPrimary}/${neededUnits} equivalent units; remainder must be sourced separately`,
              ],
          partialCoverage: !fullyCoversNeed,
          unmetUnits: Math.max(0, neededUnits - equivPrimary),
          substitutionDetail: {
            sourceSku: subMed.sku,
            sourceName: subMed.name,
            unitsConsumed: usableSubUnits,
            equivalentPrimaryUnits: equivPrimary,
            conversionRatio: eq.conversionRatio,
            equivalenceNote: eq.equivalenceNote,
            requiresPharmacistSignOff: eq.requiresPharmacistSignOff,
          },
        };

        if (!bestSubOption || candidate.score > bestSubOption.score) {
          bestSubOption = candidate;
        }
      }
    }

    if (!bestSubOption) {
      bestSubOption = {
        kind: 'therapeutic_substitution',
        title: 'Local Therapeutic Substitution',
        score: 0,
        estimatedCost: 0,
        fulfillmentHours: 1,
        wasteSavedValue: 0,
        feasible: false,
        rejectionReasons:
          med.therapeuticEquivalents.length === 0
            ? [`No approved clinical therapeutic equivalent configured for ${med.name}`]
            : ['Local equivalent inventory is below the 7-day hospital safety buffer'],
      };
    }
    options.push(bestSubOption);

    // =========================================================================
    // OPTION 3: Emergency Vendor Procurement (Multi-Vendor Quotes + Buffer)
    // =========================================================================
    const totalLeadDays = med.baseVendorLeadDays + supplierDelayDays + holidayBufferDays;
    const fulfillmentHours = totalLeadDays * 24;
    const orderQty = Math.max(neededUnits, Math.ceil(14 * targetForecast.effectiveDailyDemand));
    const contractUnitCost = Number((med.unitCost * 1.03).toFixed(2));
    const expeditedLead = Math.max(1, med.baseVendorLeadDays - 1);
    const expeditedUnitCost = Number((med.unitCost * 1.15).toFixed(2));
    const depotLead = med.baseVendorLeadDays + 1;
    const depotUnitCost = Number((med.unitCost * 0.94).toFixed(2));

    const vendorQuotes: VendorQuote[] = [
      {
        vendorName: med.vendorName,
        tier: 'contract',
        leadTimeDays: med.baseVendorLeadDays,
        leadTimeBufferDays: supplierDelayDays + holidayBufferDays,
        unitCost: contractUnitCost,
        totalCost: Number((orderQty * contractUnitCost).toFixed(2)),
        reliabilityPct: 96,
      },
      {
        vendorName: 'Telangana Rapid Pharma Express',
        tier: 'expedited',
        leadTimeDays: expeditedLead,
        leadTimeBufferDays: Math.max(0, supplierDelayDays + holidayBufferDays - 1),
        unitCost: expeditedUnitCost,
        totalCost: Number((orderQty * expeditedUnitCost).toFixed(2)),
        reliabilityPct: 99,
      },
      {
        vendorName: 'TSMSIDC Central Buffer Depot',
        tier: 'public_depot',
        leadTimeDays: depotLead,
        leadTimeBufferDays: supplierDelayDays + holidayBufferDays,
        unitCost: depotUnitCost,
        totalCost: Number((orderQty * depotUnitCost).toFixed(2)),
        reliabilityPct: 93,
      },
    ];

    const procurementCost = vendorQuotes[0].totalCost;
    const procSpeedScore = Math.max(5, 100 - fulfillmentHours * 0.75);
    const procCostScore = Math.max(10, 100 - (procurementCost / Math.max(1, orderQty)) * 0.1);
    const procScore = Math.round(procSpeedScore * 0.35 + procCostScore * 0.25 + 20 * 0.25 + 80 * 0.15);
    const arrivalDays = fulfillmentHours / 24;
    const arrivesBeforeStockout = arrivalDays <= targetForecast.daysUntilStockout;
    const procurementRejections: string[] = [];
    if (supplierDelayDays > 0 || holidayBufferDays > 0) {
      procurementRejections.push(
        `Includes +${supplierDelayDays + holidayBufferDays}d supply-corridor delay buffer`
      );
    }
    if (!arrivesBeforeStockout) {
      procurementRejections.push(
        `WILL_STOCKOUT_BEFORE_ARRIVAL: ETA ${arrivalDays.toFixed(1)}d exceeds ${targetForecast.daysUntilStockout}d remaining coverage`
      );
    }

    options.push({
      kind: 'emergency_procurement',
      title: `Emergency Vendor PO (${med.vendorName})`,
      score: procScore,
      estimatedCost: procurementCost,
      fulfillmentHours,
      wasteSavedValue: 0,
      feasible: arrivesBeforeStockout,
      rejectionReasons: procurementRejections,
      procurementDetail: {
        vendorName: med.vendorName,
        leadTimeDays: med.baseVendorLeadDays,
        leadTimeBufferDays: supplierDelayDays + holidayBufferDays,
        recommendedOrderQty: orderQty,
        unitCost: contractUnitCost,
        vendorQuotes,
      },
    });

    // Sort options descending by score among feasible options
    const feasibleOptions = options.filter((o) => o.feasible).sort((a, b) => b.score - a.score);
    const recommended =
      feasibleOptions[0] ??
      [...options].sort((a, b) => b.score - a.score)[0] ??
      options[0];

    // Build explicit Compliance & Safety Critic audit checks
    complianceChecks.push(
      {
        rule: 'COLD_CHAIN_COMPATIBILITY',
        passed: !med.coldChainRequired || (!coldChainBlockedAny && targetFac.coldChainStorage) || recommended.kind !== 'inter_facility_transfer',
        detail: med.coldChainRequired
          ? coldChainBlockedAny
            ? 'Non-refrigerated corridors blocked; only active 2–8°C validated routes permitted'
            : 'All selected transit corridors and receiving storage validated for 2–8°C cold chain'
          : 'Ambient storage compatible (15–25°C)',
      },
      {
        rule: 'DONOR_SAFETY_FLOOR',
        passed: true,
        detail: `All donor facilities retain >= ${targetFac.safetyFloorDays} days critical safety stock`,
      },
      {
        rule: 'TRANSIT_SHELF_LIFE',
        passed: !shelfLifeBlockedAny || legs.length > 0,
        detail: `Enforced remaining shelf life - transit time >= ${med.minDispensingWindowDays}d dispensing window`,
      },
      {
        rule: 'FEFO_WASTE_SHIFT_GUARD',
        passed: !wasteShiftBlockedAny,
        detail:
          totalWasteSaved > 0
            ? `FEFO cascade rescues ₹${totalWasteSaved.toFixed(0)} of near-expiry stock to high-velocity ward`
            : 'Verified receiver consumption velocity prevents downstream expiry waste shifting',
      },
      {
        rule: 'DATA_CONFIDENCE_GUARD',
        passed: targetForecast.confidenceScore >= 0.65,
        detail:
          targetForecast.imputationNotes.length > 0
            ? `Incomplete clinic records guarded (${(targetForecast.confidenceScore * 100).toFixed(0)}% confidence): ${targetForecast.imputationNotes[0]}`
            : `Complete batch & usage telemetry (${(targetForecast.confidenceScore * 100).toFixed(0)}% confidence)`,
      }
    );

    const agentTrace: AgentTraceStep[] = [
      {
        agent: 'Forecaster Agent',
        summary: `Holt linear-trend detected ${targetForecast.trendVelocityPct >= 0 ? '+' : ''}${targetForecast.trendVelocityPct}% demand velocity at ${targetFac.name}; projected stockout in ${targetForecast.daysUntilStockout} days.`,
        findings: [
          `Effective demand ${targetForecast.effectiveDailyDemand}/day vs static baseline ${targetForecast.baselineAvgDaily}/day`,
          `7-day forecast ${targetForecast.forecastHorizon7d} units (95% CI: ${targetForecast.confidenceInterval95[0]}–${targetForecast.confidenceInterval95[1]})`,
          ...(targetForecast.contextSignalsApplied.length > 0
            ? [`Active signals: ${targetForecast.contextSignalsApplied.join(', ')}`]
            : []),
        ],
        confidence: targetForecast.confidenceScore,
      },
      {
        agent: 'Optimizer Agent',
        summary: `Evaluated 3 mitigation paths; ranked ${recommended.title} highest (score ${recommended.score}/100).`,
        findings: options.map(
          (o) =>
            `${o.title}: ${o.feasible ? `Score ${o.score}, ETA ${o.fulfillmentHours}h, Cost ₹${o.estimatedCost.toFixed(0)}` : `Infeasible (${o.rejectionReasons[0] ?? 'constraint'})`}`
        ),
        confidence: 0.94,
      },
      {
        agent: 'Compliance & Safety Critic',
        summary: `Audited ${complianceChecks.length} hard clinical & logistics guardrails before surfacing recommendation.`,
        findings: complianceChecks.map((c) => `${c.rule}: ${c.passed ? 'PASS' : 'GUARDED'} — ${c.detail}`),
        confidence: 0.98,
      },
    ];

    const urgencyScore = Math.max(
      10,
      Math.min(100, Math.round(100 - targetForecast.daysUntilStockout * 7))
    );

    proposals.push({
      id: `PROP-${targetFac.code}-${med.sku}-${simDate}`,
      createdAt: new Date().toISOString(),
      targetFacilityId: targetFac.id,
      targetFacilityName: targetFac.name,
      sku: med.sku,
      medicineName: med.name,
      triggerType,
      urgencyScore,
      status: 'pending',
      forecast: targetForecast,
      options,
      recommendedOptionKind: recommended.kind,
      complianceChecks,
      agentTrace,
    });
  }

  return proposals.sort((a, b) => b.urgencyScore - a.urgencyScore);
}

export function buildExecutionPacket(
  proposal: DecisionProposal,
  chosenKind: OptimizationOption['kind'],
  approverName: string,
  catalog: MedicineCatalogItem[],
  selectedVendorName?: string
): ExecutionPacket {
  const option =
    proposal.options.find((o) => o.kind === chosenKind && o.feasible) ??
    proposal.options.find((o) => o.kind === proposal.recommendedOptionKind) ??
    proposal.options[0];

  const med = catalog.find((c) => c.sku === proposal.sku);
  const coldChainInstructions = med?.coldChainRequired
    ? 'Maintain continuous 2°C–8°C validated thermal packaging with calibrated data logger; verify temperature excursion strip upon dock receipt.'
    : 'Store in dry ambient pharmacy zone (15°C–25°C); keep sealed in original secondary carton.';

  if (option.kind === 'inter_facility_transfer' && option.legs && option.legs.length > 0) {
    const totalUnits = option.legs.reduce((s, l) => s + l.quantity, 0);
    return {
      packetId: `PKT-TRF-${Date.now().toString(36).toUpperCase()}`,
      type: 'TRANSFER_MANIFEST',
      approvedBy: approverName,
      approvedAt: new Date().toISOString(),
      targetFacilityId: proposal.targetFacilityId,
      targetFacilityName: proposal.targetFacilityName,
      sku: proposal.sku,
      medicineName: proposal.medicineName,
      totalPrimaryUnits: totalUnits,
      estimatedCost: option.estimatedCost,
      wasteSavedValue: option.wasteSavedValue,
      coldChainInstructions,
      legs: option.legs,
      receivingChecklist: [
        `Verify batch numbers: ${option.legs.map((l) => l.batchNumber).join(', ')}`,
        med?.coldChainRequired
          ? 'Inspect 2–8°C thermal logger trace before signing dock release'
          : 'Inspect outer tamper-evident security seals on all cartons',
        `Log FEFO shelf placement priority (${Math.min(...option.legs.map((l) => l.daysToExpiry))}d earliest expiry)`,
        'Confirm ERP stock ledger reconciliation at donor and receiving pharmacies',
      ],
    };
  }

  if (option.kind === 'therapeutic_substitution' && option.substitutionDetail) {
    return {
      packetId: `PKT-SUB-${Date.now().toString(36).toUpperCase()}`,
      type: 'SUBSTITUTION_ORDER',
      approvedBy: approverName,
      approvedAt: new Date().toISOString(),
      targetFacilityId: proposal.targetFacilityId,
      targetFacilityName: proposal.targetFacilityName,
      sku: proposal.sku,
      medicineName: proposal.medicineName,
      totalPrimaryUnits: option.substitutionDetail.equivalentPrimaryUnits,
      estimatedCost: option.estimatedCost,
      wasteSavedValue: 0,
      coldChainInstructions,
      substitutionDetail: option.substitutionDetail,
      receivingChecklist: [
        `Clinical Pharmacy Sign-off: ${option.substitutionDetail.equivalenceNote}`,
        `Reallocate ${option.substitutionDetail.unitsConsumed} units of ${option.substitutionDetail.sourceName} from inpatient reserve`,
        'Update eMAR / CPOE order-set substitution flag for ward nurses',
      ],
    };
  }

  const baseProc = option.procurementDetail!;
  const matchedQuote = selectedVendorName
    ? baseProc.vendorQuotes?.find((q) => q.vendorName === selectedVendorName)
    : undefined;
  const proc = matchedQuote
    ? {
        ...baseProc,
        vendorName: matchedQuote.vendorName,
        leadTimeDays: matchedQuote.leadTimeDays,
        leadTimeBufferDays: matchedQuote.leadTimeBufferDays,
        unitCost: matchedQuote.unitCost,
      }
    : baseProc;
  const finalCost = matchedQuote ? matchedQuote.totalCost : option.estimatedCost;

  return {
    packetId: `PKT-PO-${Date.now().toString(36).toUpperCase()}`,
    type: 'PURCHASE_ORDER',
    approvedBy: approverName,
    approvedAt: new Date().toISOString(),
    targetFacilityId: proposal.targetFacilityId,
    targetFacilityName: proposal.targetFacilityName,
    sku: proposal.sku,
    medicineName: proposal.medicineName,
    totalPrimaryUnits: proc.recommendedOrderQty,
    estimatedCost: finalCost,
    wasteSavedValue: 0,
    coldChainInstructions,
    procurementDetail: proc,
    receivingChecklist: [
      `Issue expedited PO to ${proc.vendorName} (${proc.recommendedOrderQty} units @ ₹${proc.unitCost.toFixed(2)})`,
      `Apply +${proc.leadTimeBufferDays}d supply-corridor buffer (ETA ${proc.leadTimeDays + proc.leadTimeBufferDays} days)`,
      'Require Certificate of Analysis (CoA) and >= 180-day remaining shelf life upon delivery',
    ],
  };
}
