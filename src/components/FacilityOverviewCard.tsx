import React, { useMemo, useRef } from 'react';
import { useCity } from '../context/CityContext';
import { ArrowLeft } from 'lucide-react';
import {
  DecisionProposal,
  Facility,
  ForecastResult,
  Zone,
  RouteEdge,
} from '../../shared/types';
import {
  ComputedRoute,
  SimulatedArea,
  facilityMatchesSearch,
  getMatchingMedicinesForFacility,
} from '../utils/geo';
import { useDirections } from '../hooks/useDirections';
import { FacilityDirectoryList } from './map/FacilityDirectoryList';
import { FacilityStatusList } from './map/FacilityStatusList';
import { MapHeaderControls } from './map/MapHeaderControls';
import { RouteDirectionsPanel } from './map/RouteDirectionsPanel';
import {
  enrichFacilities,
  findActiveTransferEdges,
  findIncomingCrossZoneTransfers,
} from './map/facilityMapData';
import { STATUS_META } from './map/mapConfig';
import { useFacilityMarkers } from './map/useFacilityMarkers';
import { useLeafletMap } from './map/useLeafletMap';

interface FacilityOverviewCardProps {
  facilities: Facility[];
  routes: RouteEdge[];
  forecasts: ForecastResult[];
  proposals: DecisionProposal[];
  selectedFacilityId: string | null;
  selectedZone: Zone | null;
  currentArea: SimulatedArea;
  searchQuery: string;
  theme: 'light' | 'dark';
  activeRoute: ComputedRoute | null;
  onSelectFacility: (id: string | null) => void;
  onSelectZone: (zone: Zone | null) => void;
  onChangeArea: (areaId: string) => void;
  onChangeSearch: (query: string) => void;
  onSetActiveRoute: (route: ComputedRoute | null) => void;
  onReviewProposal?: (proposalId: string) => void;
  onViewTransferRoute?: (proposal: DecisionProposal) => void;
}

export const FacilityOverviewCard: React.FC<FacilityOverviewCardProps> = ({
  facilities,
  routes,
  forecasts,
  proposals,
  selectedFacilityId,
  selectedZone,
  currentArea,
  searchQuery,
  theme,
  activeRoute,
  onSelectFacility,
  onSelectZone,
  onChangeArea,
  onChangeSearch,
  onSetActiveRoute,
  onReviewProposal,
  onViewTransferRoute,
}) => {
  const city = useCity();
  const facilityById = useMemo(
    () => new Map<string, Facility>(facilities.map((f) => [f.id, f])),
    [facilities]
  );

  const enrichedAll = useMemo(
    () => enrichFacilities(facilities, forecasts, currentArea),
    [facilities, forecasts, currentArea]
  );

  const zoneFacilities = useMemo(() => {
    if (!selectedZone) return enrichedAll;
    return enrichedAll.filter((item) => item.facility.zone === selectedZone);
  }, [enrichedAll, selectedZone]);

  const matchedByFacilityId = useMemo(() => {
    const map = new Map<
      string,
      { matchesQuery: boolean; matchedMeds: ForecastResult[] }
    >();
    for (const item of zoneFacilities) {
      map.set(item.facility.id, {
        matchesQuery: facilityMatchesSearch(item.facility, searchQuery, forecasts),
        matchedMeds: getMatchingMedicinesForFacility(
          item.facility.id,
          searchQuery,
          forecasts
        ),
      });
    }
    return map;
  }, [zoneFacilities, searchQuery, forecasts]);

  const matchedRef = useRef(matchedByFacilityId);
  matchedRef.current = matchedByFacilityId;

  const matchingList = useMemo(
    () =>
      zoneFacilities
        .filter((item) => matchedByFacilityId.get(item.facility.id)?.matchesQuery ?? true)
        .map((item) => ({
          ...item,
          matchedMeds: matchedByFacilityId.get(item.facility.id)?.matchedMeds ?? [],
        })),
    [zoneFacilities, matchedByFacilityId]
  );

  const zoneFacilityIds = useMemo(
    () => new Set(zoneFacilities.map((z) => z.facility.id)),
    [zoneFacilities]
  );

  const incomingCrossZoneTransfers = useMemo(
    () => findIncomingCrossZoneTransfers(proposals, selectedZone, facilityById),
    [proposals, selectedZone, facilityById]
  );

  const activeTransferEdges = useMemo(
    () => findActiveTransferEdges(facilities, proposals),
    [facilities, proposals]
  );

  const { getDirections: handleGetDirections, cancel: cancelDirections } = useDirections(
    currentArea,
    onSelectFacility,
    onSetActiveRoute
  );

  const { mapContainerRef, mapInstanceRef, markersLayerRef, handleFitLocalZone } = useLeafletMap({
    theme,
    routes,
    facilityById,
    zoneFacilities,
    zoneFacilityIds,
    activeTransferEdges,
    activeRoute,
    selectedZone,
    currentArea,
  });

  const { hoveredFacilityId, markerMapRef } = useFacilityMarkers({
    markersLayerRef,
    theme,
    zoneFacilities,
    selectedZone,
    selectedFacilityId,
    currentArea,
    activeRoute,
    matchedByFacilityId,
    onSelectFacility,
    onGetDirections: handleGetDirections,
  });

  const inspected =
    zoneFacilities.find((s) => s.facility.id === hoveredFacilityId) ??
    zoneFacilities.find((s) => s.facility.id === selectedFacilityId) ??
    null;

  const handleToggleFacilityZoom = (facility: Facility, currentlySelected: boolean) => {
    const nextSelected = !currentlySelected;
    onSelectFacility(nextSelected ? facility.id : null);
    const map = mapInstanceRef.current;
    if (!map) return;
    if (nextSelected) {
      map.flyTo([facility.lat, facility.lng], Math.max(map.getZoom(), 14.25), {
        duration: 0.65,
        easeLinearity: 0.25,
      });
      markerMapRef.current.get(facility.id)?.openPopup();
    } else {
      markerMapRef.current.get(facility.id)?.closePopup();
      handleFitLocalZone();
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm rounded-xl p-4 flex flex-col justify-between h-full">
      <MapHeaderControls
        facilities={facilities}
        zoneFacilityCount={zoneFacilities.length}
        selectedZone={selectedZone}
        currentArea={currentArea}
        searchQuery={searchQuery}
        selectedFacilityId={selectedFacilityId}
        activeRoute={activeRoute}
        onSelectFacility={onSelectFacility}
        onSelectZone={onSelectZone}
        onChangeArea={onChangeArea}
        onChangeSearch={onChangeSearch}
        onSetActiveRoute={onSetActiveRoute}
        onFitLocalZone={handleFitLocalZone}
      />

      <FacilityStatusList items={zoneFacilities} />

      <div className="mt-2 relative rounded-lg bg-white dark:bg-black/30 border border-slate-200 dark:border-white/10 overflow-hidden">
        <div
          ref={mapContainerRef}
          className="medsupply-leaflet w-full h-[280px] md:h-[400px]"
          aria-label={`Interactive area-isolated ${city.name} hospital Leaflet map`}
        />

        {incomingCrossZoneTransfers.length > 0 && (
          <div className="px-2.5 py-1.5 bg-teal-950/5 dark:bg-white/5 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center gap-1.5">
            {incomingCrossZoneTransfers.slice(0, 2).map((inc) => (
              <button
                key={`${inc.proposal.id}-${inc.fromFacility.id}`}
                type="button"
                onClick={() => {
                  if (onViewTransferRoute) {
                    onViewTransferRoute(inc.proposal);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-emerald-600/30 dark:border-emerald-400/30 text-[10.5px] font-medium text-teal-950 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 transition-colors shadow-xs"
              >
                <ArrowLeft className="w-3 h-3 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span className="truncate max-w-[260px]">
                  Incoming Transfer: {inc.fromFacility.name} ({inc.distanceKm} km ·{' '}
                  {inc.driveMinutes} mins)
                </span>
              </button>
            ))}
          </div>
        )}

        {inspected && (
          <div className="px-3 py-1.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="min-w-0 truncate">
              <span className="font-semibold text-teal-950 dark:text-white">
                {inspected.facility.name}
              </span>
              <span className={`ml-1.5 font-medium ${STATUS_META[inspected.pinStatus].badgeText}`}>
                · {STATUS_META[inspected.pinStatus].label}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono text-[10px] tabular-nums text-teal-900 dark:text-teal-300">
                {inspected.distanceKm} km · {inspected.driveMinutes}m
              </span>
              <button
                type="button"
                onClick={() => handleGetDirections(inspected.facility)}
                className="px-2 py-0.5 rounded-lg bg-teal-700 dark:bg-teal-700 text-white text-[10px] font-medium hover:bg-[#143f39] dark:hover:bg-teal-800 transition-colors whitespace-nowrap"
              >
                Get Directions
              </button>
            </div>
          </div>
        )}
      </div>

      {activeRoute ? (
        <RouteDirectionsPanel
          activeRoute={activeRoute}
          onClose={() => {
            cancelDirections();
            onSetActiveRoute(null);
          }}
          onReviewProposal={onReviewProposal}
        />
      ) : (
        <FacilityDirectoryList
          matchingList={matchingList}
          totalFacilities={facilities.length}
          selectedFacilityId={selectedFacilityId}
          selectedZone={selectedZone}
          searchQuery={searchQuery}
          onToggleFacilityZoom={handleToggleFacilityZoom}
          onGetDirections={handleGetDirections}
          onSelectZone={onSelectZone}
        />
      )}
    </div>
  );
};