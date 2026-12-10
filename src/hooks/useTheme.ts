import { useCallback, useEffect, useState } from 'react';
import { safeGet, safeSet } from '../utils/storage';

const KEY = 'medsupply_theme';

export function useTheme() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    safeGet(KEY) === 'dark' ? 'dark' : 'light'
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => {
      const next = t === 'light' ? 'dark' : 'light';
      safeSet(KEY, next);
      return next;
    });
  }, []);

  return { theme, toggleTheme };
}
