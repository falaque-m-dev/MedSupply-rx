import { facilitySpec as f, type CitySpec } from './cityPack.ts';

const SOUTH = 'South Mumbai';
const CENTRAL = 'Central Mumbai';
const WEST = 'Western Suburbs';
const EAST = 'Eastern Suburbs';
const NAVI = 'Navi Mumbai & Thane';
const T = 'tertiary_hospital';

export const MUMBAI_SPEC: CitySpec = {
  info: {
    id: 'mumbai',
    name: 'Mumbai',
    state: 'Maharashtra',
    center: { lat: 19.076, lng: 72.8777 },
    zoom: 11,
    zones: [
      { value: SOUTH, label: SOUTH },
      { value: CENTRAL, label: CENTRAL },
      { value: WEST, label: WEST },
      { value: EAST, label: EAST },
      { value: NAVI, label: NAVI },
    ],
    areas: [
      {
        id: 'fort',
        label: 'Fort / CST',
        fullAddress: 'Dr D N Rd, Fort, Mumbai, Maharashtra',
        zone: SOUTH,
        lat: 18.94,
        lng: 72.835,
      },
      {
        id: 'parel',
        label: 'Parel',
        fullAddress: 'Dr E Borges Rd, Parel, Mumbai, Maharashtra',
        zone: CENTRAL,
        lat: 19.0,
        lng: 72.84,
      },
      {
        id: 'bandra',
        label: 'Bandra',
        fullAddress: 'Hill Rd, Bandra West, Mumbai, Maharashtra',
        zone: WEST,
        lat: 19.0596,
        lng: 72.8295,
      },
      {
        id: 'ghatkopar',
        label: 'Ghatkopar',
        fullAddress: 'LBS Marg, Ghatkopar West, Mumbai, Maharashtra',
        zone: EAST,
        lat: 19.086,
        lng: 72.908,
      },
      {
        id: 'vashi',
        label: 'Vashi',
        fullAddress: 'Sector 17, Vashi, Navi Mumbai, Maharashtra',
        zone: NAVI,
        lat: 19.077,
        lng: 72.998,
      },
    ],
    defaultAreaId: 'fort',
  },
  codePrefix: 'MUM',
  vendorSuffix: 'Bhiwandi Hub',
  holiday: 'Ganeshotsav',
  carriers: {
    cold: ['Harbour Cold Express', 'Eastern Express Reefer', 'Sion Cryo Line', 'Marine Drive Cold Courier'],
    ambient: ['Mumbai Local Shuttle', 'Western Line Van', 'LBS Marg Link', 'Sea Link Courier'],
  },
  facilities: [
    f('KEM Hospital', 'Parel', 'Acharya Donde Marg, Parel', CENTRAL, 19.0023, 72.841, T, true, 1800, 93),
    f('Sir J.J. Hospital', 'Byculla', 'Sir J.J. Rd, Nagpada, Byculla', SOUTH, 18.9635, 72.833, T, true, 1350, 90),
    f('St George Hospital', 'Fort', 'P D Mello Rd, near CST', SOUTH, 18.94, 72.835, T, true, 400, 70),
    f('Lokmanya Tilak Municipal Hospital', 'Sion', 'Dr Babasaheb Ambedkar Rd, Sion', CENTRAL, 19.037, 72.862, T, true, 1400, 91),
    f('B.Y.L. Nair Hospital', 'Mumbai Central', 'Dr A L Nair Rd, Mumbai Central', SOUTH, 18.9714, 72.8201, T, true, 1000, 86),
    f('Tata Memorial Hospital', 'Parel', 'Dr E Borges Rd, Parel', CENTRAL, 19.0043, 72.8426, T, true, 700, 80),
    f('Lilavati Hospital', 'Bandra', 'A-791, Bandra Reclamation, Bandra West', WEST, 19.051, 72.829, T, true, 323, 85),
    f('Kokilaben Dhirubhai Ambani Hospital', 'Andheri', 'Rao Saheb Achutrao Patwardhan Marg, Four Bungalows', WEST, 19.131, 72.825, T, true, 750, 88),
    f('Cooper Hospital', 'Vile Parle', 'Juhu Rd, JVPD Scheme, Vile Parle West', WEST, 19.105, 72.837, T, false, 600, 62),
    f('Rajawadi Hospital', 'Ghatkopar', 'Rajawadi Hospital Rd, Ghatkopar East', EAST, 19.083, 72.902, T, false, 700, 60),
    f('Civil Hospital Thane', 'Thane', 'Kalwa, Thane West', NAVI, 19.195, 72.977, T, false, 500, 58),
    f('MGM Hospital Vashi', 'Vashi', 'Sector 10A, Vashi', NAVI, 19.072, 73.001, T, true, 600, 76),
    f('Dharavi Urban Health Centre', 'Dharavi', 'Kala Killa, Dharavi', CENTRAL, 19.043, 72.853, 'rural_clinic', false, 30, 15),
    f('BMC Central Medical Stores Depot', 'Byculla', 'Ghodapdeo Rd, Byculla', SOUTH, 18.981, 72.833, 'regional_hub', true, 0, 0),
    f('P. D. Hinduja Hospital', 'Mahim', 'Veer Savarkar Marg, Mahim West', CENTRAL, 19.033, 72.8405, T, true, 500, 80),
    f('Nanavati Max Super Speciality Hospital', 'Vile Parle', 'S.V. Rd, Vile Parle West', WEST, 19.099, 72.842, T, true, 350, 80),
    f('Bombay Hospital', 'Marine Lines', 'New Marine Lines, Marine Lines', SOUTH, 18.944, 72.829, T, true, 830, 84),
    f('Govandi Urban Health Centre', 'Govandi', 'Shivaji Nagar, Govandi East', EAST, 19.055, 72.915, 'rural_clinic', false, 30, 15),
    f('Airoli Primary Health Centre', 'Airoli', 'Sector 3, Airoli', NAVI, 19.158, 72.999, 'rural_clinic', false, 30, 15),
  ],
  donors: [1, 3],
  hotspots: [
    [4, 'MED-DOLO650'],
    [9, 'MED-ORS'],
    [7, 'MED-NOR4'],
    [0, 'MED-NS1'],
  ],
  clusterFacility: 3,
  icuFacility: 0,
};
