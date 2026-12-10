import { useMemo } from 'react';
import { NetworkSnapshot } from '../../shared/types';
import {
  computeRoadDistanceAndDrive,
  facilityMatchesSearch,
  getMatchingMedicinesForFacility,
} from '../utils/geo';

interface ScopeInput {
  snapshot: NetworkSnapshot | null;
  selectedZone: string | null;
  selectedFacilityId: string | null;
  facilitySearch: string;
  currentArea: { lat: number; lng: number };
}

export function useScopedNetwork({
  snapshot,
  selectedZone,
  selectedFacilityId,
  facilitySearch,
  currentArea,
}: ScopeInput) {
  const allowedFacilityIds = useMemo(
    () =>
      snapshot && selectedZone
        ? new Set(snapshot.facilities.filter((f) => f.zone === selectedZone).map((f) => f.id))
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

  const pendingTransfersCount = snapshot
    ? snapshot.proposals.filter(
        (p) =>
          p.status === 'pending' &&
          (!selectedFacilityId || p.targetFacilityId === selectedFacilityId) &&
          (selectedFacilityId || !allowedFacilityIds || allowedFacilityIds.has(p.targetFacilityId))
      ).length
    : 0;

  return {
    allowedFacilityIds,
    sidebarFacilities,
    totalTracked: scopedForecasts.length,
    atRiskCount: scopedForecasts.filter((f) => f.daysUntilStockout <= 7).length,
    expiringSoonCount: scopedForecasts.filter((f) => f.nearExpiryUnits15to45d > 0).length,
    scopedExpiryRiskValue: scopedForecasts.reduce((sum, f) => sum + (f.expiryRiskValue ?? 0), 0),
    pendingTransfersCount,
  };
}
