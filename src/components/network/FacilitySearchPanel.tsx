import React from 'react';
import { Search, X } from 'lucide-react';
import { Facility, ForecastResult, Zone } from '../../../shared/types';
import { localityOf } from '../../context/CityContext';
import { useLanguage } from '../../hooks/useLanguage';
import { cn } from '@/lib/utils';

export interface SidebarFacilityItem {
  fac: Facility;
  distanceKm: number;
  driveMinutes: number;
  matchedMeds: ForecastResult[];
}

export interface FacilitySearchPanelProps {
  totalFacilities: number;
  sidebarFacilities: SidebarFacilityItem[];
  facilitySearch: string;
  onChangeSearch: (q: string) => void;
  selectedFacilityId: string | null;
  onSelectFacility: (id: string | null) => void;
  selectedZone: Zone | null;
  onSelectZone: (zone: Zone | null) => void;
  compact?: boolean;
}

export const FacilitySearchPanel: React.FC<FacilitySearchPanelProps> = ({
  totalFacilities,
  sidebarFacilities,
  facilitySearch,
  onChangeSearch,
  selectedFacilityId,
  onSelectFacility,
  selectedZone,
  onSelectZone,
  compact = false,
}) => {
  const { t } = useLanguage();
  const rowClass = (active: boolean) =>
    cn(
      'w-full cursor-pointer rounded-md px-3 py-2 text-start text-sm transition-colors',
      active ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground hover:bg-muted'
    );

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          type="text"
          value={facilitySearch}
          onChange={(e) => onChangeSearch(e.target.value)}
          aria-label={t('searchLabel')}
          placeholder={t('searchPlaceholder')}
          className="h-full min-h-10 w-full rounded-lg border border-border bg-card ps-9 pe-9 text-sm text-foreground placeholder:text-muted-foreground"
        />
        {facilitySearch && (
          <button
            type="button"
            aria-label={t('clearSearch')}
            onClick={() => onChangeSearch('')}
            className="absolute end-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <div className={cn('grid gap-1', compact ? 'max-h-64 overflow-y-auto pe-1' : 'sm:grid-cols-2')}>
        <button type="button" onClick={() => onSelectFacility(null)} className={rowClass(selectedFacilityId === null)}>
          {selectedZone ? t('allIn', { zone: selectedZone }) : t('allFacilities', { n: totalFacilities })}
        </button>
        {sidebarFacilities.map(({ fac, distanceKm, driveMinutes, matchedMeds }) => (
          <button
            key={fac.id}
            type="button"
            onClick={() => onSelectFacility(selectedFacilityId === fac.id ? null : fac.id)}
            className={rowClass(selectedFacilityId === fac.id)}
          >
            <div className="truncate">{fac.name}</div>
            <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="truncate">
                {localityOf(fac.city)}
                {matchedMeds.length > 0 ? ` · ${matchedMeds[0].medicineName}: ${matchedMeds[0].currentStock}u` : ''}
              </span>
              <span className="shrink-0 font-mono text-primary">
                {distanceKm}km · {driveMinutes}m
              </span>
            </div>
          </button>
        ))}
      </div>

      {sidebarFacilities.length === 0 && (
        <div className="space-y-1.5 text-sm text-muted-foreground">
          <div>{selectedZone ? t('noHospitalsIn', { zone: selectedZone.split(' & ')[0] }) : t('noHospitals')}</div>
          {selectedZone && facilitySearch.trim() && (
            <button type="button" onClick={() => onSelectZone(null)} className="font-medium text-primary hover:underline">
              {t('searchAll', { n: totalFacilities })}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
