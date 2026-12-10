import type {
  DecisionProposal,
  ExecutionPacket,
  MedicineCatalogItem,
  OptimizationOption,
} from '../../shared/types.ts';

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
