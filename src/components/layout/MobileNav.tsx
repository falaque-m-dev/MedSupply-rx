import React from 'react';
import { useLanguage } from '../../hooks/useLanguage';
import { NavTab } from '../../hooks/useLiveDemo';
import { NAV_ITEMS } from './AppSidebar';

interface MobileNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({ activeTab, onSelectTab }) => {
  const { t } = useLanguage();
  return (
    <nav
      aria-label="Primary mobile"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 grid grid-flow-col auto-cols-[minmax(84px,1fr)] overflow-x-auto bg-white dark:bg-[#0a1a18] border-t border-teal-950/15 dark:border-white/15 pb-[env(safe-area-inset-bottom)]"
    >
      {NAV_ITEMS.map((item) => {
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            aria-current={active ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-14 px-0.5 text-[10px] font-medium ${
              active
                ? 'text-teal-900 dark:text-teal-300 border-t-2 border-teal-700 dark:border-teal-300'
                : 'text-slate-700 dark:text-slate-300 border-t-2 border-transparent'
            }`}
          >
            {item.icon}
            <span className="whitespace-nowrap">{t(item.label)}</span>
          </button>
        );
      })}
    </nav>
  );
};
