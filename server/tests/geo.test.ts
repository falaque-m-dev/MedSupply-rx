import assert from 'node:assert/strict';
import { test } from 'vitest';
import { SEED_FACILITIES } from '../engine/seedData.ts';
import { getCityPack } from '../engine/cities/index.ts';

const SIMULATED_AREAS = getCityPack('hyderabad').info.areas;
import { computeForecasts } from '../engine/forecaster.ts';
import {
  SEED_BATCHES,
  SEED_CATALOG,
  SEED_CONSUMPTION,
  SEED_SCENARIOS,
  SEED_SIGNALS,
} from '../engine/seedData.ts';
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsPinUrl,
  computeRoute,
  computeRoadDistanceAndDrive,
  facilityMatchesSearch,
} from '../../src/utils/geo.ts';

test('geo utilities: every seeded Hyderabad facility and area has verified address & coordinates', () => {
  assert.equal(SEED_FACILITIES.length, 19);
  for (const fac of SEED_FACILITIES) {
    assert.ok(fac.fullAddress && fac.fullAddress.length > 10, `${fac.name} missing fullAddress`);
    assert.ok(fac.lat >= 17.2 && fac.lat <= 17.6, `${fac.name} invalid lat`);
    assert.ok(fac.lng >= 78.2 && fac.lng <= 78.7, `${fac.name} invalid lng`);
  }

  for (const area of SIMULATED_AREAS) {
    assert.ok(area.fullAddress.includes('Telangana'), `${area.label} missing Telangana address`);
    assert.ok(area.lat >= 17.2 && area.lat <= 17.6);
    assert.ok(area.lng >= 78.2 && area.lng <= 78.7);
  }
});

test('geo utilities: computeRoadDistanceAndDrive scales road factor & realistic drive time', () => {
  const charminar = SIMULATED_AREAS.find((a) => a.id === 'charminar')!;
  const jubilee = SIMULATED_AREAS.find((a) => a.id === 'jubilee_hills')!;

  const samePoint = computeRoadDistanceAndDrive(charminar.lat, charminar.lng, charminar.lat, charminar.lng);
  assert.equal(samePoint.distanceKm, 0.4);
  assert.ok(samePoint.driveMinutes >= 3);

  const crossCity = computeRoadDistanceAndDrive(charminar.lat, charminar.lng, jubilee.lat, jubilee.lng);
  assert.ok(crossCity.distanceKm > 8 && crossCity.distanceKm < 20);
  assert.ok(crossCity.driveMinutes >= 20 && crossCity.driveMinutes <= 60);
});

test('geo utilities: Google Maps directions & pin URLs use full verified facility addresses', () => {
  const originArea = SIMULATED_AREAS.find((a) => a.id === 'charminar')!;
  const osmania = SEED_FACILITIES.find((f) => f.name === 'Osmania General Hospital')!;

  const originWp = {
    label: originArea.label,
    fullAddress: originArea.fullAddress,
    zone: originArea.zone,
    lat: originArea.lat,
    lng: originArea.lng,
  };
  const destWp = {
    label: osmania.name,
    fullAddress: osmania.fullAddress,
    zone: osmania.zone,
    lat: osmania.lat,
    lng: osmania.lng,
  };

  const dirUrl = new URL(buildGoogleMapsDirectionsUrl(originWp, destWp));
  assert.equal(dirUrl.origin, 'https://www.google.com');
  assert.equal(dirUrl.pathname, '/maps/dir/');
  assert.equal(dirUrl.searchParams.get('api'), '1');
  assert.equal(dirUrl.searchParams.get('travelmode'), 'driving');
  assert.ok(dirUrl.searchParams.get('origin')?.includes(originArea.fullAddress));
  assert.ok(dirUrl.searchParams.get('destination')?.includes(osmania.name));
  assert.ok(dirUrl.searchParams.get('destination')?.includes(osmania.fullAddress!));

  const pinUrl = new URL(buildGoogleMapsPinUrl(destWp));
  assert.equal(pinUrl.origin, 'https://www.google.com');
  assert.equal(pinUrl.pathname, '/maps/search/');
  assert.ok(pinUrl.searchParams.get('query')?.includes(osmania.fullAddress!));
});

test('geo utilities: computeRoute & facilityMatchesSearch resolve corridors and SKUs cleanly', () => {
  const apollo = SEED_FACILITIES.find((f) => f.name.includes('Apollo'))!;
  const gandhi = SEED_FACILITIES.find((f) => f.name.includes('Gandhi'))!;

  const route = computeRoute({
    mode: 'transfer',
    title: 'Transfer Corridor',
    subtitle: 'Safe FEFO relay',
    origin: {
      label: apollo.name,
      fullAddress: apollo.fullAddress,
      zone: apollo.zone,
      lat: apollo.lat,
      lng: apollo.lng,
    },
    destination: {
      label: gandhi.name,
      fullAddress: gandhi.fullAddress,
      zone: gandhi.zone,
      lat: gandhi.lat,
      lng: gandhi.lng,
    },
  });

  assert.ok(route.polyline.length >= 2);
  assert.ok(route.steps.length === 3);
  assert.ok(route.resolvedOriginAddress.includes(apollo.fullAddress!));
  assert.ok(route.resolvedDestinationAddress.includes(gandhi.fullAddress!));

  const forecasts = computeForecasts(
    SEED_FACILITIES,
    SEED_CATALOG,
    SEED_BATCHES,
    SEED_CONSUMPTION,
    SEED_SIGNALS,
    SEED_SCENARIOS
  );
  assert.equal(facilityMatchesSearch(apollo, 'Jubilee', forecasts), true);
  assert.equal(facilityMatchesSearch(apollo, 'NonExistentXYZ999', forecasts), false);
});
