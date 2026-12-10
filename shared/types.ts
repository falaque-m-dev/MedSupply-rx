export type FacilityType = 'tertiary_hospital' | 'regional_hub' | 'rural_clinic';

export type MedicineCategory =
  | 'biologic'
  | 'antibiotic'
  | 'iv_fluid'
  | 'antipyretic'
  | 'critical_care'
  | 'gastro'
  | 'supplement'
  | 'antihistamine'
  | 'cardiac';

export const PRIORITY_MED_SKUS = [
  'MED-DOLO650',
  'MED-ASPIRIN',
  'MED-PAND',
  'MED-ORS',
  'MED-VITA',
  'MED-VITB',
  'MED-VITD',
  'MED-CETZ',
] as const;

export type Zone = string;

export type CityId = 'hyderabad' | 'delhi' | 'mumbai' | 'bengaluru';

export interface CityArea {
  id: string;
  label: string;
  fullAddress: string;
  zone: Zone;
  lat: number;
  lng: number;
}

export interface CityInfo {
  id: CityId;
  name: string;
  state: string;
  center: { lat: number; lng: number };
  zoom: number;
  zones: Array<{ value: Zone; label: string }>;
  areas: CityArea[];
  defaultAreaId: string;
  facilityCount: number;
}

export interface Facility {
  id: string;
  code: string;
  name: string;
  city: string;
  fullAddress: string;
  zone: Zone;
  lat: number;
  lng: number;
  type: FacilityType;
  coordinates: { x: number; y: number };
  coldChainStorage: boolean;
  icuOccupancyPct: number;
  safetyFloorDays: number;
  bedCount: number;
}

export interface RouteEdge {
  id: string;
  fromId: string;
  toId: string;
  transitHours: number;
  distanceKm: number;
  coldChainCapable: boolean;
  active: boolean;
  costPerUnit: number;
  carrierLabel: string;
}

export interface TherapeuticEquivalent {
  targetSku: string;
  conversionRatio: number;
  equivalenceNote: string;
  requiresPharmacistSignOff: boolean;
}

export interface MedicineCatalogItem {
  sku: string;
  name: string;
  genericName: string;
  category: MedicineCategory;
  unitLabel: string;
  unitCost: number;
  coldChainRequired: boolean;
  minDispensingWindowDays: number;
  therapeuticEquivalents: TherapeuticEquivalent[];
  vendorName: string;
  baseVendorLeadDays: number;
}

export interface InventoryBatch {
  id: string;
  facilityId: string;
  sku: string;
  batchNumber: string | null;
  quantity: number;
  expiryDate: string | null;
  daysToExpiry: number;
  imputedExpiry: boolean;
  missingFields: string[];
  confidenceScore: number;
  coldChainVerified: boolean;
  receivedDate: string;
  quarantined?: boolean;
}

export interface ConsumptionRecord {
  facilityId: string;
  sku: string;
  dailySeries: Array<number | null>;
}

export interface ClinicalContextSignal {
  id: string;
  title: string;
  rawText: string;
  category: MedicineCategory | 'all';
  facilityId: string | 'all';
  demandMultiplier: number;
  leadTimeBufferDays: number;
  active: boolean;
  source: 'system' | 'gemini_parsed' | 'rule_fallback';
  rationale: string;
}

export interface ShockScenario {
  id: 'dengue_cluster' | 'supplier_delay' | 'cold_chain_offline' | 'holiday_closure';
  name: string;
  description: string;
  active: boolean;
  affectedFacilityId?: string;
  affectedCategories?: MedicineCategory[];
  demandMultiplier?: number;
  supplierDelayDays?: number;
  disableColdChainRoutes?: boolean;
}

export interface ForecastResult {
  facilityId: string;
  facilityName: string;
  sku: string;
  medicineName: string;
  category: MedicineCategory;
  coldChainRequired: boolean;
  currentStock: number;
  baselineAvgDaily: number;
  effectiveDailyDemand: number;
  holtLinearLevel: number;
  holtLinearTrend: number;
  trendVelocityPct: number;
  forecastHorizon7d: number;
  confidenceInterval95: [number, number];
  daysUntilStockout: number;
  confidenceScore: number;
  riskLevel: 'critical' | 'warning' | 'nominal';
  contextSignalsApplied: string[];
  imputationNotes: string[];
  nearExpiryUnits15to45d: number;
  expiryRiskValue: number;
}

export interface ConstraintCheck {
  rule:
    | 'COLD_CHAIN_COMPATIBILITY'
    | 'DONOR_SAFETY_FLOOR'
    | 'TRANSIT_SHELF_LIFE'
    | 'FEFO_WASTE_SHIFT_GUARD'
    | 'DATA_CONFIDENCE_GUARD';
  passed: boolean;
  detail: string;
}

export interface TransferLeg {
  fromFacilityId: string;
  fromFacilityName: string;
  toFacilityId: string;
  toFacilityName: string;
  routePathNames: string[];
  batchId: string;
  batchNumber: string;
  quantity: number;
  daysToExpiry: number;
  transitHours: number;
  hopCount: number;
  coldChainCapable: boolean;
  donorRemainingDaysAfter: number;
  freightCost: number;
}

export interface OptimizationOption {
  kind: 'inter_facility_transfer' | 'therapeutic_substitution' | 'emergency_procurement';
  title: string;
  score: number;
  estimatedCost: number;
  fulfillmentHours: number;
  wasteSavedValue: number;
  feasible: boolean;
  rejectionReasons: string[];
  partialCoverage?: boolean;
  unmetUnits?: number;
  legs?: TransferLeg[];
  substitutionDetail?: {
    sourceSku: string;
    sourceName: string;
    unitsConsumed: number;
    equivalentPrimaryUnits: number;
    conversionRatio: number;
    equivalenceNote: string;
    requiresPharmacistSignOff: boolean;
  };
  procurementDetail?: {
    vendorName: string;
    leadTimeDays: number;
    leadTimeBufferDays: number;
    recommendedOrderQty: number;
    unitCost: number;
    vendorQuotes?: VendorQuote[];
  };
}

export interface VendorQuote {
  vendorName: string;
  tier: 'contract' | 'expedited' | 'public_depot';
  leadTimeDays: number;
  leadTimeBufferDays: number;
  unitCost: number;
  totalCost: number;
  reliabilityPct: number;
}

export interface AgentTraceStep {
  agent: 'Forecaster Agent' | 'Optimizer Agent' | 'Compliance & Safety Critic';
  summary: string;
  findings: string[];
  confidence: number;
}

export interface ExecutionPacket {
  packetId: string;
  type: 'TRANSFER_MANIFEST' | 'SUBSTITUTION_ORDER' | 'PURCHASE_ORDER';
  approvedBy: string;
  approvedAt: string;
  targetFacilityId: string;
  targetFacilityName: string;
  sku: string;
  medicineName: string;
  totalPrimaryUnits: number;
  estimatedCost: number;
  wasteSavedValue: number;
  coldChainInstructions: string;
  receivingChecklist: string[];
  legs?: TransferLeg[];
  substitutionDetail?: OptimizationOption['substitutionDetail'];
  procurementDetail?: OptimizationOption['procurementDetail'];
}

export interface DecisionProposal {
  id: string;
  createdAt: string;
  targetFacilityId: string;
  targetFacilityName: string;
  sku: string;
  medicineName: string;
  triggerType: 'stockout_risk' | 'fefo_expiry_rescue';
  urgencyScore: number;
  status: 'pending' | 'approved' | 'rejected';
  forecast: ForecastResult;
  options: OptimizationOption[];
  recommendedOptionKind: OptimizationOption['kind'] | null;
  complianceChecks: ConstraintCheck[];
  agentTrace: AgentTraceStep[];
  executionPacket?: ExecutionPacket;
}

export interface NetworkKPIs {
  stockoutsPrevented: number;
  expiryWastageSaved: number;
  avgFulfillmentHours: number;
  networkResilienceScore: number;
  activeCriticalAlerts: number;
  incompleteRecordsGuarded: number;
  approvedActionsCount: number;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  detail: string;
}

export interface NetworkSnapshot {
  city: CityInfo;
  currentSimDate: string;
  currencySymbol: string;
  facilities: Facility[];
  routes: RouteEdge[];
  catalog: MedicineCatalogItem[];
  batches: InventoryBatch[];
  forecasts: ForecastResult[];
  proposals: DecisionProposal[];
  scenarios: ShockScenario[];
  clinicalSignals: ClinicalContextSignal[];
  kpis: NetworkKPIs;
  auditLog: AuditEvent[];
  executedPackets: ExecutionPacket[];
}
