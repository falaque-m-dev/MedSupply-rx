import type {
  CityInfo,
  ClinicalContextSignal,
  ConsumptionRecord,
  Facility,
  FacilityType,
  InventoryBatch,
  MedicineCatalogItem,
  RouteEdge,
  ShockScenario,
} from '../../../shared/types.ts';

export interface CityPack {
  info: CityInfo;
  facilities: Facility[];
  routes: RouteEdge[];
  catalog: MedicineCatalogItem[];
  batches: InventoryBatch[];
  consumption: ConsumptionRecord[];
  scenarios: ShockScenario[];
  signals: ClinicalContextSignal[];
}

export interface FacilitySpec {
  name: string;
  locality: string;
  address: string;
  zone: string;
  lat: number;
  lng: number;
  type: FacilityType;
  cold: boolean;
  beds: number;
  icu: number;
}

export interface CitySpec {
  info: Omit<CityInfo, 'facilityCount'>;
  codePrefix: string;
  vendorSuffix: string;
  holiday: string;
  carriers: { cold: string[]; ambient: string[] };
  facilities: FacilitySpec[];
  donors: number[];
  hotspots: Array<[number, string]>;
  clusterFacility: number;
  icuFacility: number;
}

export function facilitySpec(
  name: string,
  locality: string,
  address: string,
  zone: string,
  lat: number,
  lng: number,
  type: FacilityType,
  cold: boolean,
  beds: number,
  icu: number
): FacilitySpec {
  return { name, locality, address, zone, lat, lng, type, cold, beds, icu };
}
