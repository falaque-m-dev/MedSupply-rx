import React from 'react';
import { Navigation, Search, X } from 'lucide-react';
import { Facility, ForecastResult, HyderabadZone } from '../../../shared/types';
import { useLanguage } from '../../hooks/useLanguage';
import { SIMULATED_AREAS, SimulatedArea } from '../../utils/geo';
import { GlassSelect } from '../GlassSelect';
import { CrisisSimulatorBar } from '../CrisisSimulatorBar';
import { Card } from '../ui/card';

export interface SidebarFacilityItem {
  fac: Facility;
  distanceKm: number;
  driveMinutes: number;
  matchedMeds: ForecastResult[];
}

type CrisisProps = React.ComponentProps<typeof CrisisSimulatorBar>;

interface NetworkViewProps {
  totalFacilities: number;
  sidebarFacilities: SidebarFacilityItem[];
  currentArea: SimulatedArea;
  onChangeArea: (areaId: string) => void;
  facilitySearch: string;
  onChangeSearch: (q: string) => void;
  selectedFacilityId: string | null;
  onSelectFacility: (id: string | null) => void;
  selectedZone: HyderabadZone | null;
  onSelectZone: (zone: HyderabadZone | null) => void;
  crisis: CrisisProps;
}

export const NetworkView: React.FC<NetworkViewProps> = ({
  totalFacilities,
  sidebarFacilities,
  currentArea,
  onChangeArea,
  facilitySearch,
  onChangeSearch,
  selectedFacilityId,
  onSelectFacility,
  selectedZone,
  onSelectZone,
  crisis,
}) => {
  const { t } = useLanguage();
  const rowClass = (active: boolean) =>
    `w-full text-start px-3 py-2 rounded-md text-sm transition-colors cursor-pointer ${
      active ? 'bg-muted text-foreground font-semibold' : 'text-muted-foreground hover:bg-muted'
    }`;

  return (
    <div className="space-y-6">
      <Card className="space-y-3 p-4 sm:p-5">
        <div className="flex items-center justify-between text-sm font-semibold text-foreground">
          <h2>{t('network')}</h2>
          <span className="font-mono text-xs text-muted-foreground">
            {sidebarFacilities.length}/{totalFacilities}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <GlassSelect
              ariaLabel={t('simulateArea')}
              value={currentArea.id}
              onChange={onChangeArea}
              icon={<Navigation className="size-4 text-primary" />}
              buttonClassName="py-2 text-sm rounded-lg"
              options={SIMULATED_AREAS.map((area) => ({
                value: area.id,
                label: area.label,
                buttonLabel: t('myArea', { area: area.label }),
                sublabel: area.zone,
              }))}
            />
          </div>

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
        </div>

        <div className="grid gap-1 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onSelectFacility(null)}
            className={rowClass(selectedFacilityId === null)}
          >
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
                  {fac.city.replace(', Hyderabad', '')}
                  {matchedMeds.length > 0 ? ` · ${matchedMeds[0].currentStock}u` : ''}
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
            <div>
              {selectedZone ? t('noHospitalsIn', { zone: selectedZone.split(' & ')[0] }) : t('noHospitals')}
            </div>
            {selectedZone && facilitySearch.trim() && (
              <button
                type="button"
                onClick={() => onSelectZone(null)}
                className="font-medium text-primary hover:underline"
              >
                {t('searchAll', { n: totalFacilities })}
              </button>
            )}
          </div>
        )}
      </Card>

      <CrisisSimulatorBar {...crisis} />
    </div>
  );
};
