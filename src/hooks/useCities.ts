import { useEffect, useState } from 'react';
import type { CityInfo } from '../../shared/types';
import { apiJson } from '../utils/api';

export function useCities(): CityInfo[] {
  const [cities, setCities] = useState<CityInfo[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    apiJson<CityInfo[]>('/api/cities', { signal: controller.signal })
      .then(setCities)
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  return cities;
}
