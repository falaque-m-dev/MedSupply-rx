import {
  ClinicalContextSignal,
  DecisionProposal,
  Facility,
  MedicineCategory,
  NetworkSnapshot,
} from '../../shared/types.ts';

export function fallbackParseClinicalSignal(
  rawText: string,
  facilities: Facility[]
): Omit<ClinicalContextSignal, 'id'> {
  const q = rawText.toLowerCase();

  let matchedFacility = 'all';
  for (const fac of facilities) {
    const tokens = [
      fac.name.toLowerCase(),
      fac.city.split(',')[0].toLowerCase(),
      fac.zone.split(' & ')[0].toLowerCase(),
    ];
    if (tokens.some((t) => t.length >= 4 && q.includes(t))) {
      matchedFacility = fac.id;
      break;
    }
  }

  let category: MedicineCategory | 'all' = 'all';
  if (/dolo|paracetamol|fever|antipyretic|dengue/.test(q)) {
    category = 'antipyretic';
  } else if (/ors|saline|dehydration|iv|fluid|monsoon/.test(q)) {
    category = 'iv_fluid';
  } else if (/insulin|cold|biologic|refrigerat/.test(q)) {
    category = 'biologic';
  } else if (/ceftriaxone|amox|antibiotic|infection/.test(q)) {
    category = 'antibiotic';
  } else if (/pan-?d|gastro|pantoprazole/.test(q)) {
    category = 'gastro';
  } else if (/cetirizine|allergy|antihistamine/.test(q)) {
    category = 'antihistamine';
  } else if (/vitamin|supplement/.test(q)) {
    category = 'supplement';
  } else if (/aspirin|cardiac|heart/.test(q)) {
    category = 'cardiac';
  }

  const pctMatch = q.match(/(\d{1,3})\s*%/);
  let demandMultiplier = 1.45;
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    demandMultiplier = Math.min(2.6, Math.max(1.15, Number((1 + pct / 100).toFixed(2))));
  } else if (/spike|surge|outbreak|emergency|monsoon|dengue/.test(q)) {
    demandMultiplier = 1.65;
  } else if (/delay|closed|strike|holiday/.test(q)) {
    demandMultiplier = 1.2;
  }

  let leadTimeBufferDays = 0;
  const dayMatch = q.match(/(\d{1,2})\s*day/);
  if (/delay|closed|holiday|shortage|vendor|strike/.test(q)) {
    leadTimeBufferDays = dayMatch ? Math.min(8, Math.max(1, Number(dayMatch[1]))) : 2;
  }

  const facName =
    matchedFacility === 'all'
      ? `${facilities[0]?.city.split(',').pop()?.trim() ?? 'Regional'} Network`
      : facilities.find((f) => f.id === matchedFacility)?.name ?? 'Target Facility';

  const title =
    /dengue|fever|monsoon/.test(q)
      ? `Fever / Monsoon Surge (${facName.split(' ')[0]})`
      : /delay|closed|vendor/.test(q)
        ? `Vendor Delay Buffer (+${leadTimeBufferDays}d)`
        : `Clinical Demand Advisory`;

  return {
    title,
    rawText,
    category,
    facilityId: matchedFacility,
    demandMultiplier,
    leadTimeBufferDays,
    active: true,
    source: 'rule_fallback',
    rationale: `Applied ×${demandMultiplier.toFixed(2)} demand forecast multiplier and +${leadTimeBufferDays}d procurement lead buffer for ${facName}.`,
  };
}

export function fallbackAnswerCopilot(question: string, snapshot: NetworkSnapshot): string {
  const q = question.toLowerCase();

  const matchingFacilities = snapshot.facilities.filter((f) => {
    const shortName = f.name.toLowerCase();
    const city = f.city.split(',')[0].toLowerCase();
    return q.includes(shortName) || q.includes(city) || q.includes(f.zone.split(' & ')[0].toLowerCase());
  });

  const matchingForecasts = snapshot.forecasts
    .filter((f) => {
      const medBase = f.medicineName.split(' (')[0].toLowerCase();
      const facHit =
        matchingFacilities.length === 0 ||
        matchingFacilities.some((mf) => mf.id === f.facilityId);
      const medHit =
        q.includes(medBase) ||
        q.includes(f.sku.toLowerCase()) ||
        (q.includes('dolo') && f.sku === 'MED-DOLO650') ||
        (q.includes('ors') && f.sku === 'MED-ORS') ||
        (q.includes('pan') && f.sku === 'MED-PAND') ||
        (q.includes('ceftriaxone') && f.sku === 'MED-CEF1G') ||
        (q.includes('insulin') && f.sku === 'MED-INS');
      return facHit && (medHit || f.riskLevel !== 'nominal');
    })
    .slice(0, 4);

  const urgentLines = matchingForecasts.map(
    (f) =>
      `• ${f.facilityName} — ${f.medicineName}: ${f.currentStock} units (${f.daysUntilStockout}d left, ${f.effectiveDailyDemand.toFixed(1)}/day${f.nearExpiryUnits15to45d > 0 ? `, ${f.nearExpiryUnits15to45d}u expiring within 45d` : ''})`
  );

  const pendingProposals = snapshot.proposals
    .filter((p) => p.status === 'pending')
    .slice(0, 3)
    .map((p) => {
      const rec = p.options.find((o) => o.kind === p.recommendedOptionKind);
      return `• ${p.medicineName} → ${p.targetFacilityName}: ${rec?.title ?? 'Review'} (Cost ₹${rec?.estimatedCost.toLocaleString('en-IN', { maximumFractionDigits: 0 }) ?? '—'}, ETA ${rec?.fulfillmentHours ?? 0}h${rec && rec.wasteSavedValue > 0 ? `, saves ₹${rec.wasteSavedValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })} expiry waste` : ''})`;
    });

  return [
    `Live Snapshot (${snapshot.currentSimDate}): ${snapshot.kpis.activeCriticalAlerts} critical stockout alerts across ${snapshot.facilities.length} ${snapshot.city.name} hospitals.`,
    urgentLines.length > 0
      ? `\nKey Medicine Risks:\n${urgentLines.join('\n')}`
      : '',
    pendingProposals.length > 0
      ? `\nTop Safe Actions (7-day donor buffer & cold-chain verified):\n${pendingProposals.join('\n')}`
      : '\nAll pending action proposals have been resolved.',
  ]
    .filter(Boolean)
    .join('\n');
}

export function fallbackExplainProposal(proposal: DecisionProposal): string {
  const rec =
    proposal.options.find((o) => o.kind === proposal.recommendedOptionKind) ??
    proposal.options[0];
  const passedCount = proposal.complianceChecks.filter((c) => c.passed).length;

  let actionSummary: string;
  if (rec.kind === 'inter_facility_transfer' && rec.legs?.length) {
    const qty = rec.legs.reduce((s, l) => s + l.quantity, 0);
    actionSummary = `The Optimizer selected a FEFO transfer of ${qty} units from ${rec.legs[0].fromFacilityName} arriving in ${rec.fulfillmentHours}h for ₹${rec.estimatedCost.toLocaleString('en-IN', { maximumFractionDigits: 0 })}, while keeping donor safety stock above ${rec.legs[0].donorRemainingDaysAfter} days.`;
  } else if (rec.kind === 'therapeutic_substitution' && rec.substitutionDetail) {
    actionSummary = `The Optimizer recommends an immediate 1-hour on-site substitution using ${rec.substitutionDetail.unitsConsumed} reserve units of ${rec.substitutionDetail.sourceName} (${rec.substitutionDetail.equivalenceNote}).`;
  } else {
    actionSummary = `The Optimizer recommends a vendor purchase order of ${rec.procurementDetail?.recommendedOrderQty ?? 100} units from ${rec.procurementDetail?.vendorName ?? 'primary supplier'} at ₹${rec.estimatedCost.toLocaleString('en-IN', { maximumFractionDigits: 0 })} (ETA ${rec.fulfillmentHours}h including delay buffer).`;
  }

  return `${proposal.targetFacilityName} has ${proposal.forecast.currentStock} units of ${proposal.medicineName} with an accelerating ${proposal.forecast.trendVelocityPct >= 0 ? '+' : ''}${proposal.forecast.trendVelocityPct}% usage trend, leaving ${proposal.forecast.daysUntilStockout} days of coverage. ${actionSummary} ${passedCount}/${proposal.complianceChecks.length} clinical safety and cold-chain guardrails passed (${(proposal.forecast.confidenceScore * 100).toFixed(0)}% record confidence).`;
}
