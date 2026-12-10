import React from 'react';
import { Activity, Boxes, Network, Sparkles, FileText } from 'lucide-react';
import type { NavTab } from '../../hooks/useLiveDemo';
import type { MessageKey } from '../../i18n';

export interface NavGroup {
  id: string;
  label: MessageKey;
  icon: React.ReactNode;
  tabs: NavTab[];
  subLabels?: Partial<Record<NavTab, MessageKey>>;
}

export const NAV_GROUPS: NavGroup[] = [
  { id: 'today', label: 'navToday', icon: <Activity aria-hidden="true" />, tabs: ['dashboard'] },
  {
    id: 'stock',
    label: 'navStock',
    icon: <Boxes aria-hidden="true" />,
    tabs: ['inventory', 'predictions'],
    subLabels: { inventory: 'navInventory', predictions: 'navPredictions' },
  },
  {
    id: 'ai',
    label: 'navAi',
    icon: <Sparkles aria-hidden="true" />,
    tabs: ['redistribution', 'procurement'],
    subLabels: { redistribution: 'navRedistribution', procurement: 'navProcurement' },
  },
  { id: 'reports', label: 'navReports', icon: <FileText aria-hidden="true" />, tabs: ['reports'] },
  { id: 'network', label: 'navNetwork', icon: <Network aria-hidden="true" />, tabs: ['network'] },
];

export const groupOf = (tab: NavTab) => NAV_GROUPS.find((g) => g.tabs.includes(tab)) ?? NAV_GROUPS[0];
