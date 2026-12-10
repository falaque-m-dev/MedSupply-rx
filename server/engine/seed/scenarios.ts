import type { ShockScenario } from '../../../shared/types.ts';

export const SEED_SCENARIOS: ShockScenario[] = [
  {
    id: 'dengue_cluster',
    name: 'Monsoon Dengue Cluster (Jubilee Hills)',
    description:
      'Injects a ×2.4 IV fluid, ORS & Dolo 650 demand surge at Apollo Hospitals Jubilee Hills.',
    active: false,
    affectedFacilityId: 'fac-a',
    affectedCategories: ['iv_fluid', 'antipyretic'],
    demandMultiplier: 2.4,
  },
  {
    id: 'supplier_delay',
    name: 'Primary Supplier Delay (+5 Days)',
    description:
      'Extends all external Hyderabad vendor PO lead times by +5 days due to freight delays.',
    active: false,
    supplierDelayDays: 5,
  },
  {
    id: 'cold_chain_offline',
    name: 'Cold-Chain Truck Offline',
    description:
      'Disables refrigerated 2–8°C transfer corridors across Hyderabad, testing compliance guardrails.',
    active: false,
    disableColdChainRoutes: true,
  },
  {
    id: 'holiday_closure',
    name: 'Telangana Holiday + ICU Spike',
    description:
      'Applies +45% critical-care demand at Apollo & Yashoda plus +2d distributor closure buffer.',
    active: false,
    affectedCategories: ['critical_care', 'biologic'],
    demandMultiplier: 1.45,
    supplierDelayDays: 2,
  },
];
