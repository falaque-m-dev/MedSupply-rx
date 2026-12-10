import { useRef } from 'react';
import { Facility } from '../../shared/types';
import {
  ComputedHyderabadRoute,
  SimulatedArea,
  computeHyderabadRoute,
  fetchOsrmHyderabadRoute,
} from '../utils/geo';

export function useDirections(
  currentArea: SimulatedArea,
  onSelectFacility: (id: string | null) => void,
  onSetActiveRoute: (route: ComputedHyderabadRoute | null) => void
) {
  const routeReqIdRef = useRef(0);

  const getDirections = (facility: Facility) => {
    onSelectFacility(facility.id);
    const reqId = ++routeReqIdRef.current;
    const baseRoute = computeHyderabadRoute({
      mode: 'directions',
      title: `Directions to ${facility.name}`,
      subtitle: `From ${currentArea.label} · ${facility.city.replace(', Hyderabad', '')}`,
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
    fetchOsrmHyderabadRoute(baseRoute).then((refined) => {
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
