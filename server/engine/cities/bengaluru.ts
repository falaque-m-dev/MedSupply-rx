import { facilitySpec as f, type CitySpec } from './cityPack.ts';

const CENTRAL = 'Central Bengaluru';
const SOUTH = 'South Bengaluru';
const NORTH = 'North Bengaluru';
const EAST = 'East Bengaluru';
const WEST = 'West Bengaluru';
const T = 'tertiary_hospital';

export const BENGALURU_SPEC: CitySpec = {
  info: {
    id: 'bengaluru',
    name: 'Bengaluru',
    state: 'Karnataka',
    center: { lat: 12.9716, lng: 77.5946 },
    zoom: 11,
    zones: [
      { value: CENTRAL, label: CENTRAL },
      { value: SOUTH, label: SOUTH },
      { value: NORTH, label: NORTH },
      { value: EAST, label: EAST },
      { value: WEST, label: WEST },
    ],
    areas: [
      {
        id: 'shivajinagar',
        label: 'Shivajinagar',
        fullAddress: 'Infantry Rd, Shivajinagar, Bengaluru, Karnataka',
        zone: CENTRAL,
        lat: 12.9857,
        lng: 77.6057,
      },
      {
        id: 'jayanagar',
        label: 'Jayanagar',
        fullAddress: '4th Block, Jayanagar, Bengaluru, Karnataka',
        zone: SOUTH,
        lat: 12.925,
        lng: 77.5938,
      },
      {
        id: 'hebbal',
        label: 'Hebbal',
        fullAddress: 'Bellary Rd, Hebbal, Bengaluru, Karnataka',
        zone: NORTH,
        lat: 13.0358,
        lng: 77.597,
      },
      {
        id: 'indiranagar',
        label: 'Indiranagar',
        fullAddress: '100 Feet Rd, Indiranagar, Bengaluru, Karnataka',
        zone: EAST,
        lat: 12.9719,
        lng: 77.6412,
      },
      {
        id: 'rajajinagar',
        label: 'Rajajinagar',
        fullAddress: 'Dr Rajkumar Rd, Rajajinagar, Bengaluru, Karnataka',
        zone: WEST,
        lat: 12.991,
        lng: 77.552,
      },
    ],
    defaultAreaId: 'shivajinagar',
  },
  codePrefix: 'BLR',
  vendorSuffix: 'Peenya Hub',
  holiday: 'Ugadi',
  carriers: {
    cold: ['Outer Ring Road Reefer', 'Peenya Cold Express', 'Silk Board Cryo Line', 'Namma Cold Courier'],
    ambient: ['Bengaluru Metro Shuttle', 'Hosur Road Van', 'Tumkur Road Link', 'Cubbon Park Courier'],
  },
  facilities: [
    f('Victoria Hospital', 'K.R. Market', 'Fort Rd, near K.R. Market', CENTRAL, 12.963, 77.573, T, true, 1200, 90),
    f('Bowring and Lady Curzon Hospital', 'Shivajinagar', 'Shivajinagar, Hospital Rd', CENTRAL, 12.986, 77.604, T, true, 500, 75),
    f('NIMHANS', 'Hosur Road', 'Hosur Rd, Lakkasandra', SOUTH, 12.943, 77.597, T, true, 900, 70),
    f('Sri Jayadeva Institute of Cardiovascular Sciences', 'Jayanagar', '9th Block, Bannerghatta Rd', SOUTH, 12.917, 77.599, T, true, 1000, 92),
    f("St. John's Medical College Hospital", 'Koramangala', 'Sarjapur Rd, John Nagar', EAST, 12.93, 77.62, T, true, 1350, 88),
    f('Manipal Hospital Old Airport Road', 'Old Airport Road', 'HAL Airport Rd, Kodihalli', EAST, 12.9585, 77.645, T, true, 600, 87),
    f('Kidwai Memorial Institute of Oncology', 'Wilson Garden', 'Dr M H Marigowda Rd', SOUTH, 12.936, 77.595, T, true, 500, 78),
    f('Columbia Asia Hospital Hebbal', 'Hebbal', 'Kirloskar Business Park, Bellary Rd', NORTH, 13.048, 77.594, T, true, 200, 70),
    f('Sanjay Gandhi Institute of Trauma and Orthopaedics', 'Jayanagar', '4th Block, 100 Feet Rd', SOUTH, 12.935, 77.597, T, false, 300, 60),
    f('ESI Model Hospital Rajajinagar', 'Rajajinagar', 'Rajajinagar 2nd Block, Dr Rajkumar Rd', WEST, 12.992, 77.552, T, false, 500, 60),
    f('Rajarajeshwari Medical College Hospital', 'Kambipura', 'Kambipura, Mysore Rd', WEST, 12.903, 77.47, T, false, 900, 66),
    f('Whitefield Primary Health Centre', 'Whitefield', 'ITPL Main Rd, Whitefield', EAST, 12.97, 77.75, 'rural_clinic', false, 40, 20),
    f('Yelahanka Community Health Centre', 'Yelahanka', 'Yelahanka New Town', NORTH, 13.1, 77.596, 'rural_clinic', false, 30, 15),
    f('KDLWS Medical Depot Yeshwanthpur', 'Yeshwanthpur', 'Tumkur Rd, Yeshwanthpur', NORTH, 13.023, 77.55, 'regional_hub', true, 0, 0),
    f('Narayana Health City', 'Bommasandra', 'Hosur Rd, Bommasandra', SOUTH, 12.807, 77.689, T, true, 1400, 85),
    f('Apollo Hospital Bannerghatta Road', 'Bannerghatta Road', 'Bannerghatta Rd, Sahyadri Layout', SOUTH, 12.895, 77.599, T, true, 250, 82),
    f('M.S. Ramaiah Memorial Hospital', 'Mathikere', 'MSR Nagar, New BEL Rd', NORTH, 13.031, 77.565, T, true, 1000, 84),
    f("Vani Vilas Women and Children's Hospital", 'K.R. Market', 'Fort Rd, K.R. Market', CENTRAL, 12.962, 77.574, T, false, 500, 60),
    f('Hesaraghatta Primary Health Centre', 'Hesaraghatta', 'Hesaraghatta Main Rd', NORTH, 13.138, 77.485, 'rural_clinic', false, 30, 15),
  ],
  donors: [3, 4],
  hotspots: [
    [0, 'MED-DOLO650'],
    [9, 'MED-ORS'],
    [5, 'MED-INS'],
    [2, 'MED-NS1'],
  ],
  clusterFacility: 0,
  icuFacility: 3,
};
