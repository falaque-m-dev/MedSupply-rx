import React from 'react';
import { useCityName } from '../../context/CityContext';
import { Compass, MapPin, Moon, Sparkles, Sun } from 'lucide-react';
import { Zone, NetworkSnapshot } from '../../../shared/types';
import { useLanguage } from '../../hooks/useLanguage';
import { Button } from '../ui/button';
import { AreaSelect } from './AreaSelect';
import { CitySelect } from './CitySelect';
import { PreferencesMenu } from './PreferencesMenu';

interface AppHeaderProps {
  selectedZone: Zone | null;
  selectedFacilityId: string | null;
  snapshot: NetworkSnapshot | null;
  theme: 'light' | 'dark';
  onOpenTour: () => void;
  onToggleTheme: () => void;
  onOpenCopilot: () => void;
  areaId: string;
  onChangeArea: (areaId: string) => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  selectedZone,
  selectedFacilityId,
  snapshot,
  theme,
  onOpenTour,
  onToggleTheme,
  onOpenCopilot,
  areaId,
  onChangeArea,
}) => {
  const { t } = useLanguage();
  const cityName = useCityName();
  const facilityName = selectedFacilityId
    ? snapshot?.facilities.find((f) => f.id === selectedFacilityId)?.name
    : null;

  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 py-2 sm:px-6">
      <div className="flex items-center gap-2 lg:hidden">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <svg viewBox="0 0 36 36" className="size-5" fill="none" aria-hidden="true">
            <path d="M14 4h8v10h10v8H22v10h-8V22H4v-8h10V4z" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          </svg>
        </div>
        <span className="font-display text-base font-bold text-foreground">MedSupply</span>
      </div>

      <div className="ms-auto grid basis-full grid-cols-2 gap-2 sm:basis-auto sm:w-96 lg:hidden">
        <CitySelect />
        <AreaSelect areaId={areaId} onChangeArea={onChangeArea} />
      </div>

      <div className="hidden min-w-0 items-center gap-1.5 text-sm text-muted-foreground lg:flex">
        <MapPin className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">
          {t('zoneActive')} <strong className="font-semibold text-foreground">{selectedZone ?? t('allZones', { city: cityName })}</strong>
          {facilityName ? ` · ${facilityName}` : ` · ${t('liveNetwork', { city: cityName })}`}
        </span>
      </div>

      <div className="flex basis-full items-center justify-end gap-2 sm:basis-auto">
        <PreferencesMenu />
        <Button variant="outline" size="sm" onClick={onOpenTour} aria-label={t('guide')}>
          <Compass aria-hidden="true" />
          <span className="hidden sm:inline">{t('guide')}</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={onToggleTheme}
          aria-label={theme === 'light' ? t('switchToDark') : t('switchToLight')}
        >
          {theme === 'light' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
          <span className="hidden sm:inline">{theme === 'light' ? t('dark') : t('light')}</span>
        </Button>
        <Button size="sm" onClick={onOpenCopilot} aria-label={t('askAssistant')}>
          <Sparkles aria-hidden="true" />
          <span className="hidden sm:inline">{t('askAssistant')}</span>
        </Button>
      </div>
    </header>
  );
};
