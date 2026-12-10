import { Dispatch, SetStateAction, useCallback, useRef, useState } from 'react';
import { CityArea, DecisionProposal, Zone, NetworkSnapshot } from '../../shared/types';
import {
  ComputedRoute,
  computeRoute,
  fetchOsrmRoute,
} from '../utils/geo';
import type { NavTab } from './useLiveDemo';

const NO_AREAS: CityArea[] = [];
const EMPTY_AREA: CityArea = { id: '', label: '', fullAddress: '', zone: '', lat: 0, lng: 0 };

interface UseMapNavigationArgs {
  snapshot: NetworkSnapshot | null;
  setSelectedProposal: Dispatch<SetStateAction<DecisionProposal | null>>;
  setActiveTab: Dispatch<SetStateAction<NavTab>>;
}

export function useMapNavigation({
  snapshot,
  setSelectedProposal,
  setActiveTab,
}: UseMapNavigationArgs) {
  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(null);
  const [selectedZone, setSelectedZone] = useState<Zone | null>(null);
  const [currentAreaId, setCurrentAreaId] = useState<string>('');
  const [syncedCityId, setSyncedCityId] = useState<string | null>(null);
  const areas = snapshot?.city.areas ?? NO_AREAS;
  const [facilitySearch, setFacilitySearch] = useState('');
  const [activeRoute, setActiveRoute] = useState<ComputedRoute | null>(null);

  const routeSeqRef = useRef(0);

  if (snapshot && snapshot.city.id !== syncedCityId) {
    const home = areas.find((a) => a.id === snapshot.city.defaultAreaId) ?? areas[0];
    setSyncedCityId(snapshot.city.id);
    setCurrentAreaId(home?.id ?? '');
    setSelectedZone(home?.zone ?? null);
    setSelectedFacilityId(null);
    setFacilitySearch('');
    setActiveRoute(null);
  }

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
      const computed = computeRoute({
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
      fetchOsrmRoute(computed).then((refined) => {
        if (routeSeqRef.current === seq && refined.isLiveRoadRoute) {
          setActiveRoute(refined);
        }
      });
    },
    [setSelectedProposal, setActiveTab]
  );

  const handleSelectZone = useCallback(
    (zone: Zone | null) => {
      setSelectedZone(zone);
      if (zone) {
        const curr = areas.find((a) => a.id === currentAreaId);
        if (!curr || curr.zone !== zone) {
          const zoneArea = areas.find((a) => a.zone === zone);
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
    [activeRoute, areas, currentAreaId, selectedFacilityId, snapshot]
  );

  const handleChangeArea = useCallback(
    (areaId: string) => {
      setCurrentAreaId(areaId);
      const nextArea = areas.find((a) => a.id === areaId);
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
          const base = computeRoute({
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
          fetchOsrmRoute(base).then((refined) => {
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
    [activeRoute, areas, selectedFacilityId, snapshot]
  );

  const handleShowTransferRoute = useCallback(
    (proposal: DecisionProposal) => {
      if (!snapshot) return;
      plotTransferRouteFromSnapshot(snapshot, proposal);
    },
    [snapshot, plotTransferRouteFromSnapshot]
  );

  const currentArea: CityArea = areas.find((a) => a.id === currentAreaId) ?? areas[0] ?? EMPTY_AREA;

  return {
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
  };
}
