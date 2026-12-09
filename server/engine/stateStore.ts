import {
  AuditEvent,
  ClinicalContextSignal,
  ConsumptionRecord,
  DecisionProposal,
  ExecutionPacket,
  Facility,
  InventoryBatch,
  MedicineCatalogItem,
  NetworkKPIs,
  NetworkSnapshot,
  OptimizationOption,
  RouteEdge,
  ShockScenario,
} from '../../shared/types.ts';
import { parseClinicBatchCsv } from './csv.ts';
import { computeForecasts, sanitizeBatch } from './forecaster.ts';
import { buildExecutionPacket, generateProposals } from './optimizer.ts';
import {
  SEED_BATCHES,
  SEED_CATALOG,
  SEED_CONSUMPTION,
  SEED_FACILITIES,
  SEED_ROUTES,
  SEED_SCENARIOS,
  SEED_SIGNALS,
  SIM_DATE,
} from './seedData.ts';

export class SupplyStateStore {
  private facilities: Facility[] = [];
  private routes: RouteEdge[] = [];
  private catalog: MedicineCatalogItem[] = [];
  private batches: InventoryBatch[] = [];
  private consumption: ConsumptionRecord[] = [];
  private scenarios: ShockScenario[] = [];
  private clinicalSignals: ClinicalContextSignal[] = [];
  private executedPackets: ExecutionPacket[] = [];
  private auditLog: AuditEvent[] = [];
  private decisionStatusOverrides = new Map<
    string,
    { status: DecisionProposal['status']; executionPacket?: ExecutionPacket }
  >();
  private cryoRoutePrevActive = new Map<string, boolean>();
  private cachedSnapshot: NetworkSnapshot | null = null;
  private currentSimDate = SIM_DATE;
  private stockoutsPrevented = 0;
  private expiryWastageSaved = 0;
  private approvedFulfillmentHours: number[] = [];

  constructor() {
    this.reset();
  }

  private invalidateSnapshot(): void {
    this.cachedSnapshot = null;
  }

  reset(): NetworkSnapshot {
    this.invalidateSnapshot();
    this.currentSimDate = SIM_DATE;
    this.facilities = structuredClone(SEED_FACILITIES);
    this.routes = structuredClone(SEED_ROUTES);
    this.catalog = structuredClone(SEED_CATALOG);
    this.batches = SEED_BATCHES.map((b) => sanitizeBatch(structuredClone(b), this.currentSimDate));
    this.consumption = structuredClone(SEED_CONSUMPTION);
    this.scenarios = structuredClone(SEED_SCENARIOS);
    this.clinicalSignals = structuredClone(SEED_SIGNALS);
    this.executedPackets = [];
    this.decisionStatusOverrides.clear();
    this.cryoRoutePrevActive.clear();
    this.stockoutsPrevented = 0;
    this.expiryWastageSaved = 0;
    this.approvedFulfillmentHours = [];
    this.auditLog = [
      {
        id: 'evt-init-1',
        timestamp: new Date().toISOString(),
        actor: 'Supply Intelligence Engine',
        action: 'NETWORK_INITIALIZED',
        detail: 'Loaded 19 Hyderabad facilities across 6 zones, 39 corridors, and Holt linear-trend multi-signal forecaster.',
      },
    ];
    return this.getSnapshot();
  }

  getSnapshot(): NetworkSnapshot {
    if (this.cachedSnapshot) {
      return this.cachedSnapshot;
    }

    const sanitizedBatches = this.batches.map((b) => sanitizeBatch(b, this.currentSimDate));
    const forecasts = computeForecasts(
      this.facilities,
      this.catalog,
      sanitizedBatches,
      this.consumption,
      this.clinicalSignals,
      this.scenarios
    );

    const rawProposals = generateProposals(
      this.facilities,
      this.routes,
      this.catalog,
      sanitizedBatches,
      forecasts,
      this.clinicalSignals,
      this.scenarios,
      this.currentSimDate
    );

    const proposals = rawProposals.map((p) => {
      const override = this.decisionStatusOverrides.get(p.id);
      if (!override) return p;
      return {
        ...p,
        status: override.status,
        executionPacket: override.executionPacket,
      };
    });

    const incompleteRecordsGuarded =
      sanitizedBatches.filter((b) => !b.quarantined && b.missingFields.length > 0).length +
      this.consumption.filter((c) => c.dailySeries.some((v) => v === null)).length;

    const activeCriticalAlerts = forecasts.filter((f) => f.riskLevel === 'critical').length;
    const avgFulfillmentHours =
      this.approvedFulfillmentHours.length > 0
        ? Number(
            (
              this.approvedFulfillmentHours.reduce((a, b) => a + b, 0) /
              this.approvedFulfillmentHours.length
            ).toFixed(1)
          )
        : 0;

    const coldChainOffline = this.scenarios.some(
      (s) => s.id === 'cold_chain_offline' && s.active
    );
    const activeShockPenalty =
      this.scenarios.filter((s) => s.active).length * 4 + (coldChainOffline ? 6 : 0);
    const resilienceRaw = Math.max(
      52,
      Math.min(
        99,
        Math.round(96 - activeCriticalAlerts * 4.5 - activeShockPenalty + this.executedPackets.length * 3.5)
      )
    );

    const kpis: NetworkKPIs = {
      stockoutsPrevented: this.stockoutsPrevented,
      expiryWastageSaved: Number(this.expiryWastageSaved.toFixed(2)),
      avgFulfillmentHours,
      networkResilienceScore: resilienceRaw,
      activeCriticalAlerts,
      incompleteRecordsGuarded,
      approvedActionsCount: this.executedPackets.length,
    };

    const snapshot: NetworkSnapshot = {
      currentSimDate: this.currentSimDate,
      currencySymbol: '₹',
      facilities: this.facilities,
      routes: this.routes,
      catalog: this.catalog,
      batches: sanitizedBatches,
      forecasts,
      proposals,
      scenarios: this.scenarios,
      clinicalSignals: this.clinicalSignals,
      kpis,
      auditLog: [...this.auditLog].slice(0, 25),
      executedPackets: [...this.executedPackets],
    };
    this.cachedSnapshot = snapshot;
    return snapshot;
  }

  advanceDay(days = 1): NetworkSnapshot {
    const stepDays = Math.max(1, Math.min(7, Math.round(days)));
    const before = this.getSnapshot();

    const dt = new Date(`${this.currentSimDate}T00:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + stepDays);
    this.currentSimDate = dt.toISOString().slice(0, 10);

    let totalDispensed = 0;
    for (const forecast of before.forecasts) {
      let toDeduct = Math.round(forecast.effectiveDailyDemand * stepDays);
      if (toDeduct <= 0) continue;

      const facBatches = this.batches
        .filter(
          (b) =>
            b.facilityId === forecast.facilityId &&
            b.sku === forecast.sku &&
            b.quantity > 0 &&
            !b.quarantined
        )
        .sort((a, b) => a.daysToExpiry - b.daysToExpiry);

      for (const batch of facBatches) {
        if (toDeduct <= 0) break;
        const used = Math.min(batch.quantity, toDeduct);
        batch.quantity -= used;
        toDeduct -= used;
        totalDispensed += used;
      }
    }

    for (const batch of this.batches) {
      if (!batch.expiryDate && batch.imputedExpiry) {
        batch.daysToExpiry = Math.max(0, batch.daysToExpiry - stepDays);
      }
    }

    this.auditLog.unshift({
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actor: 'Simulation Clock',
      action: 'SIMULATION_DAY_ADVANCED',
      detail: `Advanced simulation to ${this.currentSimDate} (+${stepDays}d); dispensed ${totalDispensed} units via FEFO across Hyderabad.`,
    });

    this.invalidateSnapshot();
    return this.getSnapshot();
  }

  adjustInventoryStock(
    facilityId: string,
    sku: string,
    deltaUnits: number,
    reason = 'Manual simulation adjustment'
  ): NetworkSnapshot {
    const fac = this.facilities.find((f) => f.id === facilityId);
    const med = this.catalog.find((m) => m.sku === sku);
    if (!fac || !med) {
      throw new Error('Facility or medicine SKU not found.');
    }

    const delta = Math.round(deltaUnits);
    if (delta === 0) return this.getSnapshot();

    if (delta < 0) {
      let remaining = -delta;
      const facBatches = this.batches
        .filter(
          (b) =>
            b.facilityId === facilityId &&
            b.sku === sku &&
            b.quantity > 0 &&
            !b.quarantined
        )
        .sort((a, b) => a.daysToExpiry - b.daysToExpiry);

      for (const b of facBatches) {
        if (remaining <= 0) break;
        const take = Math.min(b.quantity, remaining);
        b.quantity -= take;
        remaining -= take;
      }
    } else {
      const future = new Date(`${this.currentSimDate}T00:00:00Z`);
      future.setUTCDate(future.getUTCDate() + 180);
      this.batches.push({
        id: `bat-adj-${Date.now().toString(36)}`,
        facilityId,
        sku,
        batchNumber: `SIM-${Date.now().toString(36).slice(-4).toUpperCase()}`,
        quantity: delta,
        expiryDate: future.toISOString().slice(0, 10),
        daysToExpiry: 180,
        imputedExpiry: false,
        missingFields: [],
        confidenceScore: 1,
        coldChainVerified: true,
        receivedDate: this.currentSimDate,
      });
    }

    this.auditLog.unshift({
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actor: 'Pharmacy Simulation',
      action: 'INVENTORY_ADJUSTED',
      detail: `${delta > 0 ? '+' : ''}${delta} units of ${med.name} at ${fac.name} (${reason}).`,
    });

    this.invalidateSnapshot();
    return this.getSnapshot();
  }

  quarantineBatch(
    batchId: string,
    reason = 'Near-expiry / incomplete record quarantined for vendor credit'
  ): NetworkSnapshot {
    const batch = this.batches.find((b) => b.id === batchId);
    if (!batch) throw new Error(`Batch not found: ${batchId}`);
    if (batch.quarantined) return this.getSnapshot();

    const med = this.catalog.find((c) => c.sku === batch.sku);
    const fac = this.facilities.find((f) => f.id === batch.facilityId);
    const recoveredQty = batch.quantity;
    const creditSaved = Number((recoveredQty * (med?.unitCost ?? 100) * 0.6).toFixed(2));

    batch.quarantined = true;
    batch.quantity = 0;
    this.expiryWastageSaved += creditSaved;

    this.auditLog.unshift({
      id: `evt-${Date.now().toString(36)}`,
      timestamp: new Date().toISOString(),
      actor: 'Pharmacist Safety Guard',
      action: 'BATCH_QUARANTINED',
      detail: `Quarantined ${recoveredQty}u of ${med?.name ?? batch.sku} at ${fac?.name ?? batch.facilityId} (₹${creditSaved.toLocaleString('en-IN')} vendor credit recovered; ${reason}).`,
    });

    this.invalidateSnapshot();
    return this.getSnapshot();
  }

  toggleScenario(scenarioId: ShockScenario['id']): NetworkSnapshot {
    const target = this.scenarios.find((s) => s.id === scenarioId);
    if (!target) {
      throw new Error(`Unknown scenario: ${scenarioId}`);
    }
    target.active = !target.active;

    if (scenarioId === 'cold_chain_offline') {
      for (const r of this.routes) {
        if (r.coldChainCapable && r.carrierLabel.toLowerCase().includes('cryo')) {
          if (target.active) {
            if (!this.cryoRoutePrevActive.has(r.id)) {
              this.cryoRoutePrevActive.set(r.id, r.active);
            }
            r.active = false;
          } else {
            r.active = this.cryoRoutePrevActive.get(r.id) ?? true;
            this.cryoRoutePrevActive.delete(r.id);
          }
        }
      }
    }

    this.auditLog.unshift({
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actor: 'Digital Twin Operator',
      action: target.active ? 'SHOCK_INJECTED' : 'SHOCK_CLEARED',
      detail: `${target.active ? 'Activated' : 'Cleared'} scenario: ${target.name}`,
    });

    this.invalidateSnapshot();
    return this.getSnapshot();
  }

  addClinicalSignal(signal: Omit<ClinicalContextSignal, 'id'>): NetworkSnapshot {
    const created: ClinicalContextSignal = {
      ...signal,
      id: `sig-${Date.now().toString(36)}`,
    };
    this.clinicalSignals.unshift(created);
    this.auditLog.unshift({
      id: `evt-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: 'Clinical Signal Parser',
      action: 'SIGNAL_APPLIED',
      detail: `Applied "${created.title}" (×${created.demandMultiplier.toFixed(2)} demand, +${created.leadTimeBufferDays}d lead buffer)`,
    });
    this.invalidateSnapshot();
    return this.getSnapshot();
  }

  toggleClinicalSignal(signalId: string): NetworkSnapshot {
    const sig = this.clinicalSignals.find((s) => s.id === signalId);
    if (!sig) throw new Error(`Signal not found: ${signalId}`);
    sig.active = !sig.active;
    this.invalidateSnapshot();
    return this.getSnapshot();
  }

  approveProposal(
    proposalId: string,
    optionKind: OptimizationOption['kind'],
    approverName = 'Dr. Elena Vance, PharmD',
    selectedVendorName?: string
  ): { snapshot: NetworkSnapshot; packet: ExecutionPacket } {
    const currentSnapshot = this.getSnapshot();
    const proposal = currentSnapshot.proposals.find((p) => p.id === proposalId);
    if (!proposal) {
      throw new Error(`Proposal not found: ${proposalId}`);
    }
    if (proposal.status !== 'pending') {
      throw new Error(`Proposal ${proposalId} is already ${proposal.status}`);
    }

    const chosenOption = proposal.options.find((o) => o.kind === optionKind);
    if (!chosenOption || !chosenOption.feasible) {
      throw new Error(`Selected option ${optionKind} is not feasible under current constraints`);
    }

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

    const packet = buildExecutionPacket(
      proposal,
      optionKind,
      approverName,
      this.catalog,
      selectedVendorName
    );

    if (packet.type === 'TRANSFER_MANIFEST' && packet.legs && packet.legs.length > 0) {
      const legs = packet.legs;
      for (const leg of legs) {
        const donorBatch = this.batches.find((b) => b.id === leg.batchId);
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
        const donorBatch = this.batches.find((b) => b.id === leg.batchId)!;
        donorBatch.quantity -= leg.quantity;
        this.batches.push({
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
          receivedDate: this.currentSimDate,
        });
      }
    } else if (packet.type === 'SUBSTITUTION_ORDER' && packet.substitutionDetail) {
      const subDetail = packet.substitutionDetail;
      let remainingToConsume = subDetail.unitsConsumed;
      const subBatches = this.batches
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

      this.batches.push({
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
        receivedDate: this.currentSimDate,
      });
    } else if (packet.type === 'PURCHASE_ORDER' && packet.procurementDetail) {

      this.batches.push({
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
        receivedDate: this.currentSimDate,
      });
    }

    this.stockoutsPrevented += 1;
    this.expiryWastageSaved += packet.wasteSavedValue;
    const chosenLeadHours = packet.procurementDetail
      ? (packet.procurementDetail.leadTimeDays + packet.procurementDetail.leadTimeBufferDays) * 24
      : chosenOption.fulfillmentHours;
    this.approvedFulfillmentHours.push(chosenLeadHours);
    this.executedPackets.unshift(packet);
    this.decisionStatusOverrides.set(proposal.id, {
      status: 'approved',
      executionPacket: packet,
    });

    this.auditLog.unshift({
      id: `evt-${Date.now().toString(36)}`,
      timestamp: new Date().toISOString(),
      actor: approverName,
      action: packet.type,
      detail: `Approved ${packet.packetId} for ${proposal.targetFacilityName} (${packet.totalPrimaryUnits} units of ${proposal.medicineName})`,
    });

    this.invalidateSnapshot();
    return { snapshot: this.getSnapshot(), packet };
  }

  rejectProposal(proposalId: string, reason = 'Deferred by clinical pharmacist'): NetworkSnapshot {
    const current = this.getSnapshot();
    const proposal = current.proposals.find((p) => p.id === proposalId);
    if (!proposal) throw new Error(`Proposal not found: ${proposalId}`);

    this.decisionStatusOverrides.set(proposalId, { status: 'rejected' });
    this.auditLog.unshift({
      id: `evt-${Date.now().toString(36)}`,
      timestamp: new Date().toISOString(),
      actor: 'Pharmacist Reviewer',
      action: 'PROPOSAL_DEFERRED',
      detail: `Deferred ${proposal.medicineName} at ${proposal.targetFacilityName}: ${reason}`,
    });

    this.invalidateSnapshot();
    return this.getSnapshot();
  }

  verifyIncompleteBatch(batchId: string, batchNumber: string, expiryDate: string): NetworkSnapshot {
    const batch = this.batches.find((b) => b.id === batchId);
    if (!batch) throw new Error(`Batch not found: ${batchId}`);
    batch.batchNumber = batchNumber.trim();
    batch.expiryDate = expiryDate;
    batch.imputedExpiry = false;
    batch.missingFields = [];
    batch.confidenceScore = 1;

    this.auditLog.unshift({
      id: `evt-${Date.now().toString(36)}`,
      timestamp: new Date().toISOString(),
      actor: 'Clinic Pharmacist',
      action: 'RECORD_VERIFIED',
      detail: `Verified batch ${batch.batchNumber} (expiry ${expiryDate}) at ${batch.facilityId}`,
    });

    this.invalidateSnapshot();
    return this.getSnapshot();
  }

  importBatchesFromCsv(csvText: string): {
    snapshot: NetworkSnapshot;
    importedCount: number;
    flaggedCount: number;
  } {
    const { batches, flaggedCount } = parseClinicBatchCsv(
      csvText,
      this.facilities,
      this.catalog,
      this.currentSimDate
    );

    this.batches.push(...batches);

    this.auditLog.unshift({
      id: `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actor: 'Clinic CSV Import',
      action: 'CSV_BATCH_IMPORTED',
      detail: `Imported ${batches.length} clinic batch record${batches.length === 1 ? '' : 's'} via CSV (${flaggedCount} flagged for pharmacist safety review).`,
    });

    this.invalidateSnapshot();
    return {
      snapshot: this.getSnapshot(),
      importedCount: batches.length,
      flaggedCount,
    };
  }
}
