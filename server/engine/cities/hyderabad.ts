import type { CityInfo } from '../../../shared/types.ts';
import { SEED_BATCHES } from '../seed/batches.ts';
import { SEED_CATALOG } from '../seed/catalog.ts';
import { SEED_CONSUMPTION } from '../seed/consumption.ts';
import { SEED_FACILITIES } from '../seed/facilities.ts';
import { SEED_ROUTES } from '../seed/routes.ts';
import { SEED_SCENARIOS } from '../seed/scenarios.ts';
import { SEED_SIGNALS } from '../seed/signals.ts';
import type { CityPack } from './cityPack.ts';

const ZONES: CityInfo['zones'] = [
  { value: 'Charminar & Old City', label: 'Charminar & Old City' },
  { value: 'Jubilee & Banjara Hills', label: 'Jubilee & Banjara Hills' },
  { value: 'Secunderabad & Begumpet', label: 'Secunderabad' },
  { value: 'Somajiguda & Ameerpet', label: 'Somajiguda & Ameerpet' },
  { value: 'Gachibowli & HITEC City', label: 'Gachibowli & HITEC City' },
  { value: 'Balanagar & Kukatpally', label: 'Balanagar & Kukatpally' },
];

const AREAS: CityInfo['areas'] = [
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


export const HYDERABAD_PACK: CityPack = {
  info: {
    id: 'hyderabad',
    name: 'Hyderabad',
    state: 'Telangana',
    center: { lat: 17.3616, lng: 78.4747 },
    zoom: 13,
    zones: ZONES,
    areas: AREAS,
    defaultAreaId: 'charminar',
    facilityCount: SEED_FACILITIES.length,
  },
  facilities: SEED_FACILITIES,
  routes: SEED_ROUTES,
  catalog: SEED_CATALOG,
  batches: SEED_BATCHES,
  consumption: SEED_CONSUMPTION,
  scenarios: SEED_SCENARIOS,
  signals: SEED_SIGNALS,
};
