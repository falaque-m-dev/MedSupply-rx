import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CityId } from '../../shared/types';
import { SupplyStateStore } from '../../server/engine/stateStore';
import { useCities } from '../hooks/useCities';
import { useMapNavigation } from '../hooks/useMapNavigation';
import { useNetworkState } from '../hooks/useNetworkState';
import { useScopedNetwork } from '../hooks/useScopedNetwork';
import { computeRoute } from '../utils/geo';

const CITIES: CityId[] = ['hyderabad', 'delhi', 'mumbai', 'bengaluru'];
const snap = (id: CityId) => new SupplyStateStore(id).getSnapshot();
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('useMapNavigation', () => {
  for (const id of CITIES) {
    it(`homes on the ${id} default area and zone`, () => {
      const snapshot = snap(id);
      const { result } = renderHook(() =>
        useMapNavigation({ snapshot, setSelectedProposal: vi.fn(), setActiveTab: vi.fn() })
      );
      const home = snapshot.city.areas.find((a) => a.id === snapshot.city.defaultAreaId)!;
      expect(result.current.currentArea.id).toBe(home.id);
      expect(result.current.selectedZone).toBe(home.zone);
    });
  }

  it('re-homes when the city changes and follows area and zone picks', () => {
    let snapshot = snap('hyderabad');
    const { result, rerender } = renderHook(() =>
      useMapNavigation({ snapshot, setSelectedProposal: vi.fn(), setActiveTab: vi.fn() })
    );
    snapshot = snap('delhi');
    rerender();
    expect(result.current.currentArea.id).toBe(snapshot.city.defaultAreaId);

    const other = snapshot.city.areas.find((a) => a.zone !== result.current.selectedZone)!;
    act(() => result.current.handleChangeArea(other.id));
    expect(result.current.selectedZone).toBe(other.zone);

    act(() => result.current.handleSelectZone(null));
    expect(result.current.selectedZone).toBeNull();
  });
});

describe('useScopedNetwork', () => {
  it('scopes facilities to the zone and filters by medicine search', () => {
    const snapshot = snap('mumbai');
    const area = snapshot.city.areas[0];
    const zone = area.zone;
    const { result, rerender } = renderHook(
      (p: { search: string }) =>
        useScopedNetwork({
          snapshot,
          selectedZone: zone,
          selectedFacilityId: null,
          facilitySearch: p.search,
          currentArea: area,
        }),
      { initialProps: { search: '' } }
    );
    const zoneCount = snapshot.facilities.filter((f) => f.zone === zone).length;
    expect(result.current.sidebarFacilities).toHaveLength(zoneCount);
    expect(result.current.allowedFacilityIds?.size).toBe(zoneCount);
    const distances = result.current.sidebarFacilities.map((f) => f.distanceKm);
    expect([...distances].sort((a, b) => a - b)).toEqual(distances);

    rerender({ search: 'zzzz-no-match' });
    expect(result.current.sidebarFacilities).toHaveLength(0);
  });
});

describe('useNetworkState', () => {
  it('loads the snapshot and switches city', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      json(String(url).includes('/city') ? snap('delhi') : snap('hyderabad'))
    );
    const { result } = renderHook(() => useNetworkState());
    await waitFor(() => expect(result.current.snapshot?.city.id).toBe('hyderabad'));
    await act(() => result.current.changeCity('delhi'));
    expect(result.current.snapshot?.city.id).toBe('delhi');
  });

  it('ignores a stale city response that arrives after a newer one', async () => {
    let releaseFirst: (r: Response) => void = () => undefined;
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (String(url).includes('/snapshot')) return Promise.resolve(json(snap('hyderabad')));
      const body = JSON.parse(String(init?.body));
      if (body.cityId === 'delhi') return new Promise<Response>((r) => (releaseFirst = r));
      return Promise.resolve(json(snap('mumbai')));
    });
    const { result } = renderHook(() => useNetworkState());
    await waitFor(() => expect(result.current.snapshot).not.toBeNull());
    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.changeCity('delhi');
    });
    await act(() => result.current.changeCity('mumbai'));
    await act(async () => {
      releaseFirst(json(snap('delhi')));
      await first;
    });
    expect(result.current.snapshot?.city.id).toBe('mumbai');
  });

  it('surfaces an error when the city switch fails', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      String(url).includes('/city') ? json({ error: 'boom' }, 500) : json(snap('hyderabad'))
    );
    const { result } = renderHook(() => useNetworkState());
    await waitFor(() => expect(result.current.snapshot).not.toBeNull());
    await act(() => result.current.changeCity('delhi'));
    expect(result.current.error).toBeTruthy();
    expect(result.current.snapshot?.city.id).toBe('hyderabad');
  });
});

describe('useCities', () => {
  it('lists cities from the API', async () => {
    fetchMock.mockImplementation(async () => json(CITIES.map((id) => snap(id).city)));
    const { result } = renderHook(() => useCities());
    await waitFor(() => expect(result.current).toHaveLength(4));
  });
});

describe('computeRoute outside Hyderabad', () => {
  for (const id of ['delhi', 'mumbai', 'bengaluru'] as CityId[]) {
    it(`builds a route and Google Maps link in ${id}`, () => {
      const s = snap(id);
      const [a, b] = [s.facilities[0], s.facilities[s.facilities.length - 1]];
      const wp = (f: typeof a) => ({ label: f.name, zone: f.zone, lat: f.lat, lng: f.lng, fullAddress: f.fullAddress });
      const route = computeRoute({ mode: 'directions', origin: wp(a), destination: wp(b) } as never);
      expect(route.distanceKm).toBeGreaterThan(0);
      expect(route.steps.length).toBeGreaterThan(0);
      expect(route.googleMapsUrl).toContain(encodeURIComponent(s.city.name));
    });
  }
});
