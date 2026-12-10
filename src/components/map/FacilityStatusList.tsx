import React from 'react';
import { EnrichedFacility } from './facilityMapData';
import { STATUS_META } from './mapConfig';

export const FacilityStatusList: React.FC<{ items: EnrichedFacility[] }> = ({ items }) => (
  <ul className="sr-only" aria-label="Facility stock status">
    {items.map(({ facility, pinStatus, distanceKm, driveMinutes }) => (
      <li key={facility.id}>
        {facility.name}: {STATUS_META[pinStatus].label}, {distanceKm} km, about {driveMinutes}{' '}
        minutes by road
      </li>
    ))}
  </ul>
);
