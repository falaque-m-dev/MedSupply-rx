import { Dispatch, SetStateAction, useCallback, useRef, useState } from 'react';
import { DecisionProposal, HyderabadZone, NetworkSnapshot } from '../../shared/types';
import {
  ComputedHyderabadRoute,
  SIMULATED_AREAS,
  computeHyderabadRoute,
  fetchOsrmHyderabadRoute,
} from '../utils/geo';
import type { NavTab } from './useLiveDemo';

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
  const [selectedZone, setSelectedZone] = useState<HyderabadZone | null>(
    'Charminar & Old City'
  );
  const [currentAreaId, setCurrentAreaId] = useState<string>('charminar');
  const [facilitySearch, setFacilitySearch] = useState('');
  const [activeRoute, setActiveRoute] = useState<ComputedHyderabadRoute | null>(null);

  const routeSeqRef = useRef(0);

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
    [setSelectedProposal, setActiveTab]
  );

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

  const currentArea =
    SIMULATED_AREAS.find((a) => a.id === currentAreaId) ?? SIMULATED_AREAS[0];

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
