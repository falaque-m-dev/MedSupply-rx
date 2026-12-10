import React from 'react';
import { useLanguage } from '../../hooks/useLanguage';
import { NavTab } from '../../hooks/useLiveDemo';
import { cn } from '@/lib/utils';
import { groupOf } from './navGroups';

interface SubTabsProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

export const SubTabs: React.FC<SubTabsProps> = ({ activeTab, onSelectTab }) => {
  const { t } = useLanguage();
  const group = groupOf(activeTab);
  if (!group.subLabels) return null;
  return (
    <div role="group" aria-label={t(group.label)} className="inline-flex rounded-lg border border-border bg-muted p-1">
      {group.tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          aria-pressed={activeTab === tab}
          onClick={() => onSelectTab(tab)}
          className={cn(
            'min-h-8 rounded-md px-3 text-xs font-medium cursor-pointer',
            activeTab === tab ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {t(group.subLabels![tab]!)}
        </button>
      ))}
    </div>
  );
};
