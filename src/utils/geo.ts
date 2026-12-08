import { Facility, ForecastResult, HyderabadZone } from '../../shared/types';

export interface SimulatedArea {
  id: string;
  label: string;
  fullAddress: string;
  zone: HyderabadZone;
  lat: number;
  lng: number;
}

export const HYDERABAD_ZONES: Array<{ value: HyderabadZone; label: string }> = [
  { value: 'Charminar & Old City', label: 'Charminar & Old City' },
  { value: 'Jubilee & Banjara Hills', label: 'Jubilee & Banjara Hills' },
  { value: 'Secunderabad & Begumpet', label: 'Secunderabad' },
  { value: 'Somajiguda & Ameerpet', label: 'Somajiguda & Ameerpet' },
  { value: 'Gachibowli & HITEC City', label: 'Gachibowli & HITEC City' },
  { value: 'Balanagar & Kukatpally', label: 'Balanagar & Kukatpally' },
];

export const SIMULATED_AREAS: SimulatedArea[] = [
  {
    id: 'jubilee_hills',
    label: 'Jubilee Hills',
    fullAddress: 'Road No. 36, Jubilee Hills, Hyderabad, Telangana',
    zone: 'Jubilee & Banjara Hills',
    lat: 17.4225,
    lng: 78.4106,
  },
  {
    id: 'charminar',
    label: 'Charminar',
    fullAddress: 'Charminar Rd, Old City, Hyderabad, Telangana',
    zone: 'Charminar & Old City',
    lat: 17.3616,
    lng: 78.4747,
  },
  {
    id: 'banjara_hills',
    label: 'Banjara Hills',
    fullAddress: 'Road No. 12, Banjara Hills, Hyderabad, Telangana',
    zone: 'Jubilee & Banjara Hills',
    lat: 17.4156,
    lng: 78.4347,
  },
  {
    id: 'secunderabad',
    label: 'Secunderabad',
    fullAddress: 'Station Rd, Regimental Bazaar, Secunderabad, Telangana',
    zone: 'Secunderabad & Begumpet',
    lat: 17.4415,
    lng: 78.4878,
  },
  {
    id: 'somajiguda',
    label: 'Somajiguda',
    fullAddress: 'Raj Bhavan Rd, Somajiguda, Hyderabad, Telangana',
    zone: 'Somajiguda & Ameerpet',
    lat: 17.4241,
    lng: 78.4547,
  },
  {
    id: 'ameerpet',
    label: 'Ameerpet',
    fullAddress: 'NH 65 Main Rd, Ameerpet, Hyderabad, Telangana',
    zone: 'Somajiguda & Ameerpet',
    lat: 17.4375,
    lng: 78.4482,
  },
  {
    id: 'gachibowli',
    label: 'Gachibowli',
    fullAddress: 'Gachibowli Circle, Old Mumbai Hwy, Hyderabad, Telangana',
    zone: 'Gachibowli & HITEC City',
    lat: 17.4401,
    lng: 78.3489,
  },
  {
    id: 'madhapur',
    label: 'Madhapur / HITEC City',
    fullAddress: 'HI-TECH City Main Rd, Madhapur, Hyderabad, Telangana',
    zone: 'Gachibowli & HITEC City',
    lat: 17.4483,
    lng: 78.3915,
  },
  {
    id: 'balanagar',
    label: 'Balanagar',
    fullAddress: 'NH 65 Crossroads, Balanagar, Hyderabad, Telangana',
    zone: 'Balanagar & Kukatpally',
    lat: 17.4728,
    lng: 78.4488,
  },
  {
    id: 'kukatpally',
    label: 'Kukatpally',
    fullAddress: 'KPHB Main Rd, Kukatpally, Hyderabad, Telangana',
    zone: 'Balanagar & Kukatpally',
    lat: 17.4948,
    lng: 78.3996,
  },
];

const EXACT_GOOGLE_MAPS_HOSPITAL_QUERIES: Record<string, string> = {
  'Osmania General Hospital': 'Osmania General Hospital, Afzal Gunj, Hyderabad, Telangana',
  'Princess Esra Hospital': 'Princess Esra Hospital, Shalibanda, Hyderabad, Telangana',
  'Owaisi Hospital': 'Owaisi Hospital and Research Centre, Kanchanbagh, Hyderabad, Telangana',
  'Apollo Hospitals Jubilee Hills': 'Apollo Hospitals Jubilee Hills, Hyderabad, Telangana',
  'Care Hospitals': 'CARE Hospitals Banjara Hills, Road No 1, Hyderabad, Telangana',
  'Basavatarakam Cancer Hospital':
    'Basavatarakam Indo American Cancer Hospital, Banjara Hills, Hyderabad, Telangana',
  'Star Hospitals': 'Star Hospitals, Banjara Hills, Road No 10, Hyderabad, Telangana',
  'KIMS Hospital Secunderabad': 'KIMS Hospitals, Minister Road, Secunderabad, Telangana',
  'Gandhi Hospital': 'Gandhi Hospital, Musheerabad, Secunderabad, Telangana',
  'Yashoda Hospitals Secunderabad':
    'Yashoda Hospitals Secunderabad, Alexander Road, Secunderabad, Telangana',
  'Yashoda Hospitals Somajiguda':
    'Yashoda Hospitals Somajiguda, Raj Bhavan Road, Hyderabad, Telangana',
  'NIMS (Punjagutta)':
    "Nizam's Institute of Medical Sciences (NIMS), Punjagutta, Hyderabad, Telangana",
  'Aster Prime Hospital': 'Aster Prime Hospital, Ameerpet, Hyderabad, Telangana',
  'AIG Hospitals': 'AIG Hospitals, Mindspace Road, Gachibowli, Hyderabad, Telangana',
  'Continental Hospitals':
    'Continental Hospitals, Financial District, Nanakramguda, Hyderabad, Telangana',
  'Medicover Hospitals': 'Medicover Hospitals, Madhapur, HITEC City, Hyderabad, Telangana',
  'Remedy Hospital': 'Remedy Hospital, KPHB Colony, Kukatpally, Hyderabad, Telangana',
};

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

export interface RouteWaypoint {
  label: string;
  fullAddress?: string;
  zone: HyderabadZone;
  lat: number;
  lng: number;
}

export interface RoadDirectionStep {
  instruction: string;
  roadName: string;
  distanceKm: number;
}

export interface ComputedHyderabadRoute {
  mode: 'directions' | 'transfer';
  title: string;
  subtitle: string;
  origin: RouteWaypoint;
  destination: RouteWaypoint;
  resolvedOriginAddress: string;
  resolvedDestinationAddress: string;
  intermediateStops?: RouteWaypoint[];
  viaLabel: string;
  distanceKm: number;
  driveMinutes: number;
  steps: RoadDirectionStep[];
  polyline: Array<[number, number]>;
  googleMapsUrl: string;
  googleMapsPinUrl: string;
  isLiveRoadRoute?: boolean;
  proposalId?: string;
}

interface CorridorDef {
  viaLabel: string;
  primaryArterial: string;
  connectorRoad: string;
  junctionName: string;
  junctionLat: number;
  junctionLng: number;
}

const SAME_ZONE_CORRIDOR: Record<HyderabadZone, CorridorDef> = {
  'Charminar & Old City': {
    viaLabel: 'Pathergatti Rd & Inner Ring Rd',
    primaryArterial: 'Charminar Rd / Pathergatti Rd (NH 765)',
    connectorRoad: 'Afzal Gunj – Shalibanda Main Rd',
    junctionName: 'Nayapul / Madina Circle',
    junctionLat: 17.3672,
    junctionLng: 78.4754,
  },
  'Jubilee & Banjara Hills': {
    viaLabel: 'Banjara Hills Rd No. 12',
    primaryArterial: 'Banjara Hills Rd No. 12',
    connectorRoad: 'Jubilee Hills Rd No. 36 & KBR Park Rd',
    junctionName: 'KBR Park Junction',
    junctionLat: 17.4204,
    junctionLng: 78.4235,
  },
  'Secunderabad & Begumpet': {
    viaLabel: 'Minister Rd & RP Rd',
    primaryArterial: 'Minister Rd & Rashtrapathi Rd',
    connectorRoad: 'SP Rd / Paradise Circle',
    junctionName: 'Paradise Circle',
    junctionLat: 17.4414,
    junctionLng: 78.4867,
  },
  'Somajiguda & Ameerpet': {
    viaLabel: 'Raj Bhavan Rd & Panjagutta Flyover',
    primaryArterial: 'Raj Bhavan Rd',
    connectorRoad: 'NH 65 (Panjagutta – Ameerpet Main Rd)',
    junctionName: 'Panjagutta Crossroads',
    junctionLat: 17.4258,
    junctionLng: 78.4518,
  },
  'Gachibowli & HITEC City': {
    viaLabel: 'Gachibowli Flyover & HITEC Main Rd',
    primaryArterial: 'ISB Rd & Mindspace Rd',
    connectorRoad: 'HITEC City – Madhapur Main Rd',
    junctionName: 'Cyber Towers Junction',
    junctionLat: 17.4488,
    junctionLng: 78.3802,
  },
  'Balanagar & Kukatpally': {
    viaLabel: 'NH 65 (Mumbai Hwy)',
    primaryArterial: 'NH 65 via Balanagar Crossroads',
    connectorRoad: 'Kukatpally Y-Junction & KPHB Rd',
    junctionName: 'Moosapet Y-Junction',
    junctionLat: 17.4745,
    junctionLng: 78.4242,
  },
};

function zonePairKey(a: HyderabadZone, b: HyderabadZone): string {
  return [a, b].sort().join('||');
}

const INTER_ZONE_CORRIDORS: Record<string, CorridorDef> = {
  [zonePairKey('Charminar & Old City', 'Jubilee & Banjara Hills')]: {
    viaLabel: 'PVNR Expressway & Masab Tank',
    primaryArterial: 'PVNR Expressway (Elevated)',
    connectorRoad: 'Banjara Hills Rd No. 12 via Masab Tank Flyover',
    junctionName: 'Mehdipatnam / Masab Tank Flyover',
    junctionLat: 17.3992,
    junctionLng: 78.4508,
  },
  [zonePairKey('Charminar & Old City', 'Somajiguda & Ameerpet')]: {
    viaLabel: 'Nampally Rd & Khairatabad Flyover',
    primaryArterial: 'Afzal Gunj – Nampally Station Rd',
    connectorRoad: 'Khairatabad Flyover to Raj Bhavan Rd',
    junctionName: 'Lakdikapul Junction',
    junctionLat: 17.4055,
    junctionLng: 78.4638,
  },
  [zonePairKey('Charminar & Old City', 'Secunderabad & Begumpet')]: {
    viaLabel: 'Tank Bund Rd & Musheerabad Rd',
    primaryArterial: 'Tank Bund Rd (Hussain Sagar)',
    connectorRoad: 'Kavadiguda – Musheerabad Main Rd',
    junctionName: 'Lower Tank Bund Circle',
    junctionLat: 17.4165,
    junctionLng: 78.4775,
  },
  [zonePairKey('Charminar & Old City', 'Gachibowli & HITEC City')]: {
    viaLabel: 'PVNR Expressway & Inner Ring Rd',
    primaryArterial: 'PVNR Expressway / Inner Ring Rd (Attapur)',
    connectorRoad: 'Outer Ring Rd (ORR) Exit 18 toward Gachibowli',
    junctionName: 'Attapur Inner Ring Rd',
    junctionLat: 17.3865,
    junctionLng: 78.4215,
  },
  [zonePairKey('Charminar & Old City', 'Balanagar & Kukatpally')]: {
    viaLabel: 'Tank Bund Rd & NH 65',
    primaryArterial: 'Khairatabad – Panjagutta NH 65',
    connectorRoad: 'NH 65 (Erragadda – Balanagar Flyover)',
    junctionName: 'Panjagutta Flyover',
    junctionLat: 17.4275,
    junctionLng: 78.4545,
  },
  [zonePairKey('Jubilee & Banjara Hills', 'Somajiguda & Ameerpet')]: {
    viaLabel: 'Banjara Hills Rd No. 1 & Panjagutta',
    primaryArterial: 'Banjara Hills Rd No. 1',
    connectorRoad: 'Panjagutta Flyover onto Raj Bhavan Rd',
    junctionName: 'Panjagutta Flyover',
    junctionLat: 17.4242,
    junctionLng: 78.4488,
  },
  [zonePairKey('Jubilee & Banjara Hills', 'Secunderabad & Begumpet')]: {
    viaLabel: 'Necklace Rd & Begumpet Flyover',
    primaryArterial: 'Banjara Hills Rd No. 12 & Necklace Rd',
    connectorRoad: 'Begumpet Flyover (NH 65) toward Minister Rd',
    junctionName: 'Begumpet Greenlands Flyover',
    junctionLat: 17.4368,
    junctionLng: 78.4662,
  },
  [zonePairKey('Jubilee & Banjara Hills', 'Gachibowli & HITEC City')]: {
    viaLabel: 'Jubilee Rd No. 45 & Cable Bridge',
    primaryArterial: 'Jubilee Hills Rd No. 45',
    connectorRoad: 'Durgam Cheruvu Cable Bridge & Mindspace Rd',
    junctionName: 'Durgam Cheruvu Cable Bridge',
    junctionLat: 17.4316,
    junctionLng: 78.3878,
  },
  [zonePairKey('Jubilee & Banjara Hills', 'Balanagar & Kukatpally')]: {
    viaLabel: 'KBR Park Rd & NH 65 (Moosapet)',
    primaryArterial: 'Jubilee Checkpost – Yousufguda Main Rd',
    connectorRoad: 'NH 65 (Erragadda – Balanagar Crossroads)',
    junctionName: 'Erragadda NH 65',
    junctionLat: 17.4505,
    junctionLng: 78.4295,
  },
  [zonePairKey('Somajiguda & Ameerpet', 'Secunderabad & Begumpet')]: {
    viaLabel: 'Begumpet Flyover (NH 65)',
    primaryArterial: 'Greenlands – Begumpet Main Rd',
    connectorRoad: 'SP Rd / Paradise Flyover',
    junctionName: 'Begumpet Flyover',
    junctionLat: 17.4388,
    junctionLng: 78.4628,
  },
  [zonePairKey('Somajiguda & Ameerpet', 'Gachibowli & HITEC City')]: {
    viaLabel: 'Jubilee Checkpost & HITEC Main Rd',
    primaryArterial: 'Ameerpet – Jubilee Hills Rd No. 36',
    connectorRoad: 'Madhapur HITEC Main Rd & Gachibowli Flyover',
    junctionName: 'Jubilee Checkpost',
    junctionLat: 17.4338,
    junctionLng: 78.4042,
  },
  [zonePairKey('Somajiguda & Ameerpet', 'Balanagar & Kukatpally')]: {
    viaLabel: 'NH 65 (Mumbai Hwy)',
    primaryArterial: 'NH 65 (Ameerpet – SR Nagar)',
    connectorRoad: 'Sanathnagar – Balanagar Flyover',
    junctionName: 'SR Nagar NH 65',
    junctionLat: 17.4545,
    junctionLng: 78.4418,
  },
  [zonePairKey('Secunderabad & Begumpet', 'Gachibowli & HITEC City')]: {
    viaLabel: 'Begumpet Flyover & Jubilee Rd No. 36',
    primaryArterial: 'Begumpet Flyover to Panjagutta',
    connectorRoad: 'Jubilee Hills Rd No. 36 & Durgam Cheruvu Bridge',
    junctionName: 'Panjagutta – KBR Corridor',
    junctionLat: 17.4328,
    junctionLng: 78.4312,
  },
  [zonePairKey('Secunderabad & Begumpet', 'Balanagar & Kukatpally')]: {
    viaLabel: 'Paradise Circle & Bowenpally Rd',
    primaryArterial: 'Paradise Circle – Bowenpally Main Rd',
    connectorRoad: 'Balanagar Crossroads onto NH 65',
    junctionName: 'Bowenpally Junction',
    junctionLat: 17.4605,
    junctionLng: 78.4728,
  },
  [zonePairKey('Gachibowli & HITEC City', 'Balanagar & Kukatpally')]: {
    viaLabel: 'HITEC City Rd & Kukatpally Y-Junction',
    primaryArterial: 'HITEC City – KPHB Phase III Rd',
    connectorRoad: 'Kukatpally Y-Junction onto NH 65',
    junctionName: 'KPHB Junction',
    junctionLat: 17.4765,
    junctionLng: 78.3935,
  },
};

function getCorridorDef(fromZone: HyderabadZone, toZone: HyderabadZone): CorridorDef {
  if (fromZone === toZone) {
    return SAME_ZONE_CORRIDOR[fromZone];
  }
  return (
    INTER_ZONE_CORRIDORS[zonePairKey(fromZone, toZone)] ??
    SAME_ZONE_CORRIDOR[toZone]
  );
}

function cardinalDirection(fromLat: number, fromLng: number, toLat: number, toLng: number): string {
  const dLat = toLat - fromLat;
  const dLng = toLng - fromLng;
  const ns = Math.abs(dLat) > 0.004 ? (dLat > 0 ? 'north' : 'south') : '';
  const ew = Math.abs(dLng) > 0.004 ? (dLng > 0 ? 'east' : 'west') : '';
  return `${ns}${ew}` || 'ahead';
}

function resolveGoogleEndpoint(wp: RouteWaypoint): string {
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

export function computeHyderabadRoute(params: {
  mode: 'directions' | 'transfer';
  title: string;
  subtitle: string;
  origin: RouteWaypoint;
  destination: RouteWaypoint;
  intermediateStops?: RouteWaypoint[];
  proposalId?: string;
}): ComputedHyderabadRoute {
  const { mode, title, subtitle, origin, destination, intermediateStops = [], proposalId } =
    params;

  const stops = [origin, ...intermediateStops, destination];
  const polyline: Array<[number, number]> = [];
  let totalDistanceKm = 0;
  let totalMinutes = 0;

  const firstCorridor = getCorridorDef(origin.zone, stops[1].zone);

  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    const corridor = getCorridorDef(a.zone, b.zone);
    const seg = computeRoadDistanceAndDrive(a.lat, a.lng, b.lat, b.lng);
    totalDistanceKm += seg.distanceKm;
    totalMinutes += seg.driveMinutes;

    if (i === 0) polyline.push([a.lat, a.lng]);
    if (seg.distanceKm > 1.2) {
      const midLat = Number(((a.lat + b.lat + corridor.junctionLat * 2) / 4).toFixed(5));
      const midLng = Number(((a.lng + b.lng + corridor.junctionLng * 2) / 4).toFixed(5));
      polyline.push([midLat, midLng]);
    }
    polyline.push([b.lat, b.lng]);
  }

  const distanceKm = Number(totalDistanceKm.toFixed(1));
  const driveMinutes = Math.max(4, totalMinutes - Math.max(0, stops.length - 2) * 2);

  const steps: RoadDirectionStep[] = [];

  if (intermediateStops.length > 0) {
    const hop1Corridor = getCorridorDef(origin.zone, intermediateStops[0].zone);
    const hop1Dist = computeRoadDistanceAndDrive(
      origin.lat,
      origin.lng,
      intermediateStops[0].lat,
      intermediateStops[0].lng
    ).distanceKm;
    const hop2Corridor = getCorridorDef(
      intermediateStops[intermediateStops.length - 1].zone,
      destination.zone
    );
    const hop2Dist = Number(Math.max(0.5, distanceKm - hop1Dist).toFixed(1));

    steps.push({
      instruction: `Dispatch from ${origin.label} ${cardinalDirection(origin.lat, origin.lng, intermediateStops[0].lat, intermediateStops[0].lng)} via ${hop1Corridor.primaryArterial}`,
      roadName: hop1Corridor.primaryArterial,
      distanceKm: Number((hop1Dist * 0.6).toFixed(1)),
    });
    steps.push({
      instruction: `Cross ${hop1Corridor.junctionName} toward ${intermediateStops[0].label} cold-chain relay`,
      roadName: hop1Corridor.connectorRoad,
      distanceKm: Number((hop1Dist * 0.4).toFixed(1)),
    });
    steps.push({
      instruction: `Continue via ${hop2Corridor.primaryArterial} past ${hop2Corridor.junctionName}`,
      roadName: hop2Corridor.primaryArterial,
      distanceKm: Number((hop2Dist * 0.65).toFixed(1)),
    });
    steps.push({
      instruction: `Turn onto ${hop2Corridor.connectorRoad} and arrive at ${destination.label} Pharmacy Gate`,
      roadName: destination.label,
      distanceKm: Number((hop2Dist * 0.35).toFixed(1)),
    });
  } else {
    const dir = cardinalDirection(origin.lat, origin.lng, destination.lat, destination.lng);
    const d1 = Number(Math.max(0.2, distanceKm * 0.28).toFixed(1));
    const d2 = Number(Math.max(0.3, distanceKm * 0.44).toFixed(1));
    const d3 = Number(Math.max(0.2, distanceKm - d1 - d2).toFixed(1));

    steps.push({
      instruction: `Head ${dir} from ${origin.label} onto ${firstCorridor.primaryArterial}`,
      roadName: firstCorridor.primaryArterial,
      distanceKm: d1,
    });
    steps.push({
      instruction: `Continue past ${firstCorridor.junctionName} and take ${firstCorridor.connectorRoad}`,
      roadName: firstCorridor.connectorRoad,
      distanceKm: d2,
    });
    steps.push({
      instruction: `Approach ${destination.label} (${destination.zone.split(' & ')[0]}) emergency/pharmacy gate`,
      roadName: destination.label,
      distanceKm: d3,
    });
  }

  return {
    mode,
    title,
    subtitle,
    origin,
    destination,
    resolvedOriginAddress: resolveGoogleEndpoint(origin),
    resolvedDestinationAddress: resolveGoogleEndpoint(destination),
    intermediateStops,
    viaLabel: firstCorridor.viaLabel,
    distanceKm,
    driveMinutes,
    steps,
    polyline,
    googleMapsUrl: buildGoogleMapsDirectionsUrl(origin, destination),
    googleMapsPinUrl: buildGoogleMapsPinUrl(destination),
    isLiveRoadRoute: false,
    proposalId,
  };
}

interface OsrmStep {
  distance: number;
  duration: number;
  name?: string;
  ref?: string;
  maneuver?: {
    type?: string;
    modifier?: string;
  };
}

interface OsrmResponse {
  code?: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry?: {
      coordinates: Array<[number, number]>;
    };
    legs?: Array<{
      summary?: string;
      steps?: OsrmStep[];
    }>;
  }>;
}

function formatOsrmInstruction(
  step: OsrmStep,
  originLabel: string,
  destLabel: string
): string | null {
  const type = step.maneuver?.type ?? '';
  const modifier = step.maneuver?.modifier ?? '';
  const rawName = (step.name ?? '').trim();
  const rawRef = (step.ref ?? '').trim();
  const road =
    rawName && rawRef && !rawName.includes(rawRef)
      ? `${rawName} (${rawRef})`
      : rawName || rawRef || 'local road';

  if (type === 'depart') {
    return `Depart ${originLabel} onto ${road}`;
  }
  if (type === 'arrive') {
    return `Arrive at ${destLabel} hospital entrance`;
  }
  if (type === 'roundabout' || type === 'rotary' || type === 'exit roundabout') {
    return `Take exit from circle onto ${road}`;
  }
  if (type === 'fork' || type === 'off ramp' || type === 'on ramp') {
    const dir = modifier ? modifier.replace('_', ' ') : 'right';
    return `Keep ${dir} onto ${road}`;
  }
  if (type === 'new name' || type === 'continue') {
    return `Continue onto ${road}`;
  }
  const turnDir = modifier ? modifier.replace('_', ' ') : 'ahead';
  return `Turn ${turnDir} onto ${road}`;
}

export async function fetchOsrmHyderabadRoute(
  baseRoute: ComputedHyderabadRoute
): Promise<ComputedHyderabadRoute> {
  const waypoints = [
    baseRoute.origin,
    ...(baseRoute.intermediateStops ?? []),
    baseRoute.destination,
  ];
  const coordStr = waypoints
    .map((w) => `${w.lng.toFixed(6)},${w.lat.toFixed(6)}`)
    .join(';');

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 3200);

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return baseRoute;

    const data = (await res.json()) as OsrmResponse;
    const osrmRoute = data.routes?.[0];
    if (!osrmRoute || !osrmRoute.geometry?.coordinates?.length) {
      return baseRoute;
    }

    const polyline: Array<[number, number]> = osrmRoute.geometry.coordinates.map(
      ([lng, lat]) => [lat, lng]
    );
    const distanceKm = Math.max(0.2, Number((osrmRoute.distance / 1000).toFixed(1)));
    // Apply realistic Hyderabad urban traffic factor (1.35x free-flow + 2m dispatch/signal margin)
    const driveMinutes = Math.max(3, Math.round((osrmRoute.duration / 60) * 1.35 + 2));

    const allSteps = (osrmRoute.legs ?? []).flatMap((leg) => leg.steps ?? []);
    const significant = allSteps.filter((s, idx) => {
      const t = s.maneuver?.type;
      if (t === 'depart' || t === 'arrive') return true;
      if (idx === allSteps.length - 1) return true;
      return s.distance >= 90 && Boolean((s.name ?? '').trim() || (s.ref ?? '').trim());
    });

    // Condense to 3-4 clean steps while preserving start, major road steps, and arrival
    let picked: OsrmStep[] = significant;
    if (significant.length > 4) {
      const middle = significant.slice(1, -1).sort((a, b) => b.distance - a.distance).slice(0, 2);
      const middleSet = new Set(middle);
      picked = significant.filter(
        (s, idx) => idx === 0 || idx === significant.length - 1 || middleSet.has(s)
      );
    }

    const mappedSteps: RoadDirectionStep[] = [];
    for (const s of picked) {
      const instr = formatOsrmInstruction(
        s,
        baseRoute.origin.label,
        baseRoute.destination.label
      );
      if (!instr) continue;
      // Avoid duplicate consecutive identical road instructions
      if (
        mappedSteps.length > 0 &&
        mappedSteps[mappedSteps.length - 1].instruction === instr
      ) {
        mappedSteps[mappedSteps.length - 1].distanceKm = Number(
          (mappedSteps[mappedSteps.length - 1].distanceKm + s.distance / 1000).toFixed(1)
        );
        continue;
      }
      mappedSteps.push({
        instruction: instr,
        roadName: (s.name || s.ref || 'Hyderabad Arterial').trim(),
        distanceKm: Number(Math.max(0.1, s.distance / 1000).toFixed(1)),
      });
    }

    const summary = osrmRoute.legs
      ?.map((l) => l.summary?.trim())
      .filter(Boolean)
      .join(' → ');

    return {
      ...baseRoute,
      viaLabel: summary || baseRoute.viaLabel,
      distanceKm,
      driveMinutes,
      steps: mappedSteps.length >= 2 ? mappedSteps.slice(0, 4) : baseRoute.steps,
      polyline,
      isLiveRoadRoute: true,
    };
  } catch {
    return baseRoute;
  } finally {
    window.clearTimeout(timeoutId);
  }
}
