import { useCallback, useEffect, useRef, useState } from 'react';

export function useTheme() {
  const storedThemeRef = useRef<'light' | 'dark' | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const stored = window.localStorage.getItem('medsupply_theme');
      if (stored === 'light' || stored === 'dark') {
        storedThemeRef.current = stored;
        return stored;
      }
    } catch {
      storedThemeRef.current = null;
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    if (storedThemeRef.current === null) return;
    try {
      window.localStorage.setItem('medsupply_theme', theme);
    } catch {
      return;
    }
  }, [theme]);

  useEffect(() => {
    const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mediaQuery) return;
    const handleChange = (event: MediaQueryListEvent) => {
      if (storedThemeRef.current === null) {
        setTheme(event.matches ? 'dark' : 'light');
      }
    };
    mediaQuery.addEventListener?.('change', handleChange);
    return () => mediaQuery.removeEventListener?.('change', handleChange);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((t) => {
      const next = t === 'light' ? 'dark' : 'light';
      storedThemeRef.current = next;
      return next;
    });
  }, []);

  return { theme, toggleTheme };
}
