import { HyderabadZone } from '../../../shared/types';

export interface SimulatedArea {
  id: string;
  label: string;
  fullAddress: string;
  zone: HyderabadZone;
  lat: number;
  lng: number;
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

export interface CorridorDef {
  viaLabel: string;
  primaryArterial: string;
  connectorRoad: string;
  junctionName: string;
  junctionLat: number;
  junctionLng: number;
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

export const EXACT_GOOGLE_MAPS_HOSPITAL_QUERIES: Record<string, string> = {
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

export function getCorridorDef(fromZone: HyderabadZone, toZone: HyderabadZone): CorridorDef {
  if (fromZone === toZone) {
    return SAME_ZONE_CORRIDOR[fromZone];
  }
  return (
    INTER_ZONE_CORRIDORS[zonePairKey(fromZone, toZone)] ??
    SAME_ZONE_CORRIDOR[toZone]
  );
}
