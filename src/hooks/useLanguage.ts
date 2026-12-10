import { useCallback, useSyncExternalStore } from 'react';
import { LANGS, translate, type Lang, type MessageKey } from '../i18n';
import { safeGet, safeSet } from '../utils/storage.ts';

const STORAGE_KEY = 'medsupply_lang';
const RTL: ReadonlySet<Lang> = new Set(['ur']);

function readStored(): Lang {
  const stored = safeGet(STORAGE_KEY);
  return stored && stored in LANGS ? (stored as Lang) : 'en';
}

function applyToDocument(lang: Lang) {
  document.documentElement.lang = lang;
  document.documentElement.dir = RTL.has(lang) ? 'rtl' : 'ltr';
}

let current: Lang = readStored();
applyToDocument(current);
const listeners = new Set<() => void>();

export function setLanguage(lang: Lang) {
  current = lang;
  safeSet(STORAGE_KEY, lang);
  applyToDocument(lang);
  listeners.forEach((fn) => fn());
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function useLanguage() {
  const lang = useSyncExternalStore(subscribe, () => current);
  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars),
    [lang]
  );
  return { lang, setLanguage, t };
}
