import type { Facility } from '../../../shared/types.ts';
import { SEED_CATALOG } from '../seed/catalog.ts';
import { SIM_DATE } from '../seedData.ts';
import type { CityPack, CitySpec } from './cityPack.ts';
import { mulberry32, seedFrom } from './prng.ts';
import { buildRoutes } from './routeGen.ts';
import { buildScenarios, localiseCatalog } from './scenarioGen.ts';
import { buildStock } from './stockGen.ts';

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

function buildFacilities(spec: CitySpec): Facility[] {
  const lats = spec.facilities.map((f) => f.lat);
  const lngs = spec.facilities.map((f) => f.lng);
  const minLat = Math.min(...lats);
  const minLng = Math.min(...lngs);
  const spanLat = Math.max(...lats) - minLat || 1;
  const spanLng = Math.max(...lngs) - minLng || 1;
  const { name, state } = spec.info;
  return spec.facilities.map((f, i) => ({
    id: `fac-${LETTERS[i]}`,
    code: `${spec.codePrefix}-${LETTERS[i].toUpperCase()}`,
    name: f.name,
    city: `${f.locality}, ${name}`,
    fullAddress: `${f.address}, ${name}, ${state}`,
    zone: f.zone,
    lat: f.lat,
    lng: f.lng,
    type: f.type,
    coordinates: {
      x: Math.round(60 + (740 * (f.lng - minLng)) / spanLng),
      y: Math.round(60 + (380 * (minLat + spanLat - f.lat)) / spanLat),
    },
    coldChainStorage: f.cold,
    icuOccupancyPct: f.icu,
    safetyFloorDays: 7,
    bedCount: f.beds,
  }));
}

export function buildCityPack(spec: CitySpec): CityPack {
  const facilities = buildFacilities(spec);
  const catalog = localiseCatalog(SEED_CATALOG, spec.vendorSuffix);
  const rng = mulberry32(seedFrom(spec.info.id));
  const { batches, consumption } = buildStock(facilities, catalog, spec, rng, SIM_DATE);
  const { scenarios, signals } = buildScenarios(spec, facilities);
  return {
    info: { ...spec.info, facilityCount: facilities.length },
    facilities,
    routes: buildRoutes(facilities, spec),
    catalog,
    batches,
    consumption,
    scenarios,
    signals,
  };
}
