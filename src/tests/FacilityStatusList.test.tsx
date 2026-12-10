import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FacilityStatusList } from '../components/map/FacilityStatusList';
import { enrichFacilities } from '../components/map/facilityMapData';
import { STATUS_META } from '../components/map/mapConfig';
import { SupplyStateStore } from '../../server/engine/stateStore';

describe('FacilityStatusList (screen-reader text twin of the map)', () => {
  const snapshot = new SupplyStateStore().getSnapshot();
  const area = {
    id: 'a',
    label: 'Test',
    fullAddress: 'Test',
    zone: snapshot.facilities[0].zone,
    lat: snapshot.facilities[0].lat,
    lng: snapshot.facilities[0].lng,
  };
  const items = enrichFacilities(snapshot.facilities, snapshot.forecasts, area as never);

  it('lists every facility with its stock status, visually hidden', () => {
    render(<FacilityStatusList items={items} />);

    const list = screen.getByRole('list', { name: /facility stock status/i });
    expect(list.className).toContain('sr-only');

    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(snapshot.facilities.length);
    for (const item of items) {
      const row = rows.find((r) => r.textContent?.includes(item.facility.name));
      expect(row?.textContent).toContain(STATUS_META[item.pinStatus].label);
    }
  });
});
