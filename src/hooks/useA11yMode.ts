import { useSyncExternalStore } from 'react';
import { safeGet, safeSet } from '../utils/storage.ts';

export interface A11yMode {
  highContrast: boolean;
  largeText: boolean;
}

const CONTRAST_KEY = 'medsupply_contrast';
const TEXT_KEY = 'medsupply_text';

function read(key: string, on: string): boolean {
  return safeGet(key) === on;
}

function apply({ highContrast, largeText }: A11yMode) {
  const root = document.documentElement;
  if (highContrast) root.dataset.contrast = 'high';
  else delete root.dataset.contrast;
  if (largeText) root.dataset.text = 'large';
  else delete root.dataset.text;
}

let current: A11yMode = {
  highContrast: read(CONTRAST_KEY, 'high'),
  largeText: read(TEXT_KEY, 'large'),
};
apply(current);
const listeners = new Set<() => void>();

export function setA11yMode(next: A11yMode) {
  current = next;
  safeSet(CONTRAST_KEY, next.highContrast ? 'high' : 'off');
  safeSet(TEXT_KEY, next.largeText ? 'large' : 'off');
  apply(next);
  listeners.forEach((fn) => fn());
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function useA11yMode() {
  const mode = useSyncExternalStore(subscribe, () => current);
  return { ...mode, setA11yMode };
}
