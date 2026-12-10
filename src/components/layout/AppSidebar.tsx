import React from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Home,
  Navigation,
  Package,
  Search,
  ShoppingCart,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Facility,
  ForecastResult,
  HyderabadZone,
  NetworkSnapshot,
} from '../../../shared/types';
import { useLanguage } from '../../hooks/useLanguage';
import { NavTab } from '../../hooks/useLiveDemo';
import type { MessageKey } from '../../i18n';
import { SIMULATED_AREAS, SimulatedArea } from '../../utils/geo';
import { GlassSelect } from '../GlassSelect';

export interface SidebarFacilityItem {
  fac: Facility;
  distanceKm: number;
  driveMinutes: number;
  matchedMeds: ForecastResult[];
}

interface AppSidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  snapshot: NetworkSnapshot | null;
  sidebarFacilities: SidebarFacilityItem[];
  currentArea: SimulatedArea;
  onChangeArea: (areaId: string) => void;
  facilitySearch: string;
  onChangeSearch: (q: string) => void;
  selectedFacilityId: string | null;
  onSelectFacility: (id: string | null) => void;
  selectedZone: HyderabadZone | null;
  onSelectZone: (zone: HyderabadZone | null) => void;
  drawer?: boolean;
  onClose?: () => void;
}

export const NAV_ITEMS: Array<{ id: NavTab; label: MessageKey; icon: React.ReactNode }> = [
  { id: 'dashboard', label: 'navDashboard', icon: <Home className="w-4 h-4" /> },
  { id: 'inventory', label: 'navInventory', icon: <Package className="w-4 h-4" /> },
  { id: 'predictions', label: 'navPredictions', icon: <TrendingUp className="w-4 h-4" /> },
  { id: 'redistribution', label: 'navRedistribution', icon: <ArrowLeftRight className="w-4 h-4" /> },
  { id: 'procurement', label: 'navProcurement', icon: <ShoppingCart className="w-4 h-4" /> },
  { id: 'reports', label: 'navReports', icon: <BarChart3 className="w-4 h-4" /> },
];

export const AppSidebar: React.FC<AppSidebarProps> = ({
  activeTab,
  onSelectTab,
  snapshot,
  sidebarFacilities,
  currentArea,
  onChangeArea,
  facilitySearch,
  onChangeSearch,
  selectedFacilityId,
  onSelectFacility,
  selectedZone,
  onSelectZone,
  drawer = false,
  onClose,
}) => {
  const { t } = useLanguage();
  return (
    <aside className={`relative z-20 w-60 shrink-0 bg-white/60 dark:bg-[#0a1a18]/75 backdrop-blur-2xl border-r border-white/60 dark:border-white/10 flex-col justify-between p-4 ${drawer ? 'flex h-full overflow-y-auto w-72 max-w-[85vw] !bg-white dark:!bg-[#0a1a18]' : 'hidden lg:flex'}`}>
      <div className="space-y-6">
        <div className="px-1.5 pt-1 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#0b2824] dark:bg-teal-500/20 border border-white/40 dark:border-teal-400/30 flex items-center justify-center shrink-0 shadow-sm">
            <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none" aria-hidden="true">
              <path
                d="M14 4h8v10h10v8H22v10h-8V22H4v-8h10V4z"
                fill="#2dd4bf"
                fillOpacity="0.25"
                stroke="#5eead4"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <path
                d="M7 18h6l2.5-4.5 3.5 9 2.5-4.5H29"
                stroke="#ffffff"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="text-lg font-bold tracking-tight text-teal-950 dark:text-white font-display leading-tight">
              MedSupply
            </div>
            <div className="text-[11px] text-teal-800 dark:text-teal-300 mt-0.5 whitespace-nowrap">
              {t('tagline')}
            </div>
          </div>
        </div>

        <nav aria-label="Primary" className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onClose?.();
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium rounded-2xl transition-all whitespace-nowrap ${
                  active
                    ? 'bg-[#0b2824] dark:bg-teal-700 text-white shadow-sm'
                    : 'text-teal-950/75 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 hover:text-teal-950 dark:hover:text-white'
                }`}
              >
                {item.icon}
                <span>{t(item.label)}</span>
              </button>
            );
          })}
        </nav>

        {snapshot && (
          <div className="pt-4 border-t border-teal-950/10 dark:border-white/10 space-y-2">
            <div className="px-2 flex items-center justify-between text-[11px] font-semibold text-teal-900/80 dark:text-slate-400">
              <span>{t('network')}</span>
              <span className="font-mono">
                {sidebarFacilities.length}/{snapshot.facilities.length}
              </span>
            </div>

            <div data-tour-id="tour-my-area" className="rounded-2xl">
              <GlassSelect
                ariaLabel={t('simulateArea')}
                value={currentArea.id}
                onChange={onChangeArea}
                icon={<Navigation className="w-3.5 h-3.5 text-teal-800 dark:text-teal-300" />}
                buttonClassName="py-1.5 text-[11px] rounded-2xl"
                options={SIMULATED_AREAS.map((area) => ({
                  value: area.id,
                  label: area.label,
                  buttonLabel: t('myArea', { area: area.label }),
                  sublabel: area.zone,
                }))}
              />
            </div>

            <div className="relative">
              <Search className="w-3 h-3 text-teal-900/80 dark:text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={facilitySearch}
                onChange={(e) => onChangeSearch(e.target.value)}
                aria-label={t('searchLabel')}
                placeholder={t('searchPlaceholder')}
                className="w-full ps-7 pe-6 py-1.5 text-[11px] rounded-xl bg-white/75 dark:bg-black/25 border border-white/80 dark:border-white/15 text-teal-950 dark:text-slate-100 placeholder:text-teal-900/80 dark:placeholder:text-slate-400 focus:outline-none focus:border-teal-700 dark:focus:border-teal-400"
              />
              {facilitySearch && (
                <button
                  type="button"
                  aria-label={t('clearSearch')}
                  onClick={() => onChangeSearch('')}
                  className="absolute end-2 top-1/2 -translate-y-1/2 text-teal-900/80 hover:text-teal-950 dark:text-slate-400 dark:hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="space-y-1 max-h-56 overflow-y-auto pe-1.5">
              <button
                type="button"
                onClick={() => onSelectFacility(null)}
                className={`w-full text-start px-3 py-1.5 rounded-xl text-xs transition-colors ${
                  selectedFacilityId === null
                    ? 'bg-white/80 dark:bg-white/15 text-teal-950 dark:text-teal-300 font-semibold'
                    : 'text-teal-900/80 dark:text-slate-400 hover:bg-white/45 dark:hover:bg-white/5'
                }`}
              >
                {selectedZone
                  ? t('allIn', { zone: selectedZone })
                  : t('allFacilities', { n: snapshot.facilities.length })}
              </button>
              {sidebarFacilities.map(({ fac, distanceKm, driveMinutes, matchedMeds }) => (
                <button
                  key={fac.id}
                  type="button"
                  onClick={() =>
                    onSelectFacility(selectedFacilityId === fac.id ? null : fac.id)
                  }
                  className={`w-full text-start px-3 py-1.5 rounded-xl text-xs transition-colors ${
                    selectedFacilityId === fac.id
                      ? 'bg-white/80 dark:bg-white/15 text-teal-950 dark:text-teal-300 font-semibold'
                      : 'text-teal-900/80 dark:text-slate-400 hover:bg-white/45 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="truncate">{fac.name}</div>
                  <div className="flex items-center justify-between gap-1 text-[10px] text-teal-900/80 dark:text-slate-400 mt-0.5">
                    <span className="truncate">
                      {fac.city.replace(', Hyderabad', '')}
                      {matchedMeds.length > 0 ? ` · ${matchedMeds[0].currentStock}u` : ''}
                    </span>
                    <span className="font-mono shrink-0 text-teal-800 dark:text-teal-300">
                      {distanceKm}km · {driveMinutes}m
                    </span>
                  </div>
                </button>
              ))}
              {sidebarFacilities.length === 0 && (
                <div className="px-3 py-2 text-[11px] text-teal-900/80 dark:text-slate-400 space-y-1.5">
                  <div>
                    {selectedZone
                      ? t('noHospitalsIn', { zone: selectedZone.split(' & ')[0] })
                      : t('noHospitals')}
                  </div>
                  {selectedZone && facilitySearch.trim() && (
                    <button
                      type="button"
                      onClick={() => onSelectZone(null)}
                      className="text-[11px] font-medium text-teal-800 dark:text-teal-300 hover:underline"
                    >
                      {t('searchAll', { n: snapshot.facilities.length })}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-teal-950/10 dark:border-white/10 px-2 text-xs text-teal-900/80 dark:text-slate-400">
        <div className="font-semibold text-teal-950 dark:text-slate-200">
          Dr. Elena Vance
        </div>
        <div>{t('pharmacyOps')}</div>
      </div>
    </aside>
  );
};
