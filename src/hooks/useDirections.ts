import { useRef } from 'react';
import { localityOf } from '../context/CityContext';
import { Facility } from '../../shared/types';
import {
  ComputedRoute,
  SimulatedArea,
  computeRoute,
  fetchOsrmRoute,
} from '../utils/geo';

export function useDirections(
  currentArea: SimulatedArea,
  onSelectFacility: (id: string | null) => void,
  onSetActiveRoute: (route: ComputedRoute | null) => void
) {
  const routeReqIdRef = useRef(0);

  const getDirections = (facility: Facility) => {
    onSelectFacility(facility.id);
    const reqId = ++routeReqIdRef.current;
    const baseRoute = computeRoute({
      mode: 'directions',
      title: `Directions to ${facility.name}`,
      subtitle: `From ${currentArea.label} · ${localityOf(facility.city)}`,
      origin: {
        label: currentArea.label,
        fullAddress: currentArea.fullAddress,
        zone: currentArea.zone,
        lat: currentArea.lat,
        lng: currentArea.lng,
      },
      destination: {
        label: facility.name,
        fullAddress: facility.fullAddress,
        zone: facility.zone,
        lat: facility.lat,
        lng: facility.lng,
      },
    });
    onSetActiveRoute(baseRoute);
    fetchOsrmRoute(baseRoute).then((refined) => {
      if (routeReqIdRef.current === reqId && refined.isLiveRoadRoute) {
        onSetActiveRoute(refined);
      }
    });
  };

  const cancel = () => {
    routeReqIdRef.current++;
  };

  return { getDirections, cancel };
}
