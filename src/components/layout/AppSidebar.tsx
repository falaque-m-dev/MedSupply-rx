import React from 'react';
import { useCity } from '../../context/CityContext';
import { useLanguage } from '../../hooks/useLanguage';
import { NavTab } from '../../hooks/useLiveDemo';
import { cn } from '@/lib/utils';
import { AreaSelect } from './AreaSelect';
import { CitySelect } from './CitySelect';
import { FacilitySearchPanel, FacilitySearchPanelProps } from '../network/FacilitySearchPanel';
import { NAV_GROUPS, groupOf } from './navGroups';

interface NavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

interface SidebarProps extends NavProps, FacilitySearchPanelProps {
  areaId: string;
  onChangeArea: (areaId: string) => void;
}

export const AppSidebar: React.FC<SidebarProps> = ({ activeTab, onSelectTab, areaId, onChangeArea, ...search }) => {
  const { t } = useLanguage();
  const city = useCity();
  const current = groupOf(activeTab).id;
  return (
    <aside className="sticky top-0 hidden h-screen w-60 overflow-y-auto shrink-0 flex-col justify-between border-e border-border bg-card p-4 lg:flex">
      <div className="space-y-6">
        <div className="flex items-center gap-3 px-1 pt-1">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <svg viewBox="0 0 36 36" className="size-6" fill="none" aria-hidden="true">
              <path d="M14 4h8v10h10v8H22v10h-8V22H4v-8h10V4z" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="leading-tight">
            <div className="font-display text-lg font-bold text-foreground">MedSupply</div>
            <div className="text-xs text-muted-foreground">{t('tagline')}</div>
          </div>
        </div>

        <nav aria-label="Main navigation" data-tour-id="tour-tabs" className="space-y-1">
          {NAV_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-current={current === g.id ? 'page' : undefined}
              onClick={() => onSelectTab(g.tabs[0])}
              className={cn(
                'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium cursor-pointer [&_svg]:size-4',
                current === g.id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              {g.icon}
              {t(g.label)}
            </button>
          ))}
        </nav>

        <div className="space-y-1.5 border-t border-border pt-4">
          <div className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t('network', { city: city.name })}
          </div>
          <CitySelect />
          <AreaSelect areaId={areaId} onChangeArea={onChangeArea} />
          <FacilitySearchPanel {...search} compact />
        </div>
      </div>

      <div className="border-t border-border pt-4">
        <button
          type="button"
          aria-describedby="demo-account-tip"
          className="group relative w-full rounded-lg px-2 py-1.5 text-start text-xs text-muted-foreground hover:bg-muted cursor-default"
        >
          <span className="block font-semibold text-foreground">Dr. Elena Vance</span>
          <span className="block">{t('pharmacyOps')}</span>
          <span
            id="demo-account-tip"
            role="tooltip"
            className="pointer-events-none absolute bottom-full start-2 mb-2 hidden whitespace-nowrap rounded-md bg-foreground px-2.5 py-1 text-xs font-medium text-background group-hover:block group-focus-visible:block"
          >
            Demo account
          </span>
        </button>
      </div>
    </aside>
  );
};

export const BottomNav: React.FC<NavProps> = ({ activeTab, onSelectTab }) => {
  const { t } = useLanguage();
  const current = groupOf(activeTab).id;
  return (
    <nav
      aria-label="Main navigation"
      data-tour-id="tour-tabs-mobile"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {NAV_GROUPS.map((g) => (
        <button
          key={g.id}
          type="button"
          aria-label={t(g.label)}
          aria-current={current === g.id ? 'page' : undefined}
          onClick={() => onSelectTab(g.tabs[0])}
          className={cn(
            'flex min-h-14 flex-col items-center justify-center gap-0.5 border-t-2 px-0.5 text-[11px] font-medium cursor-pointer [&_svg]:size-5',
            current === g.id
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground'
          )}
        >
          {g.icon}
          <span className="max-w-full truncate">{t(g.label === 'navAi' ? 'navAiShort' : g.label)}</span>
        </button>
      ))}
    </nav>
  );
};
