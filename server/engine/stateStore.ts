import {
  ClinicalContextSignal,
  ExecutionPacket,
  NetworkSnapshot,
  OptimizationOption,
  ShockScenario,
} from '../../shared/types.ts';
import { applyPacketToBatches, assertApprovalAllowed } from './approval.ts';
import { adjustStock, importCsvBatches, quarantineBatch, verifyBatch } from './batchOps.ts';
import { getCityPack } from './cities/index.ts';
import { buildExecutionPacket } from './optimizer.ts';
import { SIM_DATE } from './seedData.ts';
import { buildSnapshot, type StoreState } from './snapshotBuilder.ts';
import {
  addDaysIso,
  createSeedState,
  dispenseDays,
  makeAuditEvent,
  syncColdChainRoutes,
} from './stateMutations.ts';

export class SupplyStateStore {
  private s!: StoreState;
  private cryoRoutePrevActive = new Map<string, boolean>();
  private cachedSnapshot: NetworkSnapshot | null = null;

  constructor(private readonly cityId = 'hyderabad') {
    this.reset();
  }

  private invalidateSnapshot(): void {
    this.cachedSnapshot = null;
  }

  private commit(event?: ReturnType<typeof makeAuditEvent> | null): NetworkSnapshot {
    if (event) this.s.auditLog.unshift(event);
    this.invalidateSnapshot();
    return this.getSnapshot();
  }

  reset(): NetworkSnapshot {
    this.invalidateSnapshot();
    this.cryoRoutePrevActive.clear();
    const pack = getCityPack(this.cityId);
    this.s = {
      ...createSeedState(pack, SIM_DATE),
      currentSimDate: SIM_DATE,
      executedPackets: [],
      decisionStatusOverrides: new Map(),
      stockoutsPrevented: 0,
      expiryWastageSaved: 0,
      approvedFulfillmentHours: [],
      auditLog: [
        {
          ...makeAuditEvent(
            'Supply Intelligence Engine',
            'NETWORK_INITIALIZED',
            `Loaded ${pack.facilities.length} ${pack.info.name} facilities across ${pack.info.zones.length} zones, ${pack.routes.length} corridors, and Holt linear-trend multi-signal forecaster.`
          ),
          id: 'evt-init-1',
        },
      ],
    };
    return this.getSnapshot();
  }

  getSnapshot(): NetworkSnapshot {
    this.cachedSnapshot ??= buildSnapshot(this.s);
    return this.cachedSnapshot;
  }

  advanceDay(days = 1): NetworkSnapshot {
    const stepDays = Math.max(1, Math.min(7, Math.round(days)));
    const before = this.getSnapshot();

    this.s.currentSimDate = addDaysIso(this.s.currentSimDate, stepDays);
    const totalDispensed = dispenseDays(this.s.batches, before.forecasts, stepDays);

    return this.commit(
      makeAuditEvent(
        'Simulation Clock',
        'SIMULATION_DAY_ADVANCED',
        `Advanced simulation to ${this.s.currentSimDate} (+${stepDays}d); dispensed ${totalDispensed} units via FEFO across ${this.s.city.name}.`
      )
    );
  }

  adjustInventoryStock(
    facilityId: string,
    sku: string,
    deltaUnits: number,
    reason = 'Manual simulation adjustment'
  ): NetworkSnapshot {
    const event = adjustStock(this.s, facilityId, sku, deltaUnits, reason);
    return event ? this.commit(event) : this.getSnapshot();
  }

  quarantineBatch(
    batchId: string,
    reason = 'Near-expiry / incomplete record quarantined for vendor credit'
  ): NetworkSnapshot {
    const event = quarantineBatch(this.s, batchId, reason);
    return event ? this.commit(event) : this.getSnapshot();
  }

  verifyIncompleteBatch(batchId: string, batchNumber: string, expiryDate: string): NetworkSnapshot {
    return this.commit(verifyBatch(this.s, batchId, batchNumber, expiryDate));
  }

  importBatchesFromCsv(csvText: string): {
    snapshot: NetworkSnapshot;
    importedCount: number;
    flaggedCount: number;
  } {
    const { event, importedCount, flaggedCount } = importCsvBatches(this.s, csvText);
    return { snapshot: this.commit(event), importedCount, flaggedCount };
  }

  toggleScenario(scenarioId: ShockScenario['id']): NetworkSnapshot {
    const target = this.s.scenarios.find((s) => s.id === scenarioId);
    if (!target) throw new Error(`Unknown scenario: ${scenarioId}`);
    target.active = !target.active;

    if (scenarioId === 'cold_chain_offline') {
      syncColdChainRoutes(this.s.routes, target.active, this.cryoRoutePrevActive);
    }

    return this.commit(
      makeAuditEvent(
        'Digital Twin Operator',
        target.active ? 'SHOCK_INJECTED' : 'SHOCK_CLEARED',
        `${target.active ? 'Activated' : 'Cleared'} scenario: ${target.name}`
      )
    );
  }

  addClinicalSignal(signal: Omit<ClinicalContextSignal, 'id'>): NetworkSnapshot {
    const created: ClinicalContextSignal = { ...signal, id: `sig-${Date.now().toString(36)}` };
    this.s.clinicalSignals.unshift(created);
    return this.commit(
      makeAuditEvent(
        'Clinical Signal Parser',
        'SIGNAL_APPLIED',
        `Applied "${created.title}" (×${created.demandMultiplier.toFixed(2)} demand, +${created.leadTimeBufferDays}d lead buffer)`
      )
    );
  }

  toggleClinicalSignal(signalId: string): NetworkSnapshot {
    const sig = this.s.clinicalSignals.find((c) => c.id === signalId);
    if (!sig) throw new Error(`Signal not found: ${signalId}`);
    sig.active = !sig.active;
    return this.commit();
  }

  approveProposal(
    proposalId: string,
    optionKind: OptimizationOption['kind'],
    approverName = 'Dr. Elena Vance, PharmD',
    selectedVendorName?: string
  ): { snapshot: NetworkSnapshot; packet: ExecutionPacket } {
    const proposal = this.getSnapshot().proposals.find((p) => p.id === proposalId);
    if (!proposal) throw new Error(`Proposal not found: ${proposalId}`);
    if (proposal.status !== 'pending') {
      throw new Error(`Proposal ${proposalId} is already ${proposal.status}`);
    }

    const chosenOption = proposal.options.find((o) => o.kind === optionKind);
    if (!chosenOption || !chosenOption.feasible) {
      throw new Error(`Selected option ${optionKind} is not feasible under current constraints`);
    }

    assertApprovalAllowed(proposal, chosenOption, approverName);

    const packet = buildExecutionPacket(
      proposal,
      optionKind,
      approverName,
      this.s.catalog,
      selectedVendorName
    );
    applyPacketToBatches(this.s.batches, packet, proposal, this.s.currentSimDate);

    this.s.stockoutsPrevented += 1;
    this.s.expiryWastageSaved += packet.wasteSavedValue;
    this.s.approvedFulfillmentHours.push(
      packet.procurementDetail
        ? (packet.procurementDetail.leadTimeDays + packet.procurementDetail.leadTimeBufferDays) * 24
        : chosenOption.fulfillmentHours
    );
    this.s.executedPackets.unshift(packet);
    this.s.decisionStatusOverrides.set(proposal.id, {
      status: 'approved',
      executionPacket: packet,
    });

    const snapshot = this.commit(
      makeAuditEvent(
        approverName,
        packet.type,
        `Approved ${packet.packetId} for ${proposal.targetFacilityName} (${packet.totalPrimaryUnits} units of ${proposal.medicineName})`
      )
    );
    return { snapshot, packet };
  }

  rejectProposal(proposalId: string, reason = 'Deferred by clinical pharmacist'): NetworkSnapshot {
    const proposal = this.getSnapshot().proposals.find((p) => p.id === proposalId);
    if (!proposal) throw new Error(`Proposal not found: ${proposalId}`);

    this.s.decisionStatusOverrides.set(proposalId, { status: 'rejected' });
    return this.commit(
      makeAuditEvent(
        'Pharmacist Reviewer',
        'PROPOSAL_DEFERRED',
        `Deferred ${proposal.medicineName} at ${proposal.targetFacilityName}: ${reason}`
      )
    );
  }
}
