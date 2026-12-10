import type {
  ForecastResult,
  MedicineCatalogItem,
  OptimizationOption,
  VendorQuote,
} from '../../shared/types.ts';
import {
  CONTRACT_PRICE_FACTOR,
  DEPOT_PRICE_FACTOR,
  EXPEDITED_PRICE_FACTOR,
  PROCUREMENT_COVERAGE_DAYS,
  weightedScore,
} from './constants.ts';

export function buildProcurementOption(
  med: MedicineCatalogItem,
  targetForecast: ForecastResult,
  neededUnits: number,
  supplierDelayDays: number,
  holidayBufferDays: number
): OptimizationOption {
  const totalLeadDays = med.baseVendorLeadDays + supplierDelayDays + holidayBufferDays;
  const fulfillmentHours = totalLeadDays * 24;
  const orderQty = Math.max(neededUnits, Math.ceil(PROCUREMENT_COVERAGE_DAYS * targetForecast.effectiveDailyDemand));
  const contractUnitCost = Number((med.unitCost * CONTRACT_PRICE_FACTOR).toFixed(2));
  const expeditedLead = Math.max(1, med.baseVendorLeadDays - 1);
  const expeditedUnitCost = Number((med.unitCost * EXPEDITED_PRICE_FACTOR).toFixed(2));
  const depotLead = med.baseVendorLeadDays + 1;
  const depotUnitCost = Number((med.unitCost * DEPOT_PRICE_FACTOR).toFixed(2));

  const vendorQuotes: VendorQuote[] = [
    {
      vendorName: med.vendorName,
      tier: 'contract',
      leadTimeDays: med.baseVendorLeadDays,
      leadTimeBufferDays: supplierDelayDays + holidayBufferDays,
      unitCost: contractUnitCost,
      totalCost: Number((orderQty * contractUnitCost).toFixed(2)),
      reliabilityPct: 96,
    },
    {
      vendorName: 'Telangana Rapid Pharma Express',
      tier: 'expedited',
      leadTimeDays: expeditedLead,
      leadTimeBufferDays: Math.max(0, supplierDelayDays + holidayBufferDays - 1),
      unitCost: expeditedUnitCost,
      totalCost: Number((orderQty * expeditedUnitCost).toFixed(2)),
      reliabilityPct: 99,
    },
    {
      vendorName: 'TSMSIDC Central Buffer Depot',
      tier: 'public_depot',
      leadTimeDays: depotLead,
      leadTimeBufferDays: supplierDelayDays + holidayBufferDays,
      unitCost: depotUnitCost,
      totalCost: Number((orderQty * depotUnitCost).toFixed(2)),
      reliabilityPct: 93,
    },
  ];

  const procurementCost = vendorQuotes[0].totalCost;
  const procSpeedScore = Math.max(5, 100 - fulfillmentHours * 0.75);
  const procCostScore = Math.max(10, 100 - (procurementCost / Math.max(1, orderQty)) * 0.1);
  const procScore = weightedScore(procSpeedScore, procCostScore, 20, 80);
  const arrivalDays = fulfillmentHours / 24;
  const arrivesBeforeStockout = arrivalDays <= targetForecast.daysUntilStockout;
  const procurementRejections: string[] = [];
  if (supplierDelayDays > 0 || holidayBufferDays > 0) {
    procurementRejections.push(
      `Includes +${supplierDelayDays + holidayBufferDays}d supply-corridor delay buffer`
    );
  }
  if (!arrivesBeforeStockout) {
    procurementRejections.push(
      `WILL_STOCKOUT_BEFORE_ARRIVAL: ETA ${arrivalDays.toFixed(1)}d exceeds ${targetForecast.daysUntilStockout}d remaining coverage`
    );
  }

  return {
    kind: 'emergency_procurement',
    title: `Emergency Vendor PO (${med.vendorName})`,
    score: procScore,
    estimatedCost: procurementCost,
    fulfillmentHours,
    wasteSavedValue: 0,
    feasible: arrivesBeforeStockout,
    rejectionReasons: procurementRejections,
    procurementDetail: {
      vendorName: med.vendorName,
      leadTimeDays: med.baseVendorLeadDays,
      leadTimeBufferDays: supplierDelayDays + holidayBufferDays,
      recommendedOrderQty: orderQty,
      unitCost: contractUnitCost,
      vendorQuotes,
    },
  };
}
