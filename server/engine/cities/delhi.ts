import { facilitySpec as f, type CitySpec } from './cityPack.ts';

const CENTRAL = 'Central & New Delhi';
const SOUTH = 'South Delhi';
const NORTH = 'North & Civil Lines';
const EAST = 'East Delhi & Shahdara';
const WEST = 'West Delhi & Dwarka';
const T = 'tertiary_hospital';

export const DELHI_SPEC: CitySpec = {
  info: {
    id: 'delhi',
    name: 'Delhi',
    state: 'Delhi NCT',
    center: { lat: 28.6139, lng: 77.209 },
    zoom: 11,
    zones: [
      { value: CENTRAL, label: CENTRAL },
      { value: SOUTH, label: SOUTH },
      { value: NORTH, label: 'North Delhi' },
      { value: EAST, label: EAST },
      { value: WEST, label: WEST },
    ],
    areas: [
      {
        id: 'connaught_place',
        label: 'Connaught Place',
        fullAddress: 'Connaught Place, New Delhi, Delhi',
        zone: CENTRAL,
        lat: 28.6315,
        lng: 77.2167,
      },
      {
        id: 'ansari_nagar',
        label: 'AIIMS / Ansari Nagar',
        fullAddress: 'Sri Aurobindo Marg, Ansari Nagar, New Delhi, Delhi',
        zone: SOUTH,
        lat: 28.5672,
        lng: 77.21,
      },
      {
        id: 'civil_lines',
        label: 'Civil Lines',
        fullAddress: 'Alipur Rd, Civil Lines, Delhi',
        zone: NORTH,
        lat: 28.681,
        lng: 77.225,
      },
      {
        id: 'dilshad_garden',
        label: 'Dilshad Garden',
        fullAddress: 'Dilshad Garden, Shahdara, Delhi',
        zone: EAST,
        lat: 28.676,
        lng: 77.32,
      },
      {
        id: 'dwarka',
        label: 'Dwarka',
        fullAddress: 'Sector 9, Dwarka, New Delhi, Delhi',
        zone: WEST,
        lat: 28.5921,
        lng: 77.046,
      },
    ],
    defaultAreaId: 'connaught_place',
  },
  codePrefix: 'DEL',
  vendorSuffix: 'Okhla Hub',
  holiday: 'Diwali',
  carriers: {
    cold: ['Okhla Cold Express', 'Ring Road Reefer', 'Yamuna Cryo Line', 'Lutyens Cold Courier'],
    ambient: ['Delhi Metro Shuttle', 'Ring Road Medical Van', 'NH-48 Link', 'Old Delhi Courier'],
  },
  facilities: [
    f('AIIMS New Delhi', 'Ansari Nagar', 'Sri Aurobindo Marg, Ansari Nagar East', SOUTH, 28.5672, 77.21, T, true, 2400, 92),
    f('Safdarjung Hospital', 'Safdarjung', 'Ansari Nagar West, Ring Rd', SOUTH, 28.5688, 77.2063, T, true, 1600, 88),
    f('Dr. Ram Manohar Lohia Hospital', 'Connaught Place', 'Baba Kharak Singh Marg', CENTRAL, 28.6254, 77.1983, T, true, 1500, 85),
    f('Lok Nayak Hospital', 'Delhi Gate', 'Jawaharlal Nehru Marg', CENTRAL, 28.641, 77.237, T, true, 2000, 94),
    f('Sir Ganga Ram Hospital', 'Old Rajinder Nagar', 'Sir Ganga Ram Hospital Marg', CENTRAL, 28.6385, 77.1895, T, true, 675, 81),
    f('Hindu Rao Hospital', 'Malka Ganj', 'Malka Ganj Rd', NORTH, 28.683, 77.209, T, false, 750, 60),
    f('Guru Teg Bahadur Hospital', 'Dilshad Garden', 'Dilshad Garden Rd', EAST, 28.685, 77.315, T, true, 1500, 89),
    f('Lal Bahadur Shastri Hospital', 'Khichripur', 'Khichripur, Mayur Vihar Phase 1', EAST, 28.624, 77.301, T, false, 300, 55),
    f('Deen Dayal Upadhyay Hospital', 'Hari Nagar', 'Hari Nagar, Najafgarh Rd', WEST, 28.643, 77.11, T, true, 700, 78),
    f('Acharya Bhikshu Hospital', 'Moti Nagar', 'Moti Nagar, Najafgarh Rd', WEST, 28.658, 77.148, T, false, 250, 50),
    f('Indira Gandhi Hospital', 'Dwarka', 'Sector 9, Dwarka', WEST, 28.588, 77.046, T, false, 400, 55),
    f('Mehrauli Primary Health Centre', 'Mehrauli', 'Mehrauli Village Rd', SOUTH, 28.519, 77.185, 'rural_clinic', false, 40, 20),
    f('Bawana Community Health Centre', 'Bawana', 'Bawana Industrial Area Rd', NORTH, 28.795, 77.045, 'rural_clinic', false, 45, 18),
    f('GNCTD Central Medical Store Depot', 'Karol Bagh', 'Dev Nagar, Karol Bagh', CENTRAL, 28.65, 77.188, 'regional_hub', true, 0, 0),
    f('Max Super Speciality Hospital Saket', 'Saket', 'Press Enclave Marg, Saket', SOUTH, 28.5275, 77.2115, T, true, 530, 82),
    f('Rajiv Gandhi Super Speciality Hospital', 'Tahirpur', 'Tahirpur, Dilshad Garden', EAST, 28.6978, 77.2985, T, true, 650, 72),
    f('Dr. Baba Saheb Ambedkar Hospital', 'Rohini', 'Sector 6, Rohini', NORTH, 28.7133, 77.1138, T, true, 750, 80),
    f('Aruna Asaf Ali Government Hospital', 'Civil Lines', 'Rajpur Rd, Civil Lines', NORTH, 28.6865, 77.22, T, false, 150, 45),
    f('Najafgarh Primary Health Centre', 'Najafgarh', 'Najafgarh Rd, Najafgarh', WEST, 28.609, 76.9798, 'rural_clinic', false, 35, 15),
  ],
  donors: [1, 4],
  hotspots: [
    [3, 'MED-DOLO650'],
    [6, 'MED-ORS'],
    [8, 'MED-INS'],
    [2, 'MED-NS1'],
  ],
  clusterFacility: 3,
  icuFacility: 0,
};
