import { createContext, useContext } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { localizedCityName } from '../i18n/cityNames';
import type { CityId, CityInfo } from '../../shared/types';

export const DEFAULT_CITY: CityInfo = {
  id: 'hyderabad',
  name: 'Hyderabad',
  state: 'Telangana',
  center: { lat: 17.3616, lng: 78.4747 },
  zoom: 13,
  zones: [],
  areas: [],
  defaultAreaId: '',
  facilityCount: 0,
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
export function useCityName(): string {
  const { lang } = useLanguage();
  const city = useCity();
  return localizedCityName(lang, city.id, city.name);
}

export const useCityControls = () => useContext(CityContext);

export const localityOf = (city: string) => city.split(',')[0].trim();
