import React, { useEffect, useId, useRef, useState } from 'react';
import { Settings2 } from 'lucide-react';
import { LANGS, type Lang } from '../../i18n';
import { useA11yMode } from '../../hooks/useA11yMode';
import { useLanguage } from '../../hooks/useLanguage';

export const PreferencesMenu: React.FC = () => {
  const { lang, setLanguage, t } = useLanguage();
  const { highContrast, largeText, setA11yMode } = useA11yMode();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onPointer = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [open]);

  const control =
    'w-full px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-black/30 border border-teal-950/25 dark:border-white/25 text-teal-950 dark:text-slate-100';

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="px-3 py-1.5 text-xs font-medium rounded-full bg-white/75 dark:bg-white/10 border border-white/80 dark:border-white/15 text-teal-950 dark:text-slate-100 hover:bg-white dark:hover:bg-white/20 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer"
      >
        <Settings2 className="w-3.5 h-3.5 text-teal-800 dark:text-teal-300" aria-hidden="true" />
        <span>{t('preferences')}</span>
      </button>

      {open && (
        <div
          id={panelId}
          role="group"
          aria-label={t('preferences')}
          className="absolute end-0 top-full mt-2 z-50 w-56 p-3 space-y-3 rounded-2xl bg-white dark:bg-[#0d1f1d] border border-teal-950/20 dark:border-white/20 shadow-xl text-teal-950 dark:text-slate-100"
        >
          <label className="block space-y-1 text-xs font-medium">
            <span>{t('language')}</span>
            <select
              value={lang}
              onChange={(e) => setLanguage(e.target.value as Lang)}
              className={control}
            >
              {(Object.keys(LANGS) as Lang[]).map((code) => (
                <option key={code} value={code} lang={code}>
                  {LANGS[code]}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={highContrast}
              onChange={(e) => setA11yMode({ highContrast: e.target.checked, largeText })}
              className="w-4 h-4 accent-teal-700"
            />
            {t('highContrast')}
          </label>

          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={largeText}
              onChange={(e) => setA11yMode({ highContrast, largeText: e.target.checked })}
              className="w-4 h-4 accent-teal-700"
            />
            {t('largeText')}
          </label>
        </div>
      )}
    </div>
  );
};
