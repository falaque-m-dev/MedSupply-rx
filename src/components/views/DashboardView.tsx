import React, { Suspense } from 'react';
import { HyderabadZone, NetworkSnapshot } from '../../../shared/types';
import { SimulatedArea } from '../../utils/geo';
import { CrisisSimulatorBar } from '../CrisisSimulatorBar';
import { ForecastChartCard } from '../ForecastChartCard';
import { RecommendationsCard } from '../RecommendationsCard';
import { FacilityOverviewCard } from '../lazyComponents';

type Props<T> = React.ComponentProps<T extends React.ElementType ? T : never>;
type MapProps = Props<typeof FacilityOverviewCard>;
type RecommendationProps = Props<typeof RecommendationsCard>;
type CrisisProps = Props<typeof CrisisSimulatorBar>;

interface DashboardViewProps {
  snapshot: NetworkSnapshot;
  selectedFacilityId: string | null;
  selectedZone: HyderabadZone | null;
  currentArea: SimulatedArea;
  facilitySearch: string;
  theme: 'light' | 'dark';
  activeRoute: MapProps['activeRoute'];
  allowedFacilityIds: Set<string> | null;
  advancingDay: CrisisProps['advancingDay'];
  injectingSignal: CrisisProps['injectingSignal'];
  onSelectFacility: MapProps['onSelectFacility'];
  onSelectZone: MapProps['onSelectZone'];
  onChangeArea: MapProps['onChangeArea'];
  onChangeSearch: MapProps['onChangeSearch'];
  onSetActiveRoute: MapProps['onSetActiveRoute'];
  onReviewProposal: MapProps['onReviewProposal'];
  onViewTransferRoute: MapProps['onViewTransferRoute'];
  onSelectProposal: RecommendationProps['onSelectProposal'];
  onViewAllDecisions: RecommendationProps['onViewAllDecisions'];
  onAdvanceDay: CrisisProps['onAdvanceDay'];
  onToggleScenario: CrisisProps['onToggleScenario'];
  onInjectClinicalNote: CrisisProps['onInjectClinicalNote'];
  onToggleSignal: CrisisProps['onToggleSignal'];
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  snapshot,
  selectedFacilityId,
  selectedZone,
  currentArea,
  facilitySearch,
  theme,
  activeRoute,
  allowedFacilityIds,
  advancingDay,
  injectingSignal,
  onSelectFacility,
  onSelectZone,
  onChangeArea,
  onChangeSearch,
  onSetActiveRoute,
  onReviewProposal,
  onViewTransferRoute,
  onSelectProposal,
  onViewAllDecisions,
  onAdvanceDay,
  onToggleScenario,
  onInjectClinicalNote,
  onToggleSignal,
}) => {
  return (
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
              onSelectFacility={onSelectFacility}
              onSelectZone={onSelectZone}
              onChangeArea={onChangeArea}
              onChangeSearch={onChangeSearch}
              onSetActiveRoute={onSetActiveRoute}
              onReviewProposal={onReviewProposal}
              onViewTransferRoute={onViewTransferRoute}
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
            onSelectProposal={onSelectProposal}
            onViewTransferRoute={onViewTransferRoute}
            onViewAllDecisions={onViewAllDecisions}
          />
        </div>
      </div>

      <CrisisSimulatorBar
        scenarios={snapshot.scenarios}
        clinicalSignals={snapshot.clinicalSignals}
        currentSimDate={snapshot.currentSimDate}
        onAdvanceDay={onAdvanceDay}
        advancingDay={advancingDay}
        onToggleScenario={onToggleScenario}
        onInjectClinicalNote={onInjectClinicalNote}
        onToggleSignal={onToggleSignal}
        injectingSignal={injectingSignal}
      />
    </div>
  );
};
