import React from 'react';
import { MapPin, Navigation, Search, X } from 'lucide-react';
import { Facility, HyderabadZone } from '../../../shared/types';
import {
  ComputedHyderabadRoute,
  HYDERABAD_ZONES,
  SIMULATED_AREAS,
  SimulatedArea,
} from '../../utils/geo';
import { GlassSelect } from '../GlassSelect';

interface MapHeaderControlsProps {
  facilities: Facility[];
  zoneFacilityCount: number;
  selectedZone: HyderabadZone | null;
  currentArea: SimulatedArea;
  searchQuery: string;
  selectedFacilityId: string | null;
  activeRoute: ComputedHyderabadRoute | null;
  onSelectFacility: (id: string | null) => void;
  onSelectZone: (zone: HyderabadZone | null) => void;
  onChangeArea: (areaId: string) => void;
  onChangeSearch: (query: string) => void;
  onSetActiveRoute: (route: ComputedHyderabadRoute | null) => void;
  onFitLocalZone: () => void;
}

export const MapHeaderControls: React.FC<MapHeaderControlsProps> = ({
  facilities,
  zoneFacilityCount,
  selectedZone,
  currentArea,
  searchQuery,
  selectedFacilityId,
  activeRoute,
  onSelectFacility,
  onSelectZone,
  onChangeArea,
  onChangeSearch,
  onSetActiveRoute,
  onFitLocalZone,
}) => {
  return (
    <div className="space-y-2 relative z-20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-teal-900/10 dark:bg-teal-400/15 flex items-center justify-center">
            <MapPin className="w-3.5 h-3.5 text-teal-900 dark:text-teal-300 shrink-0" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-teal-950 dark:text-slate-100 leading-tight">
              Hyderabad Network Map
            </h2>
            <div className="text-[10px] text-teal-900/80 dark:text-slate-400">
              {selectedZone
                ? `${zoneFacilityCount} facilities in ${selectedZone}`
                : `All ${facilities.length} facilities · Sorted from ${currentArea.label}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onFitLocalZone}
            className="text-[11px] font-medium text-teal-800 dark:text-teal-300 hover:underline whitespace-nowrap shrink-0"
          >
            Fit Area
          </button>
          {(selectedFacilityId || searchQuery.trim() || activeRoute) && (
            <button
              type="button"
              onClick={() => {
                onSelectFacility(null);
                onChangeSearch('');
                onSetActiveRoute(null);
                onFitLocalZone();
              }}
              className="text-[11px] font-medium text-teal-800 dark:text-teal-300 hover:underline whitespace-nowrap shrink-0"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <GlassSelect
          ariaLabel="Filter map by zone"
          value={selectedZone ?? ''}
          onChange={(val) => onSelectZone((val || null) as HyderabadZone | null)}
          buttonClassName="py-1.5 text-[11px] rounded-2xl"
          options={[
            {
              value: '',
              label: `All Zones (${facilities.length})`,
              sublabel: 'Show all Hyderabad hospitals',
            },
            ...HYDERABAD_ZONES.map((z) => {
              const zoneCount = facilities.filter((f) => f.zone === z.value).length;
              return {
                value: z.value,
                label: z.label,
                sublabel: `${zoneCount} facilities`,
              };
            }),
          ]}
        />

        <GlassSelect
          ariaLabel="My Current Area"
          value={currentArea.id}
          onChange={onChangeArea}
          align="right"
          icon={<Navigation className="w-3 h-3 text-teal-800 dark:text-teal-300" />}
          buttonClassName="py-1.5 text-[11px] rounded-2xl"
          options={SIMULATED_AREAS.map((area) => ({
            value: area.id,
            label: area.label,
            buttonLabel: `My Area: ${area.label}`,
            sublabel: area.zone,
          }))}
        />
      </div>

      <div className="relative">
        <Search className="w-3.5 h-3.5 text-teal-900/80 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onChangeSearch(e.target.value)}
          aria-label="Search hospitals, areas, or medicines on the map"
          placeholder="Search hospital, area, or medicine (Dolo 650)..."
          className="w-full pl-8 pr-7 py-1.5 text-[11px] rounded-xl bg-white/75 dark:bg-black/30 border border-white/80 dark:border-white/15 text-teal-950 dark:text-slate-100 placeholder:text-teal-900/80 dark:placeholder:text-slate-400 focus:outline-none focus:border-teal-700 dark:focus:border-teal-400"
        />
        {searchQuery && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onChangeSearch('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-teal-900/80 hover:text-teal-950 dark:text-slate-400 dark:hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-teal-900/80 dark:text-slate-400 px-0.5">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            Healthy Surplus
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
            Low Stock
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
            Stockout Risk
          </span>
        </div>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-sky-600 inline-block" />
          You ({currentArea.label.split(' ')[0]})
        </span>
      </div>
    </div>
  );
};
