import type {
  ConsumptionRecord,
  Facility,
  InventoryBatch,
  MedicineCatalogItem,
} from '../../../shared/types.ts';
import { addDaysIso } from '../stateMutations.ts';
import type { CitySpec } from './cityPack.ts';

const RATES: Record<string, number> = {
  'MED-DOLO650': 120,
  'MED-ASPIRIN': 90,
  'MED-PAND': 60,
  'MED-ORS': 70,
  'MED-VITA': 40,
  'MED-VITB': 40,
  'MED-VITD': 15,
  'MED-CETZ': 45,
  'MED-CROCIN650': 60,
  'MED-AUG625': 50,
  'MED-AZI500': 40,
  'MED-INS': 12,
  'MED-NS1': 55,
  'MED-AMX500': 45,
  'MED-AMX250': 30,
  'MED-CEF1G': 25,
  'MED-NOR4': 8,
};

const COLD_SKUS = ['MED-DOLO650', 'MED-ASPIRIN', 'MED-ORS', 'MED-PAND', 'MED-NS1', 'MED-CEF1G', 'MED-AUG625', 'MED-INS', 'MED-NOR4'];
const CLINIC_SKUS = ['MED-DOLO650', 'MED-ORS', 'MED-PAND', 'MED-AMX500'];
const DEPOT_BEDS = 600;
const CRITICAL_CORE = 0.04;
const CRITICAL_EXTENDED = 0.008;
const WATCH_SHARE = 0.05;
const SERIES_DAYS = 21;

type Rng = () => number;
type Role = 'critical' | 'watch' | 'healthy' | 'donor';

function skusFor(f: Facility, catalog: MedicineCatalogItem[]): MedicineCatalogItem[] {
  if (f.coldChainStorage) return catalog;
  const allowed = f.bedCount < 100 ? CLINIC_SKUS : COLD_SKUS;
  return catalog.filter((m) => allowed.includes(m.sku));
}

function pickRole(f: Facility, sku: string, isDonor: boolean, forced: boolean, roll: number): Role {
  if (forced) return 'critical';
  if (isDonor || f.type === 'regional_hub') return 'donor';
  const critical = COLD_SKUS.includes(sku) ? CRITICAL_CORE : CRITICAL_EXTENDED;
  if (roll < critical) return 'critical';
  return roll < critical + WATCH_SHARE ? 'watch' : 'healthy';
}

function coverFor(role: Role, rng: Rng): number {
  const span: Record<Role, [number, number]> = {
    critical: [2.5, 4.5],
    watch: [6.5, 8.8],
    healthy: [18, 40],
    donor: [45, 70],
  };
  const [lo, hi] = span[role];
  return lo + (hi - lo) * rng();
}

function makeSeries(base: number, rng: Rng): number[] {
  const slope = (rng() - 0.35) * 0.16;
  return Array.from({ length: SERIES_DAYS }, (_, i) =>
    Math.max(1, Math.round(base * (1 + (slope * (i - 10)) / 20) * (1 + (rng() - 0.5) * 0.08)))
  );
}

function completeBatch(
  id: string,
  f: Facility,
  sku: string,
  qty: number,
  days: number,
  simDate: string,
  rng: Rng
): InventoryBatch {
  const tag = sku.slice(4, 7);
  const number = `${tag}-26${f.id.slice(-1).toUpperCase()}-${100 + Math.floor(rng() * 900)}`;
  return {
    id,
    facilityId: f.id,
    sku,
    batchNumber: number,
    quantity: Math.max(1, Math.round(qty)),
    expiryDate: addDaysIso(simDate, days),
    daysToExpiry: days,
    imputedExpiry: false,
    missingFields: [],
    confidenceScore: 1,
    coldChainVerified: true,
    receivedDate: addDaysIso(simDate, -(5 + Math.floor(rng() * 35))),
  };
}

function incompleteBatch(
  id: string,
  f: Facility,
  sku: string,
  qty: number,
  simDate: string,
  rng: Rng
): InventoryBatch {
  return {
    ...completeBatch(id, f, sku, qty, 18, simDate, rng),
    batchNumber: null,
    expiryDate: null,
    imputedExpiry: true,
    missingFields: ['expiryDate', 'batchNumber'],
    confidenceScore: 0.6,
  };
}

export function buildStock(
  facilities: Facility[],
  catalog: MedicineCatalogItem[],
  spec: CitySpec,
  rng: Rng,
  simDate: string
): { batches: InventoryBatch[]; consumption: ConsumptionRecord[] } {
  const batches: InventoryBatch[] = [];
  const consumption: ConsumptionRecord[] = [];
  const donorIds = new Set(spec.donors.map((i) => facilities[i].id));
  const forced = new Map(spec.hotspots.map(([i, sku], n) => [`${facilities[i].id}::${sku}`, n]));
  let nearExpiryLeft = 5;

  for (const f of facilities) {
    const letter = f.id.replace('fac-', '');
    for (const med of skusFor(f, catalog)) {
      const key = `${f.id}::${med.sku}`;
      const hotspot = forced.get(key);
      const role = pickRole(f, med.sku, donorIds.has(f.id), hotspot !== undefined, rng());
      const beds = f.bedCount > 0 ? f.bedCount : DEPOT_BEDS;
      const base = Math.max(4, Math.round(((RATES[med.sku] ?? 30) * beds * (0.85 + 0.3 * rng())) / 1000));
      const series = makeSeries(base, rng);
      consumption.push({ facilityId: f.id, sku: med.sku, dailySeries: series });

      const stock = Math.round(coverFor(role, rng) * series[SERIES_DAYS - 1]);
      const id = `bat-${letter}-${med.sku.slice(4, 8).toLowerCase()}`;
      if (hotspot !== undefined && hotspot < 2) {
        batches.push(incompleteBatch(`${id}-inc`, f, med.sku, stock, simDate, rng));
        continue;
      }
      if (role === 'critical') {
        batches.push(completeBatch(`${id}-1`, f, med.sku, stock, 120 + Math.floor(rng() * 280), simDate, rng));
        continue;
      }
      const first = Math.round(stock * 0.6);
      batches.push(completeBatch(`${id}-1`, f, med.sku, first, 140 + Math.floor(rng() * 280), simDate, rng));
      batches.push(completeBatch(`${id}-2`, f, med.sku, stock - first, 90 + Math.floor(rng() * 160), simDate, rng));
      if (role === 'healthy' && nearExpiryLeft > 0 && rng() < 0.06) {
        nearExpiryLeft -= 1;
        const qty = Math.max(40, series[SERIES_DAYS - 1] * 3);
        batches.push(completeBatch(`${id}-ne`, f, med.sku, qty, 15 + Math.floor(rng() * 30), simDate, rng));
      }
    }
  }
  return { batches, consumption };
}
