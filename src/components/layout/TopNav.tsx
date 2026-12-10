import React from 'react';
import { Compass, MapPin, Moon, Sparkles, Sun } from 'lucide-react';
import { HyderabadZone, NetworkSnapshot } from '../../../shared/types';
import { useLanguage } from '../../hooks/useLanguage';
import { NavTab } from '../../hooks/useLiveDemo';
import { Button } from '../ui/button';
import { Tabs, TabsList, TabsTrigger } from '../ui/tabs';
import { PreferencesMenu } from './PreferencesMenu';
import { NAV_GROUPS, groupOf } from './navGroups';

interface TopNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  selectedZone: HyderabadZone | null;
  selectedFacilityId: string | null;
  snapshot: NetworkSnapshot | null;
  theme: 'light' | 'dark';
  onOpenTour: () => void;
  onToggleTheme: () => void;
  onOpenCopilot: () => void;
  children: React.ReactNode;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onSelectTab,
  selectedZone,
  selectedFacilityId,
  snapshot,
  theme,
  onOpenTour,
  onToggleTheme,
  onOpenCopilot,
  children,
}) => {
  const { t } = useLanguage();
  const facilityName = selectedFacilityId
    ? snapshot?.facilities.find((f) => f.id === selectedFacilityId)?.name
    : null;
  const current = groupOf(activeTab);

  return (
    <Tabs
      value={current.id}
      onValueChange={(id) => {
        const group = NAV_GROUPS.find((g) => g.id === id);
        if (group) onSelectTab(group.tabs[0]);
      }}
    >
      <header className="sticky top-0 z-40 border-b border-border bg-card">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 pt-2 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <svg viewBox="0 0 36 36" className="size-5" fill="none" aria-hidden="true">
                <path d="M14 4h8v10h10v8H22v10h-8V22H4v-8h10V4z" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="leading-tight">
              <div className="font-display text-base font-bold text-foreground">MedSupply</div>
              <div className="hidden text-xs text-muted-foreground sm:block">{t('tagline')}</div>
            </div>
          </div>

          <div className="hidden min-w-0 items-center gap-1.5 text-xs text-muted-foreground lg:flex">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {selectedZone ?? t('allZones')}
              {facilityName ? ` · ${facilityName}` : ` · ${t('liveNetwork')}`}
            </span>
          </div>

          <div className="flex items-center gap-2">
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
        </div>

        <div data-tour-id="tour-tabs" className="mx-auto max-w-[1440px] overflow-x-auto px-1 sm:px-5">
          <TabsList aria-label="Main navigation" className="min-w-max">
            {NAV_GROUPS.map((g) => (
              <TabsTrigger key={g.id} value={g.id}>
                {g.icon}
                {t(g.label)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </header>
      {children}
    </Tabs>
  );
};
