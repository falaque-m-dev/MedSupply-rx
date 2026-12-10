import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTheme } from '../hooks/useTheme';

type Listener = (event: MediaQueryListEvent) => void;

function mockOsScheme(dark: boolean) {
  const listeners = new Set<Listener>();
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation(() => ({
      matches: dark,
      addEventListener: (_: string, fn: Listener) => listeners.add(fn),
      removeEventListener: (_: string, fn: Listener) => listeners.delete(fn),
    })),
  });
  return (nextDark: boolean) => listeners.forEach((fn) => fn({ matches: nextDark } as MediaQueryListEvent));
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.classList.remove('dark');
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useTheme', () => {
  it('starts from the OS preference when nothing is stored', () => {
    mockOsScheme(true);
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('prefers a stored choice over the OS preference', () => {
    mockOsScheme(true);
    window.localStorage.setItem('medsupply_theme', 'light');
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('ignores an invalid stored value', () => {
    mockOsScheme(false);
    window.localStorage.setItem('medsupply_theme', 'purple');
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('light');
  });

  it('follows OS changes until the user chooses a theme explicitly', () => {
    const changeOs = mockOsScheme(false);
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('light');

    act(() => changeOs(true));
    expect(result.current.theme).toBe('dark');
    expect(window.localStorage.getItem('medsupply_theme')).toBeNull();

    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe('light');
    expect(window.localStorage.getItem('medsupply_theme')).toBe('light');

    act(() => changeOs(true));
    expect(result.current.theme).toBe('light');
  });

  it('toggles the dark class on the document element', () => {
    mockOsScheme(false);
    const { result } = renderHook(() => useTheme());

    act(() => result.current.toggleTheme());
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    act(() => result.current.toggleTheme());
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('stops listening to the OS when unmounted', () => {
    const changeOs = mockOsScheme(false);
    const { result, unmount } = renderHook(() => useTheme());
    unmount();
    changeOs(true);
    expect(result.current.theme).toBe('light');
  });
});
