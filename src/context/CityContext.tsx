import { createContext, useContext } from 'react';
import type { CityId, CityInfo } from '../../shared/types';
import { HYDERABAD_ZONES, SIMULATED_AREAS } from '../utils/geo';

export const DEFAULT_CITY: CityInfo = {
  id: 'hyderabad',
  name: 'Hyderabad',
  state: 'Telangana',
  center: { lat: 17.3616, lng: 78.4747 },
  zoom: 13,
  zones: HYDERABAD_ZONES,
  areas: SIMULATED_AREAS,
  defaultAreaId: 'charminar',
  facilityCount: 19,
};

interface CityContextValue {
  city: CityInfo;
  cities: CityInfo[];
  changeCity: (id: CityId) => void;
}

export const CityContext = createContext<CityContextValue>({
  city: DEFAULT_CITY,
  cities: [DEFAULT_CITY],
  changeCity: () => undefined,
});

export const useCity = () => useContext(CityContext).city;
export const useCityControls = () => useContext(CityContext);

export const localityOf = (city: string) => city.split(',')[0].trim();
