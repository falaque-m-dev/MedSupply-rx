import { lazy } from 'react';

export const FacilityOverviewCard = lazy(() =>
  import('./FacilityOverviewCard').then((module) => ({
    default: module.FacilityOverviewCard,
  }))
);
export const InventoryLedger = lazy(() =>
  import('./InventoryLedger').then((module) => ({
    default: module.InventoryLedger,
  }))
);
export const AgentDecisionQueue = lazy(() =>
  import('./AgentDecisionQueue').then((module) => ({
    default: module.AgentDecisionQueue,
  }))
);
export const ExecutionPacketsView = lazy(() =>
  import('./ExecutionPacketsView').then((module) => ({
    default: module.ExecutionPacketsView,
  }))
);
export const ActionDetailModal = lazy(() =>
  import('./ActionDetailModal').then((module) => ({
    default: module.ActionDetailModal,
  }))
);
export const ExecutionPacketModal = lazy(() =>
  import('./ExecutionPacketModal').then((module) => ({
    default: module.ExecutionPacketModal,
  }))
);
export const SupplyCopilotDrawer = lazy(() =>
  import('./SupplyCopilotDrawer').then((module) => ({
    default: module.SupplyCopilotDrawer,
  }))
);
export const GuidedTourModal = lazy(() =>
  import('./GuidedTourModal').then((module) => ({
    default: module.GuidedTourModal,
  }))
);
