import { Facility, ForecastResult } from '../../../shared/types';
import {
  EXACT_GOOGLE_MAPS_HOSPITAL_QUERIES,
  RouteWaypoint,
} from './hyderabadData';

const EARTH_RADIUS_KM = 6371;
const HYDERABAD_ROAD_FACTOR = 1.28;
const AVG_CITY_SPEED_KMH = 24;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function computeRoadDistanceAndDrive(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): { distanceKm: number; driveMinutes: number } {
  const dLat = toRad(toLat - fromLat);
  const dLng = toRad(toLng - fromLng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(fromLat)) * Math.cos(toRad(toLat)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightKm = EARTH_RADIUS_KM * c;
  const roadKm = Math.max(0.4, Number((straightKm * HYDERABAD_ROAD_FACTOR).toFixed(1)));
  const driveMinutes = Math.max(3, Math.round((roadKm / AVG_CITY_SPEED_KMH) * 60 + 2));
  return { distanceKm: roadKm, driveMinutes };
}

export function getMatchingMedicinesForFacility(
  facilityId: string,
  query: string,
  forecasts: ForecastResult[]
): ForecastResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return forecasts.filter(
    (f) =>
      f.facilityId === facilityId &&
      (f.medicineName.toLowerCase().includes(q) || f.sku.toLowerCase().includes(q))
  );
}

export function facilityMatchesSearch(
  fac: Facility,
  query: string,
  forecasts: ForecastResult[]
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (
    fac.name.toLowerCase().includes(q) ||
    fac.city.toLowerCase().includes(q) ||
    (fac.fullAddress && fac.fullAddress.toLowerCase().includes(q)) ||
    fac.zone.toLowerCase().includes(q) ||
    fac.code.toLowerCase().includes(q)
  ) {
    return true;
  }
  return getMatchingMedicinesForFacility(fac.id, q, forecasts).length > 0;
}

export function cardinalDirection(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): string {
  const dLat = toLat - fromLat;
  const dLng = toLng - fromLng;
  const ns = Math.abs(dLat) > 0.004 ? (dLat > 0 ? 'north' : 'south') : '';
  const ew = Math.abs(dLng) > 0.004 ? (dLng > 0 ? 'east' : 'west') : '';
  return `${ns}${ew}` || 'ahead';
}

export function resolveGoogleEndpoint(wp: RouteWaypoint): string {
  if (wp.fullAddress && wp.fullAddress.trim()) {
    return `${wp.label}, ${wp.fullAddress.trim()}`;
  }
  const exactPlace = EXACT_GOOGLE_MAPS_HOSPITAL_QUERIES[wp.label];
  if (exactPlace) return exactPlace;
  return `${wp.label}, ${wp.zone.split(' & ')[0]}, Hyderabad, Telangana`;
}

export function buildGoogleMapsDirectionsUrl(
  origin: RouteWaypoint,
  destination: RouteWaypoint
): string {
  const originParam = encodeURIComponent(resolveGoogleEndpoint(origin));
  const destParam = encodeURIComponent(resolveGoogleEndpoint(destination));
  return `https://www.google.com/maps/dir/?api=1&origin=${originParam}&destination=${destParam}&travelmode=driving`;
}

export function buildGoogleMapsPinUrl(destination: RouteWaypoint): string {
  const query = encodeURIComponent(resolveGoogleEndpoint(destination));
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}
