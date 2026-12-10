import { Suspense, useCallback, useState } from 'react';
import { DecisionProposal, ExecutionPacket } from '../shared/types';
import { useTour } from './hooks/useTour';
import { useTheme } from './hooks/useTheme';
import { useNetworkState } from './hooks/useNetworkState';
import { useCities } from './hooks/useCities';
import { CityContext, DEFAULT_CITY } from './context/CityContext';
import { useMapNavigation } from './hooks/useMapNavigation';
import { useScopedNetwork } from './hooks/useScopedNetwork';
import { NavTab, useLiveDemo } from './hooks/useLiveDemo';
import { AppHeader } from './components/layout/AppHeader';
import { AppSidebar, BottomNav } from './components/layout/AppSidebar';
import { SubTabs } from './components/layout/SubTabs';
import { NetworkView } from './components/views/NetworkView';
import { KpiStrip } from './components/layout/KpiStrip';
import { LoadingSkeleton } from './components/layout/LoadingSkeleton';
import { DemoDock } from './components/layout/DemoDock';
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
    changeCity,
  } = useNetworkState();
  const cities = useCities();
  const city = snapshot?.city ?? DEFAULT_CITY;

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [copilotOpen, setCopilotOpen] = useState(false);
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
    city,
    setSnapshot,
    setError,
    setTourOpen,
    setSelectedProposal, setActivePacket, setActiveTab,
    setSelectedZone, setCurrentAreaId, setSelectedFacilityId, setFacilitySearch, setActiveRoute,
    plotTransferRouteFromSnapshot,
  });

  const handleResetNetwork = useCallback(async () => {
    stopLiveDemo();
    await resetSnapshot().then(
      () => {
        setSelectedFacilityId(null);
        setFacilitySearch('');
        setActiveRoute(null);
      },
      () => undefined
    );
  }, [resetSnapshot, stopLiveDemo, setSelectedFacilityId, setFacilitySearch, setActiveRoute]);

  const handleReviewProposalFromRoute = useCallback(
    (proposalId: string) => {
      if (!snapshot) return;
      const found = snapshot.proposals.find((p) => p.id === proposalId);
      if (found) setSelectedProposal(found);
    },
    [snapshot]
  );

  const {
    allowedFacilityIds,
    sidebarFacilities,
    totalTracked,
    atRiskCount,
    expiringSoonCount,
    scopedExpiryRiskValue,
    pendingTransfersCount,
  } = useScopedNetwork({ snapshot, selectedZone, selectedFacilityId, facilitySearch, currentArea });

  const searchProps = {
    totalFacilities: snapshot?.facilities.length ?? 0,
    sidebarFacilities,
    facilitySearch,
    onChangeSearch: setFacilitySearch,
    selectedFacilityId,
    onSelectFacility: setSelectedFacilityId,
    selectedZone,
    onSelectZone: handleSelectZone,
  };

  return (
    <CityContext.Provider value={{ city, cities: cities.length ? cities : [city], changeCity }}>
    <div className="theme-transition relative flex min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[3000] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to main content
      </a>
      <AppSidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        areaId={currentArea.id}
        onChangeArea={handleChangeArea}
        {...searchProps}
      />
      <div className="flex min-w-0 flex-1 flex-col">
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
        areaId={currentArea.id}
        onChangeArea={handleChangeArea}
      />
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-3 sm:px-6 pt-4 pb-24 lg:pb-10 max-w-[1440px] w-full mx-auto space-y-5 focus:outline-none"
        >
          {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

          {loading || !snapshot ? (
            <LoadingSkeleton />
          ) : (
            <>
              {activeTab === 'dashboard' && (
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
                <DashboardView
                  snapshot={snapshot}
                  selectedFacilityId={selectedFacilityId}
                  selectedZone={selectedZone}
                  currentArea={currentArea}
                  facilitySearch={facilitySearch}
                  theme={theme}
                  activeRoute={activeRoute}
                  allowedFacilityIds={allowedFacilityIds}
                  onSelectFacility={setSelectedFacilityId}
                  onSelectZone={handleSelectZone}
                  onChangeArea={handleChangeArea}
                  onChangeSearch={setFacilitySearch}
                  onSetActiveRoute={setActiveRoute}
                  onReviewProposal={handleReviewProposalFromRoute}
                  onViewTransferRoute={handleShowTransferRoute}
                  onSelectProposal={setSelectedProposal}
                  onViewAllDecisions={() => setActiveTab('redistribution')}
                />
                </>
              )}
              {activeTab === 'network' && (
                <NetworkView
                  {...searchProps}
                  crisis={{
                    scenarios: snapshot.scenarios,
                    clinicalSignals: snapshot.clinicalSignals,
                    currentSimDate: snapshot.currentSimDate,
                    onAdvanceDay: handleAdvanceDay,
                    advancingDay,
                    onToggleScenario: handleToggleScenario,
                    onInjectClinicalNote: handleInjectSignal,
                    onToggleSignal: handleToggleSignal,
                    injectingSignal,
                  }}
                />
              )}

              {activeTab !== 'dashboard' && activeTab !== 'network' && (
                <div className="space-y-4">
                  <SubTabs activeTab={activeTab} onSelectTab={setActiveTab} />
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
                </div>
              )}
            </>
          )}
        </main>
      </div>
      <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />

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
            key={city.id}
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
    </CityContext.Provider>
  );
}
