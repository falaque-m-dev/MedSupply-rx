import type {
  DecisionProposal,
  ExecutionPacket,
  InventoryBatch,
  OptimizationOption,
} from '../../shared/types.ts';

export function assertApprovalAllowed(
  proposal: DecisionProposal,
  chosenOption: OptimizationOption,
  approverName: string
): void {
  const hardGuardRules = new Set([
    'DATA_CONFIDENCE_GUARD',
    ...(chosenOption.kind === 'inter_facility_transfer'
      ? [
          'COLD_CHAIN_COMPATIBILITY',
          'DONOR_SAFETY_FLOOR',
          'TRANSIT_SHELF_LIFE',
          'FEFO_WASTE_SHIFT_GUARD',
        ]
      : []),
  ]);
  const failedGuards = proposal.complianceChecks.filter(
    (check) => hardGuardRules.has(check.rule) && !check.passed
  );
  if (failedGuards.length > 0) {
    throw new Error(
      `Approval blocked by safety guardrails: ${failedGuards
        .map((check) => `${check.rule} (${check.detail})`)
        .join('; ')}`
    );
  }

  if (
    chosenOption.kind === 'therapeutic_substitution' &&
    chosenOption.substitutionDetail?.requiresPharmacistSignOff &&
    !/pharm|dr\.|clinical/i.test(approverName.trim())
  ) {
    throw new Error(
      'Approval blocked by safety guardrails: therapeutic substitution requires pharmacist/clinician sign-off.'
    );
  }
}

export function applyPacketToBatches(
  batches: InventoryBatch[],
  packet: ExecutionPacket,
  proposal: DecisionProposal,
  currentSimDate: string
): void {
  if (packet.type === 'TRANSFER_MANIFEST' && packet.legs && packet.legs.length > 0) {
    const legs = packet.legs;
    for (const leg of legs) {
      const donorBatch = batches.find((b) => b.id === leg.batchId);
      if (!donorBatch) {
        throw new Error(`Execution blocked: donor batch ${leg.batchId} no longer exists.`);
      }
      if (donorBatch.quarantined) {
        throw new Error(
          `Execution blocked: donor batch ${donorBatch.batchNumber} is quarantined.`
        );
      }
      if (donorBatch.quantity < leg.quantity) {
        throw new Error(
          `Execution blocked: donor batch ${donorBatch.batchNumber} has ${donorBatch.quantity} units, need ${leg.quantity}.`
        );
      }
    }

    for (const leg of legs) {
      const donorBatch = batches.find((b) => b.id === leg.batchId)!;
      donorBatch.quantity -= leg.quantity;
      batches.push({
        id: `bat-trf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        facilityId: leg.toFacilityId,
        sku: proposal.sku,
        batchNumber: donorBatch.batchNumber,
        quantity: leg.quantity,
        expiryDate: donorBatch.expiryDate,
        daysToExpiry: donorBatch.daysToExpiry,
        imputedExpiry: donorBatch.imputedExpiry,
        missingFields: [...donorBatch.missingFields],
        confidenceScore: donorBatch.confidenceScore,
        coldChainVerified: donorBatch.coldChainVerified,
        receivedDate: currentSimDate,
      });
    }
  } else if (packet.type === 'SUBSTITUTION_ORDER' && packet.substitutionDetail) {
    const subDetail = packet.substitutionDetail;
    let remainingToConsume = subDetail.unitsConsumed;
    const subBatches = batches
      .filter(
        (b) =>
          b.facilityId === proposal.targetFacilityId &&
          b.sku === subDetail.sourceSku &&
          b.quantity > 0 &&
          !b.quarantined
      )
      .sort((a, b) => a.daysToExpiry - b.daysToExpiry);

    const availableSubUnits = subBatches.reduce((sum, batch) => sum + batch.quantity, 0);
    if (availableSubUnits < subDetail.unitsConsumed) {
      throw new Error(
        `Execution blocked: only ${availableSubUnits}/${subDetail.unitsConsumed} non-quarantined ${subDetail.sourceName} units available for substitution.`
      );
    }

    for (const b of subBatches) {
      if (remainingToConsume <= 0) break;
      const deduct = Math.min(b.quantity, remainingToConsume);
      b.quantity -= deduct;
      remainingToConsume -= deduct;
    }

    batches.push({
      id: `bat-sub-${Date.now().toString(36)}`,
      facilityId: proposal.targetFacilityId,
      sku: proposal.sku,
      batchNumber: `SUB-${subDetail.sourceSku}`,
      quantity: subDetail.equivalentPrimaryUnits,
      expiryDate: '2027-05-01',
      daysToExpiry: 145,
      imputedExpiry: false,
      missingFields: [],
      confidenceScore: 0.98,
      coldChainVerified: true,
      receivedDate: currentSimDate,
    });
  } else if (packet.type === 'PURCHASE_ORDER' && packet.procurementDetail) {

    batches.push({
      id: `bat-po-${Date.now().toString(36)}`,
      facilityId: proposal.targetFacilityId,
      sku: proposal.sku,
      batchNumber: `PO-${Date.now().toString(36).toUpperCase()}`,
      quantity: packet.procurementDetail.recommendedOrderQty,
      expiryDate: '2027-09-15',
      daysToExpiry: 282,
      imputedExpiry: false,
      missingFields: [],
      confidenceScore: 1,
      coldChainVerified: true,
      receivedDate: currentSimDate,
    });
  }
}
