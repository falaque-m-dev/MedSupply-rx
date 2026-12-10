import { useCallback, useState } from 'react';
import { safeGet, safeSet } from '../utils/storage';

const KEY = 'medsupply_tour_completed_v1';

export function useTour() {
  const [tourOpen, setTourOpen] = useState<boolean>(() => safeGet(KEY) !== '1');
  const handleCloseTour = useCallback(() => {
    setTourOpen(false);
    safeSet(KEY, '1');
  }, []);
  return { tourOpen, setTourOpen, handleCloseTour };
}
