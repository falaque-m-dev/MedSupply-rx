import { Suspense, useCallback, useState } from 'react';
import { DecisionProposal, ExecutionPacket } from '../shared/types';
import { useTour } from './hooks/useTour';
import { useTheme } from './hooks/useTheme';
import { useNetworkState } from './hooks/useNetworkState';
import { useMapNavigation } from './hooks/useMapNavigation';
import { useScopedNetwork } from './hooks/useScopedNetwork';
import { NavTab, useLiveDemo } from './hooks/useLiveDemo';
import { AppSidebar } from './components/layout/AppSidebar';
import { AppHeader } from './components/layout/AppHeader';
import { KpiStrip } from './components/layout/KpiStrip';
import { MobileDrawer } from './components/layout/MobileDrawer';
import { MobileNav } from './components/layout/MobileNav';
import { DemoDock } from './components/layout/DemoDock';
import { AppBackdrop } from './components/layout/AppBackdrop';
import { ErrorBanner } from './components/layout/ErrorBanner';
import { DashboardView } from './components/views/DashboardView';
import { WorkspaceView } from './components/views/WorkspaceView';
import {
  ActionDetailModal,
  ExecutionPacketModal,
  GuidedTourModal,
  SupplyCopilotDrawer,
} from './components/lazyComponents';

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const {
    snapshot,
    setSnapshot,
    loading,
    error,
    setError,
    injectingSignal,
    advancingDay,
    handleToggleScenario,
    handleInjectSignal,
    handleToggleSignal,
    handleApproveProposal,
    handleRejectProposal,
    handleRequestAIExplanation,
    handleVerifyBatch,
    handleAdjustStock,
    handleImportInventoryCsv,
    handleQuarantineBatch,
    handleAdvanceDay,
    handleAskCopilot,
    resetSnapshot,
  } = useNetworkState();

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activePacket, setActivePacket] = useState<ExecutionPacket | null>(null);
  const [selectedProposal, setSelectedProposal] = useState<DecisionProposal | null>(null);
  const { tourOpen, setTourOpen, handleCloseTour } = useTour();

  const {
    selectedFacilityId,
    setSelectedFacilityId,
    selectedZone,
    setSelectedZone,
    setCurrentAreaId,
    currentArea,
    facilitySearch,
    setFacilitySearch,
    activeRoute,
    setActiveRoute,
    plotTransferRouteFromSnapshot,
    handleSelectZone,
    handleChangeArea,
    handleShowTransferRoute,
  } = useMapNavigation({ snapshot, setSelectedProposal, setActiveTab });

  const { demoState, runAutomaticLiveDemo, stopLiveDemo } = useLiveDemo({
    setSnapshot,
    setError,
    setTourOpen,
    setSelectedProposal,
    setActivePacket,
    setActiveTab,
    setSelectedZone,
    setCurrentAreaId,
    setSelectedFacilityId,
    setFacilitySearch,
    setActiveRoute,
    plotTransferRouteFromSnapshot,
  });

  const handleResetNetwork = useCallback(async () => {
    stopLiveDemo();
    try {
      await resetSnapshot();
      setSelectedFacilityId(null);
      setFacilitySearch('');
      setActiveRoute(null);
    } catch {
      return;
    }
  }, [resetSnapshot, stopLiveDemo, setSelectedFacilityId, setFacilitySearch, setActiveRoute]);

  const handleReviewProposalFromRoute = useCallback(
    (proposalId: string) => {
      if (!snapshot) return;
      const found = snapshot.proposals.find((p) => p.id === proposalId);
      if (found) setSelectedProposal(found);
    },
    [snapshot]
  );

  const handleViewAllDecisions = useCallback(() => setActiveTab('redistribution'), []);

  const {
    allowedFacilityIds,
    sidebarFacilities,
    totalTracked,
    atRiskCount,
    expiringSoonCount,
    scopedExpiryRiskValue,
    pendingTransfersCount,
  } = useScopedNetwork({ snapshot, selectedZone, selectedFacilityId, facilitySearch, currentArea });

  const sidebarProps = {
    activeTab,
    onSelectTab: setActiveTab,
    snapshot,
    sidebarFacilities,
    currentArea,
    onChangeArea: handleChangeArea,
    facilitySearch,
    onChangeSearch: setFacilitySearch,
    selectedFacilityId,
    onSelectFacility: setSelectedFacilityId,
    selectedZone,
    onSelectZone: handleSelectZone,
  };

  return (
    <div className="theme-transition relative min-h-screen flex overflow-x-hidden bg-[#e9f0ee] dark:bg-[#071312] text-teal-950 dark:text-slate-100">
      <AppBackdrop />

      <AppSidebar {...sidebarProps} />

      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        <AppHeader
          selectedZone={selectedZone}
          selectedFacilityId={selectedFacilityId}
          snapshot={snapshot}
          theme={theme}
          onOpenTour={() => {
            setActiveTab('dashboard');
            setTourOpen(true);
          }}
          onToggleTheme={toggleTheme}
          onOpenCopilot={() => setCopilotOpen(true)}
          onOpenMenu={() => setMenuOpen(true)}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-3 sm:px-6 pt-4 pb-24 lg:pb-20 max-w-[1440px] w-full mx-auto space-y-5 focus:outline-none"
        >
          {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

          {loading || !snapshot ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-24 bg-white/60 dark:bg-[#0d1f1d]/60 border border-white/70 dark:border-white/10 rounded-3xl animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              <KpiStrip
                snapshot={snapshot}
                selectedZone={selectedZone}
                totalTracked={totalTracked}
                atRiskCount={atRiskCount}
                expiringSoonCount={expiringSoonCount}
                scopedExpiryRiskValue={scopedExpiryRiskValue}
                pendingTransfersCount={pendingTransfersCount}
                onSelectTab={setActiveTab}
              />

              {activeTab === 'dashboard' && (
                <DashboardView
                  snapshot={snapshot}
                  selectedFacilityId={selectedFacilityId}
                  selectedZone={selectedZone}
                  currentArea={currentArea}
                  facilitySearch={facilitySearch}
                  theme={theme}
                  activeRoute={activeRoute}
                  allowedFacilityIds={allowedFacilityIds}
                  advancingDay={advancingDay}
                  injectingSignal={injectingSignal}
                  onSelectFacility={setSelectedFacilityId}
                  onSelectZone={handleSelectZone}
                  onChangeArea={handleChangeArea}
                  onChangeSearch={setFacilitySearch}
                  onSetActiveRoute={setActiveRoute}
                  onReviewProposal={handleReviewProposalFromRoute}
                  onViewTransferRoute={handleShowTransferRoute}
                  onSelectProposal={setSelectedProposal}
                  onViewAllDecisions={handleViewAllDecisions}
                  onAdvanceDay={handleAdvanceDay}
                  onToggleScenario={handleToggleScenario}
                  onInjectClinicalNote={handleInjectSignal}
                  onToggleSignal={handleToggleSignal}
                />
              )}

              {activeTab !== 'dashboard' && (
                <WorkspaceView
                  activeTab={activeTab}
                  snapshot={snapshot}
                  selectedFacilityId={selectedFacilityId}
                  selectedZone={selectedZone}
                  allowedFacilityIds={allowedFacilityIds}
                  onSelectZone={handleSelectZone}
                  onVerifyBatch={handleVerifyBatch}
                  onAdjustStock={handleAdjustStock}
                  onImportCsv={handleImportInventoryCsv}
                  onQuarantineBatch={handleQuarantineBatch}
                  onApprove={handleApproveProposal}
                  onReject={handleRejectProposal}
                  onRequestAIExplanation={handleRequestAIExplanation}
                  onShowRouteOnMap={handleShowTransferRoute}
                  onOpenPacket={setActivePacket}
                />
              )}
            </>
          )}
        </main>
      </div>

      {menuOpen && (
        <MobileDrawer label="Network filters" onClose={() => setMenuOpen(false)}>
          <AppSidebar
            {...sidebarProps}
            drawer
            onClose={() => setMenuOpen(false)}
            onSelectFacility={(id) => {
              setSelectedFacilityId(id);
              setMenuOpen(false);
            }}
          />
        </MobileDrawer>
      )}

      <MobileNav activeTab={activeTab} onSelectTab={setActiveTab} />

      <Suspense fallback={null}>
        {selectedProposal && (
          <ActionDetailModal
            proposal={selectedProposal}
            onClose={() => setSelectedProposal(null)}
            onApprove={handleApproveProposal}
            onReject={handleRejectProposal}
            onRequestAIExplanation={handleRequestAIExplanation}
            onOpenPacket={(pkt) => setActivePacket(pkt)}
            onShowRouteOnMap={handleShowTransferRoute}
          />
        )}

        {activePacket && (
          <ExecutionPacketModal
            packet={activePacket}
            onClose={() => setActivePacket(null)}
          />
        )}

        {copilotOpen && (
          <SupplyCopilotDrawer
            open={copilotOpen}
            onClose={() => setCopilotOpen(false)}
            onAsk={handleAskCopilot}
          />
        )}

        {tourOpen && (
          <GuidedTourModal
            open={tourOpen}
            ready={!loading && Boolean(snapshot) && activeTab === 'dashboard'}
            onClose={handleCloseTour}
            onStartLiveDemo={runAutomaticLiveDemo}
          />
        )}
      </Suspense>

      <DemoDock
        demoState={demoState}
        onStartDemo={runAutomaticLiveDemo}
        onStopDemo={stopLiveDemo}
        onResetNetwork={handleResetNetwork}
        onOpenPacket={setActivePacket}
      />
    </div>
  );
}