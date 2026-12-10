import React, { Suspense } from 'react';
import { HyderabadZone, NetworkSnapshot } from '../../../shared/types';
import { SimulatedArea } from '../../utils/geo';
import { ForecastChartCard } from '../ForecastChartCard';
import { RecommendationsCard } from '../RecommendationsCard';
import { FacilityOverviewCard } from '../lazyComponents';

type Props<T> = React.ComponentProps<T extends React.ElementType ? T : never>;
type MapProps = Props<typeof FacilityOverviewCard>;
type RecommendationProps = Props<typeof RecommendationsCard>;

interface DashboardViewProps {
  snapshot: NetworkSnapshot;
  selectedFacilityId: string | null;
  selectedZone: HyderabadZone | null;
  currentArea: SimulatedArea;
  facilitySearch: string;
  theme: 'light' | 'dark';
  activeRoute: MapProps['activeRoute'];
  allowedFacilityIds: Set<string> | null;
  onSelectFacility: MapProps['onSelectFacility'];
  onSelectZone: MapProps['onSelectZone'];
  onChangeArea: MapProps['onChangeArea'];
  onChangeSearch: MapProps['onChangeSearch'];
  onSetActiveRoute: MapProps['onSetActiveRoute'];
  onReviewProposal: MapProps['onReviewProposal'];
  onViewTransferRoute: MapProps['onViewTransferRoute'];
  onSelectProposal: RecommendationProps['onSelectProposal'];
  onViewAllDecisions: RecommendationProps['onViewAllDecisions'];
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
  onSelectFacility,
  onSelectZone,
  onChangeArea,
  onChangeSearch,
  onSetActiveRoute,
  onReviewProposal,
  onViewTransferRoute,
  onSelectProposal,
  onViewAllDecisions,
}) => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div
          data-tour-id="tour-forecast-chart"
          className="xl:col-span-7 rounded-xl h-full min-w-0"
        >
          <ForecastChartCard
            forecasts={snapshot.forecasts}
            selectedFacilityId={selectedFacilityId}
            allowedFacilityIds={allowedFacilityIds}
          />
        </div>
        <div
          data-tour-id="tour-network-map"
          className="xl:col-span-12 order-last rounded-xl h-full min-w-0"
        >
          <Suspense
            fallback={
              <div
                aria-hidden="true"
                className="h-full min-h-[360px] rounded-xl bg-white dark:bg-slate-900  border border-slate-200 dark:border-white/10 animate-pulse"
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
          className="xl:col-span-5 rounded-xl h-full min-w-0"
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
    </div>
  );
};
