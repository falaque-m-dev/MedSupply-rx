import type {
  ClinicalContextSignal,
  Facility,
  MedicineCatalogItem,
  ShockScenario,
} from '../../../shared/types.ts';
import type { CitySpec } from './cityPack.ts';

const LOCAL_VENDOR = /\s+(Hyderabad|Telangana|Uppal|Nacharam|Shamshabad|Genome Valley|Jeedimetla|Bachupally)\b.*$/;

export function localiseCatalog(
  catalog: MedicineCatalogItem[],
  vendorSuffix: string
): MedicineCatalogItem[] {
  return catalog.map((item) => {
    const base = item.vendorName.replace(LOCAL_VENDOR, '');
    return {
      ...structuredClone(item),
      vendorName: base === item.vendorName ? base : `${base} ${vendorSuffix}`,
    };
  });
}

export function buildScenarios(
  spec: CitySpec,
  facilities: Facility[]
): { scenarios: ShockScenario[]; signals: ClinicalContextSignal[] } {
  const city = spec.info.name;
  const cluster = facilities[spec.clusterFacility];
  const icuHost = facilities[spec.icuFacility];
  const scenarios: ShockScenario[] = [
    {
      id: 'dengue_cluster',
      name: `Monsoon Dengue Cluster (${cluster.city.split(',')[0]})`,
      description: `Injects a ×2.4 IV fluid, ORS & Dolo 650 demand surge at ${cluster.name}.`,
      active: false,
      affectedFacilityId: cluster.id,
      affectedCategories: ['iv_fluid', 'antipyretic'],
      demandMultiplier: 2.4,
    },
    {
      id: 'supplier_delay',
      name: 'Primary Supplier Delay (+5 Days)',
      description: `Extends all external ${city} vendor PO lead times by +5 days due to freight delays.`,
      active: false,
      supplierDelayDays: 5,
    },
    {
      id: 'cold_chain_offline',
      name: 'Cold-Chain Truck Offline',
      description: `Disables refrigerated 2–8°C transfer corridors across ${city}, testing compliance guardrails.`,
      active: false,
      disableColdChainRoutes: true,
    },
    {
      id: 'holiday_closure',
      name: `${spec.holiday} Holiday + ICU Spike`,
      description: `Applies +45% critical-care demand across ${city} hospitals plus +2d distributor closure buffer.`,
      active: false,
      affectedCategories: ['critical_care', 'biologic'],
      demandMultiplier: 1.45,
      supplierDelayDays: 2,
    },
  ];
  const signals: ClinicalContextSignal[] = [
    {
      id: 'sig-icu-occupancy',
      title: `${icuHost.name.split(' ').slice(0, 2).join(' ')} ICU ${icuHost.icuOccupancyPct}%`,
      rawText: `${icuHost.name} ICU bed occupancy climbed to ${icuHost.icuOccupancyPct}% over the last 72h.`,
      category: 'critical_care',
      facilityId: icuHost.id,
      demandMultiplier: 1.15,
      leadTimeBufferDays: 0,
      active: true,
      source: 'system',
      rationale: 'High ICU occupancy elevates vasopressor & parenteral therapy velocity by +15%.',
    },
  ];
  return { scenarios, signals };
}
