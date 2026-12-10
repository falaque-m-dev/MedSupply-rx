import React, { Suspense } from 'react';
import { ExecutionPacket, HyderabadZone, NetworkSnapshot } from '../../../shared/types';
import {
  AgentDecisionQueue,
  ExecutionPacketsView,
  InventoryLedger,
} from '../lazyComponents';
import type { NavTab } from '../../hooks/useLiveDemo';

type Props<T> = React.ComponentProps<T extends React.ElementType ? T : never>;
type LedgerProps = Props<typeof InventoryLedger>;
type QueueProps = Props<typeof AgentDecisionQueue>;

interface WorkspaceViewProps {
  activeTab: Exclude<NavTab, 'dashboard'>;
  snapshot: NetworkSnapshot;
  selectedFacilityId: string | null;
  selectedZone: HyderabadZone | null;
  allowedFacilityIds: Set<string> | null;
  onSelectZone: LedgerProps['onSelectZone'];
  onVerifyBatch: LedgerProps['onVerifyBatch'];
  onAdjustStock: LedgerProps['onAdjustStock'];
  onImportCsv: LedgerProps['onImportCsv'];
  onQuarantineBatch: LedgerProps['onQuarantineBatch'];
  onApprove: QueueProps['onApprove'];
  onReject: QueueProps['onReject'];
  onRequestAIExplanation: QueueProps['onRequestAIExplanation'];
  onShowRouteOnMap: QueueProps['onShowRouteOnMap'];
  onOpenPacket: (packet: ExecutionPacket) => void;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({
  activeTab,
  snapshot,
  selectedFacilityId,
  selectedZone,
  allowedFacilityIds,
  onSelectZone,
  onVerifyBatch,
  onAdjustStock,
  onImportCsv,
  onQuarantineBatch,
  onApprove,
  onReject,
  onRequestAIExplanation,
  onShowRouteOnMap,
  onOpenPacket,
}) => {
  return (
        <Suspense
          fallback={
            <div
              aria-hidden="true"
              className="h-72 rounded-3xl bg-white/60 dark:bg-[#0d1f1d]/60 backdrop-blur-xl border border-white/70 dark:border-white/10 animate-pulse"
            />
          }
        >
          {(activeTab === 'inventory' || activeTab === 'predictions') && (
            <InventoryLedger
              facilities={snapshot.facilities}
              forecasts={snapshot.forecasts}
              batches={snapshot.batches}
              selectedFacilityId={selectedFacilityId}
              selectedZone={selectedZone}
              onSelectZone={onSelectZone}
              allowedFacilityIds={allowedFacilityIds}
              mode={activeTab}
              onVerifyBatch={onVerifyBatch}
              onAdjustStock={onAdjustStock}
              onImportCsv={onImportCsv}
              onQuarantineBatch={onQuarantineBatch}
            />
          )}

          {(activeTab === 'redistribution' || activeTab === 'procurement') && (
            <AgentDecisionQueue
              proposals={snapshot.proposals}
              selectedFacilityId={selectedFacilityId}
              allowedFacilityIds={allowedFacilityIds}
              filterMode={activeTab === 'procurement' ? 'procurement' : 'all'}
              onApprove={onApprove}
              onReject={onReject}
              onRequestAIExplanation={onRequestAIExplanation}
              onOpenPacket={onOpenPacket}
              onShowRouteOnMap={onShowRouteOnMap}
            />
          )}

          {activeTab === 'reports' && (
            <ExecutionPacketsView
              packets={snapshot.executedPackets}
              auditLog={snapshot.auditLog}
              kpis={snapshot.kpis}
              onInspectPacket={onOpenPacket}
            />
          )}
        </Suspense>
  );
};
