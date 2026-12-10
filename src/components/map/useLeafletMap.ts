import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Facility, Zone, RouteEdge } from '../../../shared/types';
import { ComputedRoute, SimulatedArea } from '../../utils/geo';
import { useCity } from '../../context/CityContext';
import { EnrichedFacility } from './facilityMapData';
import { renderTilesForTheme } from './mapConfig';

interface UseLeafletMapArgs {
  theme: 'light' | 'dark';
  routes: RouteEdge[];
  facilityById: Map<string, Facility>;
  zoneFacilities: EnrichedFacility[];
  zoneFacilityIds: Set<string>;
  activeTransferEdges: Set<string>;
  activeRoute: ComputedRoute | null;
  selectedZone: Zone | null;
  currentArea: SimulatedArea;
}

export function useLeafletMap({
  theme,
  routes,
  facilityById,
  zoneFacilities,
  zoneFacilityIds,
  activeTransferEdges,
  activeRoute,
  selectedZone,
  currentArea,
}: UseLeafletMapArgs) {
  const city = useCity();
  const cityRef = useRef(city);
  cityRef.current = city;
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileGroupRef = useRef<L.LayerGroup | null>(null);
  const backgroundEdgesLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const prevZoneBoundsKeyRef = useRef<string>('');
  const prevRouteFitKeyRef = useRef<string>('');

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [cityRef.current.center.lat, cityRef.current.center.lng],
      zoom: cityRef.current.zoom,
      zoomControl: true,
      attributionControl: true,
      zoomAnimation: true,
      fadeAnimation: true,
      markerZoomAnimation: true,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 90,
    });

    const tileGroup = L.layerGroup().addTo(map);
    const bgEdgesLayer = L.layerGroup().addTo(map);
    const markersLayer = L.layerGroup().addTo(map);
    const routeLayer = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    tileGroupRef.current = tileGroup;
    backgroundEdgesLayerRef.current = bgEdgesLayer;
    markersLayerRef.current = markersLayer;
    routeLayerRef.current = routeLayer;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(mapContainerRef.current);

    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      tileGroupRef.current = null;
      backgroundEdgesLayerRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const tileGroup = tileGroupRef.current;
    if (!tileGroup) return;
    renderTilesForTheme(tileGroup, theme);
  }, [theme]);

  useEffect(() => {
    mapInstanceRef.current?.setView([city.center.lat, city.center.lng], city.zoom, { animate: false });
  }, [city.id, city.center.lat, city.center.lng, city.zoom]);

  useEffect(() => {
    const bgLayer = backgroundEdgesLayerRef.current;
    if (!bgLayer) return;
    bgLayer.clearLayers();

    for (const edge of routes) {
      if (!zoneFacilityIds.has(edge.fromId) || !zoneFacilityIds.has(edge.toId)) {
        continue;
      }
      const from = facilityById.get(edge.fromId);
      const to = facilityById.get(edge.toId);
      if (!from || !to) continue;

      const isTransfer = activeTransferEdges.has(`${edge.fromId}->${edge.toId}`);
      const isOffline = !edge.active;

      L.polyline(
        [
          [from.lat, from.lng],
          [to.lat, to.lng],
        ],
        {
          color: isOffline ? '#ef4444' : isTransfer ? '#0d9488' : '#64748b',
          weight: isTransfer && !activeRoute ? 2 : 1.2,
          dashArray: isOffline ? '4 4' : !edge.coldChainCapable ? '3 4' : undefined,
          opacity: activeRoute ? 0.14 : isTransfer ? 0.65 : 0.28,
          interactive: false,
        }
      ).addTo(bgLayer);
    }
  }, [routes, facilityById, zoneFacilityIds, activeTransferEdges, activeRoute]);

  const zoneBoundsKey = `${selectedZone ?? 'ALL'}|${currentArea.id}|${zoneFacilities
    .map((z) => z.facility.id)
    .join(',')}`;

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const routeIsCrossZone =
      activeRoute &&
      selectedZone !== null &&
      activeRoute.origin.zone !== selectedZone;

    if (activeRoute && !routeIsCrossZone) {
      return;
    }

    if (prevZoneBoundsKeyRef.current === zoneBoundsKey) {
      return;
    }
    prevZoneBoundsKeyRef.current = zoneBoundsKey;

    const pts: Array<[number, number]> = zoneFacilities.map((z) => [
      z.facility.lat,
      z.facility.lng,
    ]);
    if (selectedZone !== null) {
      pts.push([currentArea.lat, currentArea.lng]);
    }

    if (pts.length > 0) {
      map.flyToBounds(L.latLngBounds(pts), {
        padding: [46, 46],
        maxZoom: selectedZone ? 15 : 12.5,
        duration: 0.85,
        easeLinearity: 0.25,
      });
    }
  }, [zoneBoundsKey, selectedZone, currentArea.lat, currentArea.lng, zoneFacilities, activeRoute]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const routeLayer = routeLayerRef.current;
    if (!map || !routeLayer) return;

    routeLayer.clearLayers();
    if (!activeRoute || activeRoute.polyline.length < 2) {
      prevRouteFitKeyRef.current = '';
      return;
    }

    const isCrossZoneWhileIsolated =
      selectedZone !== null && activeRoute.origin.zone !== selectedZone;

    L.polyline(activeRoute.polyline, {
      color: activeRoute.mode === 'transfer' ? '#10b981' : '#0284c7',
      weight: 8,
      opacity: 0.25,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(routeLayer);

    const routeLine = L.polyline(activeRoute.polyline, {
      color: activeRoute.mode === 'transfer' ? '#059669' : '#0284c7',
      weight: 3.5,
      opacity: 0.95,
      dashArray: activeRoute.mode === 'transfer' ? '7 5' : undefined,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(routeLayer);

    if (!isCrossZoneWhileIsolated) {
      const originPin = L.divIcon({
        className: '',
        html: `<div style="padding:1px 6px;border-radius:9999px;background:#0284c7;color:#fff;font-size:10px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.25);white-space:nowrap;">A</div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });
      const originTip = document.createElement('span');
      originTip.textContent = `Start: ${activeRoute.resolvedOriginAddress}`;
      L.marker([activeRoute.origin.lat, activeRoute.origin.lng], {
        icon: originPin,
        zIndexOffset: 650,
      })
        .bindTooltip(originTip, { direction: 'top' })
        .addTo(routeLayer);
    }

    const destPin = L.divIcon({
      className: '',
      html: `<div style="padding:1px 6px;border-radius:9999px;background:#0b2824;color:#fff;font-size:10px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.25);white-space:nowrap;">B</div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });
    const destTip = document.createElement('span');
    destTip.textContent = `Destination: ${activeRoute.resolvedDestinationAddress}`;
    L.marker([activeRoute.destination.lat, activeRoute.destination.lng], {
      icon: destPin,
      zIndexOffset: 650,
    })
      .bindTooltip(destTip, { direction: 'top' })
      .addTo(routeLayer);

    const routeFitKey = `${activeRoute.origin.label}|${activeRoute.destination.label}|${selectedZone ?? 'ALL'}`;
    if (!isCrossZoneWhileIsolated && prevRouteFitKeyRef.current !== routeFitKey) {
      prevRouteFitKeyRef.current = routeFitKey;
      const bounds = routeLine.getBounds();
      if (bounds.isValid()) {
        map.flyToBounds(bounds, {
          padding: [46, 46],
          maxZoom: 15,
          duration: 0.8,
          easeLinearity: 0.25,
        });
      }
    }
  }, [activeRoute, selectedZone]);

  const handleFitLocalZone = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const pts: Array<[number, number]> = zoneFacilities.map((z) => [
      z.facility.lat,
      z.facility.lng,
    ]);
    if (selectedZone !== null) {
      pts.push([currentArea.lat, currentArea.lng]);
    }
    if (pts.length > 0) {
      map.flyToBounds(L.latLngBounds(pts), {
        padding: [46, 46],
        maxZoom: selectedZone ? 15 : 12.5,
        duration: 0.75,
        easeLinearity: 0.25,
      });
    }
  };

  return { mapContainerRef, mapInstanceRef, markersLayerRef, handleFitLocalZone };
}
