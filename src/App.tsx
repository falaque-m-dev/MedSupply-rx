import { lazy, Suspense, useCallback, useMemo, useRef, useState } from 'react';
import {
  DecisionProposal,
  ExecutionPacket,
  HyderabadZone,
  NetworkSnapshot,
} from '../shared/types';
import {
  ComputedHyderabadRoute,
  SIMULATED_AREAS,
  computeHyderabadRoute,
  computeRoadDistanceAndDrive,
  facilityMatchesSearch,
  fetchOsrmHyderabadRoute,
  getMatchingMedicinesForFacility,
} from './utils/geo';
import { useTheme } from './hooks/useTheme';
import { useNetworkState } from './hooks/useNetworkState';
import { NavTab, useLiveDemo } from './hooks/useLiveDemo';
import { CrisisSimulatorBar } from './components/CrisisSimulatorBar';
import { ForecastChartCard } from './components/ForecastChartCard';
import { RecommendationsCard } from './components/RecommendationsCard';
import { AppSidebar } from './components/layout/AppSidebar';
import { AppHeader } from './components/layout/AppHeader';
import { KpiStrip } from './components/layout/KpiStrip';
import { DemoDock } from './components/layout/DemoDock';

const FacilityOverviewCard = lazy(() =>
  import('./components/FacilityOverviewCard').then((module) => ({
    default: module.FacilityOverviewCard,
  }))
);
const InventoryLedger = lazy(() =>
  import('./components/InventoryLedger').then((module) => ({
    default: module.InventoryLedger,
  }))
);
const AgentDecisionQueue = lazy(() =>
  import('./components/AgentDecisionQueue').then((module) => ({
    default: module.AgentDecisionQueue,
  }))
);
const ExecutionPacketsView = lazy(() =>
  import('./components/ExecutionPacketsView').then((module) => ({
    default: module.ExecutionPacketsView,
  }))
);
const ActionDetailModal = lazy(() =>
  import('./components/ActionDetailModal').then((module) => ({
    default: module.ActionDetailModal,
  }))
);
const ExecutionPacketModal = lazy(() =>
  import('./components/ExecutionPacketModal').then((module) => ({
    default: module.ExecutionPacketModal,
  }))
);
const SupplyCopilotDrawer = lazy(() =>
  import('./components/SupplyCopilotDrawer').then((module) => ({
    default: module.SupplyCopilotDrawer,
  }))
);
const GuidedTourModal = lazy(() =>
  import('./components/GuidedTourModal').then((module) => ({
    default: module.GuidedTourModal,
  }))
);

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
  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(null);
  const [selectedZone, setSelectedZone] = useState<HyderabadZone | null>(
    'Charminar & Old City'
  );
  const [currentAreaId, setCurrentAreaId] = useState<string>('charminar');
  const [facilitySearch, setFacilitySearch] = useState('');
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [activePacket, setActivePacket] = useState<ExecutionPacket | null>(null);
  const [selectedProposal, setSelectedProposal] = useState<DecisionProposal | null>(null);
  const [activeRoute, setActiveRoute] = useState<ComputedHyderabadRoute | null>(null);
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('medsupply_tour_completed_v1') !== '1';
    } catch {
      return true;
    }
  });

  const routeSeqRef = useRef(0);

  const handleCloseTour = useCallback(() => {
    setTourOpen(false);
    try {
      window.localStorage.setItem('medsupply_tour_completed_v1', '1');
    } catch {
      return;
    }
  }, []);

  const plotTransferRouteFromSnapshot = useCallback(
    (snap: NetworkSnapshot, proposal: DecisionProposal) => {
      const transferOpt = proposal.options.find(
        (o) => o.kind === 'inter_facility_transfer' && o.feasible && o.legs && o.legs.length > 0
      );
      const leg = transferOpt?.legs?.[0];
      const targetFac = snap.facilities.find((f) => f.id === proposal.targetFacilityId);
      const fromFac = leg
        ? snap.facilities.find((f) => f.id === leg.fromFacilityId)
        : undefined;

      if (!targetFac || !fromFac || !leg) {
        setSelectedProposal(proposal);
        return;
      }

      const intermediateStops = leg.routePathNames
        .slice(1, -1)
        .map((name) => snap.facilities.find((f) => f.name === name))
        .filter((f): f is NonNullable<typeof f> => Boolean(f))
        .map((f) => ({
          label: f.name,
          fullAddress: f.fullAddress,
          zone: f.zone,
          lat: f.lat,
          lng: f.lng,
        }));

      const totalQty =
        transferOpt?.legs?.reduce((s, l) => s + l.quantity, 0) ?? leg.quantity;

      const seq = ++routeSeqRef.current;
      const computed = computeHyderabadRoute({
        mode: 'transfer',
        title: `Transfer: ${fromFac.name} → ${targetFac.name}`,
        subtitle: `Move ${totalQty}u of ${proposal.medicineName} (Cold-chain courier)`,
        origin: {
          label: fromFac.name,
          fullAddress: fromFac.fullAddress,
          zone: fromFac.zone,
          lat: fromFac.lat,
          lng: fromFac.lng,
        },
        destination: {
          label: targetFac.name,
          fullAddress: targetFac.fullAddress,
          zone: targetFac.zone,
          lat: targetFac.lat,
          lng: targetFac.lng,
        },
        intermediateStops,
        proposalId: proposal.id,
      });

      setSelectedProposal(null);
      setActiveTab('dashboard');
      setSelectedZone(targetFac.zone);
      setSelectedFacilityId(targetFac.id);
      setActiveRoute(computed);
      fetchOsrmHyderabadRoute(computed).then((refined) => {
        if (routeSeqRef.current === seq && refined.isLiveRoadRoute) {
          setActiveRoute(refined);
        }
      });
    },
    []
  );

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
  }, [resetSnapshot, stopLiveDemo]);

  const handleSelectZone = useCallback(
    (zone: HyderabadZone | null) => {
      setSelectedZone(zone);
      if (zone) {
        const curr = SIMULATED_AREAS.find((a) => a.id === currentAreaId);
        if (!curr || curr.zone !== zone) {
          const zoneArea = SIMULATED_AREAS.find((a) => a.zone === zone);
          if (zoneArea) setCurrentAreaId(zoneArea.id);
        }
        if (selectedFacilityId && snapshot) {
          const fac = snapshot.facilities.find((f) => f.id === selectedFacilityId);
          if (fac && fac.zone !== zone) {
            setSelectedFacilityId(null);
          }
        }
        if (activeRoute && activeRoute.destination.zone !== zone) {
          setActiveRoute(null);
        }
      }
    },
    [activeRoute, currentAreaId, selectedFacilityId, snapshot]
  );

  const handleChangeArea = useCallback(
    (areaId: string) => {
      setCurrentAreaId(areaId);
      const nextArea = SIMULATED_AREAS.find((a) => a.id === areaId);
      if (!nextArea) return;

      setSelectedZone(nextArea.zone);
      if (selectedFacilityId && snapshot) {
        const fac = snapshot.facilities.find((f) => f.id === selectedFacilityId);
        if (fac && fac.zone !== nextArea.zone) {
          setSelectedFacilityId(null);
        }
      }

      if (activeRoute) {
        if (
          activeRoute.mode === 'directions' &&
          activeRoute.destination.zone === nextArea.zone
        ) {
          const seq = ++routeSeqRef.current;
          const base = computeHyderabadRoute({
            mode: 'directions',
            title: activeRoute.title,
            subtitle: `From ${nextArea.label} · ${activeRoute.destination.zone.split(' & ')[0]}`,
            origin: {
              label: nextArea.label,
              fullAddress: nextArea.fullAddress,
              zone: nextArea.zone,
              lat: nextArea.lat,
              lng: nextArea.lng,
            },
            destination: activeRoute.destination,
          });
          setActiveRoute(base);
          fetchOsrmHyderabadRoute(base).then((refined) => {
            if (routeSeqRef.current === seq && refined.isLiveRoadRoute) {
              setActiveRoute(refined);
            }
          });
        } else {
          routeSeqRef.current++;
          setActiveRoute(null);
        }
      }
    },
    [activeRoute, selectedFacilityId, snapshot]
  );

  const handleShowTransferRoute = useCallback(
    (proposal: DecisionProposal) => {
      if (!snapshot) return;
      plotTransferRouteFromSnapshot(snapshot, proposal);
    },
    [snapshot, plotTransferRouteFromSnapshot]
  );

  const handleReviewProposalFromRoute = useCallback(
    (proposalId: string) => {
      if (!snapshot) return;
      const found = snapshot.proposals.find((p) => p.id === proposalId);
      if (found) setSelectedProposal(found);
    },
    [snapshot]
  );

  const handleSelectProposal = useCallback((prop: DecisionProposal) => {
    setSelectedProposal(prop);
  }, []);

  const handleViewAllDecisions = useCallback(() => {
    setActiveTab('redistribution');
  }, []);

  const currentArea =
    SIMULATED_AREAS.find((a) => a.id === currentAreaId) ?? SIMULATED_AREAS[0];

  const allowedFacilityIds = useMemo(
    () =>
      snapshot && selectedZone
        ? new Set(
            snapshot.facilities
              .filter((f) => f.zone === selectedZone)
              .map((f) => f.id)
          )
        : null,
    [snapshot, selectedZone]
  );

  const sidebarFacilities = useMemo(
    () =>
      snapshot
        ? snapshot.facilities
            .filter((fac) => {
              if (selectedZone && fac.zone !== selectedZone) return false;
              return facilityMatchesSearch(fac, facilitySearch, snapshot.forecasts);
            })
            .map((fac) => {
              const { distanceKm, driveMinutes } = computeRoadDistanceAndDrive(
                currentArea.lat,
                currentArea.lng,
                fac.lat,
                fac.lng
              );
              const matchedMeds = getMatchingMedicinesForFacility(
                fac.id,
                facilitySearch,
                snapshot.forecasts
              );
              return { fac, distanceKm, driveMinutes, matchedMeds };
            })
            .sort((a, b) => a.distanceKm - b.distanceKm)
        : [],
    [snapshot, selectedZone, facilitySearch, currentArea]
  );

  const scopedForecasts = snapshot
    ? selectedFacilityId
      ? snapshot.forecasts.filter((f) => f.facilityId === selectedFacilityId)
      : allowedFacilityIds
        ? snapshot.forecasts.filter((f) => allowedFacilityIds.has(f.facilityId))
        : snapshot.forecasts
    : [];
  const totalTracked = scopedForecasts.length;
  const atRiskCount = scopedForecasts.filter((f) => f.daysUntilStockout <= 7).length;
  const expiringSoonCount = scopedForecasts.filter(
    (f) => f.nearExpiryUnits15to45d > 0
  ).length;
  const scopedExpiryRiskValue = scopedForecasts.reduce(
    (sum, f) => sum + (f.expiryRiskValue ?? 0),
    0
  );
  const pendingTransfersCount = snapshot
    ? snapshot.proposals.filter(
        (p) =>
          p.status === 'pending' &&
          (!selectedFacilityId || p.targetFacilityId === selectedFacilityId) &&
          (selectedFacilityId ||
            !allowedFacilityIds ||
            allowedFacilityIds.has(p.targetFacilityId))
      ).length
    : 0;

  return (
    <div className="theme-transition relative min-h-screen flex overflow-x-hidden bg-[#c5d4d0] dark:bg-[#071312] text-teal-950 dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[3000] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#0b2824] focus:text-white focus:text-sm focus:font-medium"
      >
        Skip to main content
      </a>

      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-0 overflow-hidden"
      >
        <div className="absolute -top-36 -left-24 w-[520px] h-[520px] rounded-full bg-[#5a827d]/60 dark:bg-[#11423c]/60 blur-[110px]" />
        <div className="absolute top-1/4 right-0 w-[560px] h-[560px] rounded-full bg-[#eaf2ef]/75 dark:bg-[#0d332f]/55 blur-[120px]" />
        <div className="absolute -bottom-32 left-1/3 w-[600px] h-[520px] rounded-full bg-[#3f6460]/45 dark:bg-[#153b36]/55 blur-[130px]" />
      </div>

      <AppSidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        snapshot={snapshot}
        sidebarFacilities={sidebarFacilities}
        currentArea={currentArea}
        onChangeArea={handleChangeArea}
        facilitySearch={facilitySearch}
        onChangeSearch={setFacilitySearch}
        selectedFacilityId={selectedFacilityId}
        onSelectFacility={setSelectedFacilityId}
        selectedZone={selectedZone}
        onSelectZone={handleSelectZone}
      />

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
        />

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-6 pt-4 pb-20 max-w-[1440px] w-full mx-auto space-y-5 focus:outline-none"
        >
          {error && (
            <div
              role="alert"
              aria-live="polite"
              className="p-3.5 bg-rose-50/90 dark:bg-rose-950/70 backdrop-blur-md border border-rose-200 dark:border-rose-800 rounded-2xl text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                className="font-medium underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {loading || !snapshot ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-24 bg-white/60 dark:bg-[#0d1f1d]/60 backdrop-blur-xl border border-white/70 dark:border-white/10 rounded-3xl animate-pulse"
                />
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
                <div className="space-y-6">
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                    <div
                      data-tour-id="tour-forecast-chart"
                      className="xl:col-span-4 rounded-3xl h-full min-w-0"
                    >
                      <ForecastChartCard
                        forecasts={snapshot.forecasts}
                        selectedFacilityId={selectedFacilityId}
                        allowedFacilityIds={allowedFacilityIds}
                      />
                    </div>
                    <div
                      data-tour-id="tour-network-map"
                      className="xl:col-span-4 rounded-3xl h-full min-w-0"
                    >
                      <Suspense
                        fallback={
                          <div
                            aria-hidden="true"
                            className="h-full min-h-[360px] rounded-3xl bg-white/60 dark:bg-[#0d1f1d]/60 backdrop-blur-xl border border-white/70 dark:border-white/10 animate-pulse"
                          />
                        }
                      >
                        <FacilityOverviewCard
                          facilities={snapshot.facilities}
                          routes={snapshot.routes}
                          forecasts={snapshot.forecasts}
                          proposals={snapshot.proposals}
                          selectedFacilityId={selectedFacilityId}
                          selectedZone={selectedZone}
                          currentArea={currentArea}
                          searchQuery={facilitySearch}
                          theme={theme}
                          activeRoute={activeRoute}
                          onSelectFacility={setSelectedFacilityId}
                          onSelectZone={handleSelectZone}
                          onChangeArea={handleChangeArea}
                          onChangeSearch={setFacilitySearch}
                          onSetActiveRoute={setActiveRoute}
                          onReviewProposal={handleReviewProposalFromRoute}
                          onViewTransferRoute={handleShowTransferRoute}
                        />
                      </Suspense>
                    </div>
                    <div
                      data-tour-id="tour-recommendations"
                      className="xl:col-span-4 rounded-3xl h-full min-w-0"
                    >
                      <RecommendationsCard
                        proposals={snapshot.proposals}
                        scenarios={snapshot.scenarios}
                        clinicalSignals={snapshot.clinicalSignals}
                        selectedFacilityId={selectedFacilityId}
                        allowedFacilityIds={allowedFacilityIds}
                        onSelectProposal={handleSelectProposal}
                        onViewTransferRoute={handleShowTransferRoute}
                        onViewAllDecisions={handleViewAllDecisions}
                      />
                    </div>
                  </div>

                  <CrisisSimulatorBar
                    scenarios={snapshot.scenarios}
                    clinicalSignals={snapshot.clinicalSignals}
                    currentSimDate={snapshot.currentSimDate}
                    onAdvanceDay={handleAdvanceDay}
                    advancingDay={advancingDay}
                    onToggleScenario={handleToggleScenario}
                    onInjectClinicalNote={handleInjectSignal}
                    onToggleSignal={handleToggleSignal}
                    injectingSignal={injectingSignal}
                  />
                </div>
              )}

              {activeTab !== 'dashboard' && (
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
                      onSelectZone={handleSelectZone}
                      allowedFacilityIds={allowedFacilityIds}
                      mode={activeTab}
                      onVerifyBatch={handleVerifyBatch}
                      onAdjustStock={handleAdjustStock}
                      onImportCsv={handleImportInventoryCsv}
                      onQuarantineBatch={handleQuarantineBatch}
                    />
                  )}

                  {(activeTab === 'redistribution' || activeTab === 'procurement') && (
                    <AgentDecisionQueue
                      proposals={snapshot.proposals}
                      selectedFacilityId={selectedFacilityId}
                      allowedFacilityIds={allowedFacilityIds}
                      filterMode={activeTab === 'procurement' ? 'procurement' : 'all'}
                      onApprove={handleApproveProposal}
                      onReject={handleRejectProposal}
                      onRequestAIExplanation={handleRequestAIExplanation}
                      onOpenPacket={(pkt) => setActivePacket(pkt)}
                      onShowRouteOnMap={handleShowTransferRoute}
                    />
                  )}

                  {activeTab === 'reports' && (
                    <ExecutionPacketsView
                      packets={snapshot.executedPackets}
                      auditLog={snapshot.auditLog}
                      kpis={snapshot.kpis}
                      onInspectPacket={(pkt) => setActivePacket(pkt)}
                    />
                  )}
                </Suspense>
              )}
            </>
          )}
        </main>
      </div>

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
