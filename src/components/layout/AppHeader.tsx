import React from 'react';
import { Compass, MapPin, Menu, Moon, Sparkles, Sun } from 'lucide-react';
import { HyderabadZone, NetworkSnapshot } from '../../../shared/types';
import { useLanguage } from '../../hooks/useLanguage';
import { PreferencesMenu } from './PreferencesMenu';

interface AppHeaderProps {
  selectedZone: HyderabadZone | null;
  selectedFacilityId: string | null;
  snapshot: NetworkSnapshot | null;
  theme: 'light' | 'dark';
  onOpenTour: () => void;
  onToggleTheme: () => void;
  onOpenCopilot: () => void;
  onOpenMenu: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  selectedZone,
  selectedFacilityId,
  snapshot,
  theme,
  onOpenTour,
  onToggleTheme,
  onOpenCopilot,
  onOpenMenu,
}) => {
  const { t } = useLanguage();
  return (
    <header className="bg-white/50 dark:bg-[#0a1a18]/65 backdrop-blur-xl border-b border-white/60 dark:border-white/10 px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open network filters"
        className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/80 dark:bg-white/10 border border-white/80 dark:border-white/15 text-teal-950 dark:text-slate-100"
      >
        <Menu className="w-4 h-4" />
      </button>

      <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/70 dark:bg-white/10 border border-white/80 dark:border-white/15 text-[11px] font-medium text-teal-900 dark:text-slate-200 min-w-0 max-w-full">
        <MapPin className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300 shrink-0" />
        <span className="truncate">
          {t('zoneActive')}{' '}
          <strong className="font-semibold text-teal-950 dark:text-white">
            {selectedZone ?? t('allZones')}
          </strong>
          {selectedFacilityId && snapshot
            ? ` · ${
                snapshot.facilities.find((f) => f.id === selectedFacilityId)?.name ??
                t('selectedHospital')
              }`
            : ` · ${t('liveNetwork')}`}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0 ml-auto">
        <PreferencesMenu />

        <button
          type="button"
          onClick={onOpenTour}
          aria-label={t('guide')}
          className="px-3 py-1.5 text-xs font-medium rounded-full bg-white/75 dark:bg-white/10 border border-white/80 dark:border-white/15 text-teal-950 dark:text-slate-100 hover:bg-white dark:hover:bg-white/20 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5 text-teal-800 dark:text-teal-300" />
          <span className="hidden sm:inline">{t('guide')}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'light' ? t('switchToDark') : t('switchToLight')}
          className="px-3 py-1.5 text-xs font-medium rounded-full bg-white/75 dark:bg-white/10 border border-white/80 dark:border-white/15 text-teal-950 dark:text-slate-100 hover:bg-white dark:hover:bg-white/20 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer"
        >
          {theme === 'light' ? (
            <>
              <Moon className="w-3.5 h-3.5 text-teal-900" />
              <span className="hidden sm:inline">{t('dark')}</span>
            </>
          ) : (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">{t('light')}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenCopilot}
          aria-label={t('askAssistant')}
          className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#0b2824] dark:bg-teal-700 rounded-full hover:bg-[#123d37] dark:hover:bg-teal-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t('askAssistant')}</span>
        </button>
      </div>
    </header>
  );
};
