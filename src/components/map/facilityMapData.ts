import { DecisionProposal, Facility, ForecastResult, HyderabadZone } from '../../../shared/types';
import { SimulatedArea, computeRoadDistanceAndDrive } from '../../utils/geo';
import { FacilityPinStatus } from './mapConfig';

export interface EnrichedFacility {
  facility: Facility;
  totalUnits: number;
  pinStatus: FacilityPinStatus;
  distanceKm: number;
  driveMinutes: number;
}

export function enrichFacilities(
  facilities: Facility[],
  forecasts: ForecastResult[],
  currentArea: SimulatedArea
): EnrichedFacility[] {
  return facilities
    .map((facility) => {
      const items = forecasts.filter((f) => f.facilityId === facility.id);
      const totalUnits = items.reduce((s, f) => s + f.currentStock, 0);
      const criticalCount = items.filter((f) => f.riskLevel === 'critical').length;
      const warningCount = items.filter((f) => f.riskLevel === 'warning').length;
      const pinStatus: FacilityPinStatus =
        criticalCount > 0 ? 'critical' : warningCount > 0 ? 'warning' : 'surplus';
      const { distanceKm, driveMinutes } = computeRoadDistanceAndDrive(
        currentArea.lat,
        currentArea.lng,
        facility.lat,
        facility.lng
      );

      return {
        facility,
        totalUnits,
        pinStatus,
        distanceKm,
        driveMinutes,
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

export interface IncomingTransfer {
  proposal: DecisionProposal;
  fromFacility: Facility;
  targetFacility: Facility;
  distanceKm: number;
  driveMinutes: number;
  quantity: number;
}

export function findIncomingCrossZoneTransfers(
  proposals: DecisionProposal[],
  selectedZone: HyderabadZone | null,
  facilityById: Map<string, Facility>
): IncomingTransfer[] {
  if (!selectedZone) return [];
  const results: IncomingTransfer[] = [];
  const seenKeys = new Set<string>();

  for (const prop of proposals) {
    if (prop.status === 'rejected') continue;
    const targetFac = facilityById.get(prop.targetFacilityId);
    if (!targetFac || targetFac.zone !== selectedZone) continue;

    const opt =
      prop.status === 'approved' && prop.executionPacket?.legs
        ? { legs: prop.executionPacket.legs }
        : prop.options.find(
            (o) =>
              o.kind === 'inter_facility_transfer' &&
              o.feasible &&
              o.legs &&
              o.legs.length > 0
          );

    if (!opt?.legs) continue;
    for (const leg of opt.legs) {
      const fromFac = facilityById.get(leg.fromFacilityId);
      if (!fromFac || fromFac.zone === selectedZone) continue;
      const key = `${prop.id}-${fromFac.id}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      const { distanceKm, driveMinutes } = computeRoadDistanceAndDrive(
        fromFac.lat,
        fromFac.lng,
        targetFac.lat,
        targetFac.lng
      );
      results.push({
        proposal: prop,
        fromFacility: fromFac,
        targetFacility: targetFac,
        distanceKm,
        driveMinutes,
        quantity: leg.quantity,
      });
    }
  }

  return results;
}

export function findActiveTransferEdges(
  facilities: Facility[],
  proposals: DecisionProposal[]
): Set<string> {
  const set = new Set<string>();
  for (const prop of proposals) {
    if (prop.status === 'rejected') continue;
    const opt =
      prop.status === 'approved' && prop.executionPacket?.legs
        ? { legs: prop.executionPacket.legs }
        : prop.recommendedOptionKind === 'inter_facility_transfer'
          ? prop.options.find((o) => o.kind === 'inter_facility_transfer' && o.feasible)
          : undefined;
    if (opt?.legs) {
      for (const leg of opt.legs) {
        for (let i = 0; i < leg.routePathNames.length - 1; i++) {
          const from = facilities.find((f) => f.name === leg.routePathNames[i]);
          const to = facilities.find((f) => f.name === leg.routePathNames[i + 1]);
          if (from && to) set.add(`${from.id}->${to.id}`);
        }
      }
    }
  }
  return set;
}
