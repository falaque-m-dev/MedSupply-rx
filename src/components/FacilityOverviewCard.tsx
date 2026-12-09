import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Search,
  X,
} from 'lucide-react';
import {
  DecisionProposal,
  Facility,
  ForecastResult,
  HyderabadZone,
  RouteEdge,
} from '../../shared/types';
import {
  ComputedHyderabadRoute,
  HYDERABAD_ZONES,
  SIMULATED_AREAS,
  SimulatedArea,
  computeHyderabadRoute,
  computeRoadDistanceAndDrive,
  facilityMatchesSearch,
  fetchOsrmHyderabadRoute,
  getMatchingMedicinesForFacility,
} from '../utils/geo';
import { GlassSelect } from './GlassSelect';

interface FacilityOverviewCardProps {
  facilities: Facility[];
  routes: RouteEdge[];
  forecasts: ForecastResult[];
  proposals: DecisionProposal[];
  selectedFacilityId: string | null;
  selectedZone: HyderabadZone | null;
  currentArea: SimulatedArea;
  searchQuery: string;
  theme: 'light' | 'dark';
  activeRoute: ComputedHyderabadRoute | null;
  onSelectFacility: (id: string | null) => void;
  onSelectZone: (zone: HyderabadZone | null) => void;
  onChangeArea: (areaId: string) => void;
  onChangeSearch: (query: string) => void;
  onSetActiveRoute: (route: ComputedHyderabadRoute | null) => void;
  onReviewProposal?: (proposalId: string) => void;
  onViewTransferRoute?: (proposal: DecisionProposal) => void;
}

type FacilityPinStatus = 'surplus' | 'warning' | 'critical';

const STATUS_META: Record<
  FacilityPinStatus,
  {
    label: string;
    color: string;
    badgeBg: string;
    badgeText: string;
    pillStyle: string;
  }
> = {
  surplus: {
    label: 'Healthy Surplus',
    color: '#10b981',
    badgeBg: 'rgba(16, 185, 129, 0.14)',
    badgeText: 'text-emerald-700 dark:text-emerald-400',
    pillStyle: 'background:rgba(16,185,129,0.16);color:#047857;',
  },
  warning: {
    label: 'Low Stock',
    color: '#f59e0b',
    badgeBg: 'rgba(245, 158, 11, 0.16)',
    badgeText: 'text-amber-700 dark:text-amber-400',
    pillStyle: 'background:rgba(245,158,11,0.18);color:#b45309;',
  },
  critical: {
    label: 'Stockout Risk',
    color: '#ef4444',
    badgeBg: 'rgba(239, 68, 68, 0.15)',
    badgeText: 'text-rose-700 dark:text-rose-400',
    pillStyle: 'background:rgba(239,68,68,0.16);color:#b91c1c;',
  },
};

const LIGHT_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
const DARK_BASE_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
const DARK_REF_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}';

function renderTilesForTheme(group: L.LayerGroup, theme: 'light' | 'dark') {
  group.clearLayers();
  if (theme === 'dark') {
    L.tileLayer(DARK_BASE_TILES, {
      maxNativeZoom: 16,
      maxZoom: 18,
      attribution: 'Tiles &copy; Esri',
    }).addTo(group);
    L.tileLayer(DARK_REF_TILES, {
      maxNativeZoom: 16,
      maxZoom: 18,
    }).addTo(group);
  } else {
    L.tileLayer(LIGHT_TILES, {
      maxNativeZoom: 18,
      maxZoom: 18,
      attribution: 'Tiles &copy; Esri',
    }).addTo(group);
  }
}

type TooltipDir = 'top' | 'right' | 'bottom' | 'left';

const DIR_OFFSETS: Record<TooltipDir, [number, number]> = {
  top: [0, -11],
  right: [11, 0],
  bottom: [0, 11],
  left: [-11, 0],
};

function assignNonOverlappingDirections(
  items: Array<{ facility: Facility }>
): Map<string, { direction: TooltipDir; offset: [number, number] }> {
  const result = new Map<string, { direction: TooltipDir; offset: [number, number] }>();
  if (items.length === 0) return result;

  const avgLat = items.reduce((s, x) => s + x.facility.lat, 0) / items.length;
  const avgLng = items.reduce((s, x) => s + x.facility.lng, 0) / items.length;

  const sorted = [...items].sort((a, b) => {
    const da = Math.hypot(a.facility.lat - avgLat, a.facility.lng - avgLng);
    const db = Math.hypot(b.facility.lat - avgLat, b.facility.lng - avgLng);
    return db - da;
  });

  const usedDirs = new Set<TooltipDir>();

  for (const item of sorted) {
    const dLat = item.facility.lat - avgLat;
    const dLng = item.facility.lng - avgLng;

    const candidates: Array<{ dir: TooltipDir; score: number }> = (
      [
        { dir: 'top' as const, score: dLat },
        { dir: 'bottom' as const, score: -dLat },
        { dir: 'right' as const, score: dLng },
        { dir: 'left' as const, score: -dLng },
      ] satisfies Array<{ dir: TooltipDir; score: number }>
    ).sort((a, b) => b.score - a.score);

    const chosen =
      candidates.find((c) => !usedDirs.has(c.dir))?.dir ?? candidates[0].dir;
    usedDirs.add(chosen);

    result.set(item.facility.id, {
      direction: chosen,
      offset: DIR_OFFSETS[chosen],
    });
  }

  return result;
}

export const FacilityOverviewCard: React.FC<FacilityOverviewCardProps> = ({
  facilities,
  routes,
  forecasts,
  proposals,
  selectedFacilityId,
  selectedZone,
  currentArea,
  searchQuery,
  theme,
  activeRoute,
  onSelectFacility,
  onSelectZone,
  onChangeArea,
  onChangeSearch,
  onSetActiveRoute,
  onReviewProposal,
  onViewTransferRoute,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileGroupRef = useRef<L.LayerGroup | null>(null);
  const backgroundEdgesLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Map<string, L.CircleMarker>>(new Map());
  const routeReqIdRef = useRef(0);
  const prevZoneBoundsKeyRef = useRef<string>('');
  const prevRouteFitKeyRef = useRef<string>('');

  const [hoveredFacilityId, setHoveredFacilityId] = useState<string | null>(null);

  const facilityById = useMemo(
    () => new Map<string, Facility>(facilities.map((f) => [f.id, f])),
    [facilities]
  );

  const enrichedAll = useMemo(() => {
    return facilities
      .map((facility) => {
        const items = forecasts.filter((f) => f.facilityId === facility.id);
        const totalUnits = items.reduce((s, f) => s + f.currentStock, 0);
        const criticalCount = items.filter((f) => f.riskLevel === 'critical').length;
        const warningCount = items.filter((f) => f.riskLevel === 'warning').length;
        const pinStatus: FacilityPinStatus =
          criticalCount > 0 ? 'critical' : warningCount > 0 ? 'warning' : 'surplus';
        const { distanceKm, driveMinutes } = computeRoadDistanceAndDrive(
          currentArea.lat,
          currentArea.lng,
          facility.lat,
          facility.lng
        );
        const matchesQuery = facilityMatchesSearch(facility, searchQuery, forecasts);
        const matchedMeds = getMatchingMedicinesForFacility(
          facility.id,
          searchQuery,
          forecasts
        );

        return {
          facility,
          totalUnits,
          pinStatus,
          distanceKm,
          driveMinutes,
          matchesQuery,
          matchedMeds,
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [facilities, forecasts, currentArea, searchQuery]);

  // Strict Zone Isolation: only facilities in the active zone are mounted when a zone is selected
  const zoneFacilities = useMemo(() => {
    if (!selectedZone) return enrichedAll;
    return enrichedAll.filter((item) => item.facility.zone === selectedZone);
  }, [enrichedAll, selectedZone]);

  const matchingList = useMemo(
    () => zoneFacilities.filter((item) => item.matchesQuery),
    [zoneFacilities]
  );

  const zoneFacilityIds = useMemo(
    () => new Set(zoneFacilities.map((z) => z.facility.id)),
    [zoneFacilities]
  );

  // Detect incoming cross-zone transfers targeting the active zone (without zooming out!)
  const incomingCrossZoneTransfers = useMemo(() => {
    if (!selectedZone) return [];
    const results: Array<{
      proposal: DecisionProposal;
      fromFacility: Facility;
      targetFacility: Facility;
      distanceKm: number;
      driveMinutes: number;
      quantity: number;
    }> = [];
    const seenKeys = new Set<string>();

    for (const prop of proposals) {
      if (prop.status === 'rejected') continue;
      const targetFac = facilityById.get(prop.targetFacilityId);
      if (!targetFac || targetFac.zone !== selectedZone) continue;

      const opt =
        prop.status === 'approved' && prop.executionPacket?.legs
          ? { legs: prop.executionPacket.legs }
          : prop.options.find(
              (o) =>
                o.kind === 'inter_facility_transfer' &&
                o.feasible &&
                o.legs &&
                o.legs.length > 0
            );

      if (!opt?.legs) continue;
      for (const leg of opt.legs) {
        const fromFac = facilityById.get(leg.fromFacilityId);
        if (!fromFac || fromFac.zone === selectedZone) continue;
        const key = `${prop.id}-${fromFac.id}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);

        const { distanceKm, driveMinutes } = computeRoadDistanceAndDrive(
          fromFac.lat,
          fromFac.lng,
          targetFac.lat,
          targetFac.lng
        );
        results.push({
          proposal: prop,
          fromFacility: fromFac,
          targetFacility: targetFac,
          distanceKm,
          driveMinutes,
          quantity: leg.quantity,
        });
      }
    }

    return results;
  }, [proposals, selectedZone, facilityById]);

  const activeTransferEdges = useMemo(() => {
    const set = new Set<string>();
    for (const prop of proposals) {
      if (prop.status === 'rejected') continue;
      const opt =
        prop.status === 'approved' && prop.executionPacket?.legs
          ? { legs: prop.executionPacket.legs }
          : prop.recommendedOptionKind === 'inter_facility_transfer'
            ? prop.options.find((o) => o.kind === 'inter_facility_transfer' && o.feasible)
            : undefined;
      if (opt?.legs) {
        for (const leg of opt.legs) {
          for (let i = 0; i < leg.routePathNames.length - 1; i++) {
            const from = facilities.find((f) => f.name === leg.routePathNames[i]);
            const to = facilities.find((f) => f.name === leg.routePathNames[i + 1]);
            if (from && to) set.add(`${from.id}->${to.id}`);
          }
        }
      }
    }
    return set;
  }, [facilities, proposals]);

  const inspected =
    zoneFacilities.find((s) => s.facility.id === hoveredFacilityId) ??
    zoneFacilities.find((s) => s.facility.id === selectedFacilityId) ??
    null;

  const handleGetDirections = (facility: Facility) => {
    onSelectFacility(facility.id);
    const reqId = ++routeReqIdRef.current;
    const baseRoute = computeHyderabadRoute({
      mode: 'directions',
      title: `Directions to ${facility.name}`,
      subtitle: `From ${currentArea.label} · ${facility.city.replace(', Hyderabad', '')}`,
      origin: {
        label: currentArea.label,
        fullAddress: currentArea.fullAddress,
        zone: currentArea.zone,
        lat: currentArea.lat,
        lng: currentArea.lng,
      },
      destination: {
        label: facility.name,
        fullAddress: facility.fullAddress,
        zone: facility.zone,
        lat: facility.lat,
        lng: facility.lng,
      },
    });
    onSetActiveRoute(baseRoute);
    fetchOsrmHyderabadRoute(baseRoute).then((refined) => {
      if (routeReqIdRef.current === reqId && refined.isLiveRoadRoute) {
        onSetActiveRoute(refined);
      }
    });
  };

  const handlersRef = useRef({
    onSelectFacility,
    handleGetDirections,
  });
  handlersRef.current = {
    onSelectFacility,
    handleGetDirections,
  };

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [17.3616, 78.4747],
      zoom: 13,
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
    renderTilesForTheme(tileGroup, theme);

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
      markerMapRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap Light / Dark keyless Esri tile layers smoothly
  useEffect(() => {
    const tileGroup = tileGroupRef.current;
    if (!tileGroup) return;
    renderTilesForTheme(tileGroup, theme);
  }, [theme]);

  // Draw ONLY intra-zone corridors when a specific zone is active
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

  // Mount ONLY the active zone's markers + permanent non-overlapping tooltips + You pin
  useEffect(() => {
    const markersLayer = markersLayerRef.current;
    if (!markersLayer) return;
    markersLayer.clearLayers();
    markerMapRef.current.clear();

    const isAreaIsolated = selectedZone !== null;
    const tooltipLayout = isAreaIsolated
      ? assignNonOverlappingDirections(zoneFacilities)
      : null;

    for (const item of zoneFacilities) {
      const {
        facility,
        pinStatus,
        distanceKm,
        driveMinutes,
        matchesQuery,
        matchedMeds,
      } = item;
      const meta = STATUS_META[pinStatus];
      const isSelected = selectedFacilityId === facility.id;
      const isRouteEndpoint =
        activeRoute &&
        ((Math.abs(activeRoute.destination.lat - facility.lat) < 0.0005 &&
          Math.abs(activeRoute.destination.lng - facility.lng) < 0.0005) ||
          (Math.abs(activeRoute.origin.lat - facility.lat) < 0.0005 &&
            Math.abs(activeRoute.origin.lng - facility.lng) < 0.0005));

      const opacity = matchesQuery || isSelected || isRouteEndpoint ? 1 : 0.35;

      const marker = L.circleMarker([facility.lat, facility.lng], {
        radius: isSelected || isRouteEndpoint ? 9.5 : 7.5,
        color: isSelected ? '#0f172a' : theme === 'dark' ? '#0d1f1d' : '#ffffff',
        weight: isSelected ? 2.5 : 2,
        fillColor: meta.color,
        fillOpacity: opacity,
        opacity,
      });

      // Safe DOM popup with verified street address & "Get Directions" button
      const popupNode = document.createElement('div');
      popupNode.className = 'min-w-[205px] max-w-[240px] space-y-1.5 text-xs';

      const titleEl = document.createElement('div');
      titleEl.className = 'font-semibold leading-snug';
      titleEl.textContent = facility.name;
      popupNode.appendChild(titleEl);

      const metaEl = document.createElement('div');
      metaEl.className = 'text-[11px] font-medium opacity-85';
      metaEl.textContent = `${meta.label} · ${facility.city.replace(', Hyderabad', '')}`;
      popupNode.appendChild(metaEl);

      if (facility.fullAddress) {
        const addrEl = document.createElement('div');
        addrEl.className = 'text-[10.5px] opacity-75 leading-snug';
        addrEl.textContent = facility.fullAddress;
        popupNode.appendChild(addrEl);
      }

      const distEl = document.createElement('div');
      distEl.className = 'text-[11px] font-mono opacity-85';
      distEl.textContent =
        matchedMeds.length > 0
          ? `${distanceKm} km (~${driveMinutes} min) · ${matchedMeds[0].medicineName.split(' (')[0]}: ${matchedMeds[0].currentStock}u`
          : `${distanceKm} km (~${driveMinutes} min from ${currentArea.label})`;
      popupNode.appendChild(distEl);

      const dirBtn = document.createElement('button');
      dirBtn.type = 'button';
      dirBtn.className =
        'mt-1 w-full px-2.5 py-1.5 rounded-lg bg-[#0b2824] text-white text-[11px] font-medium hover:bg-[#13423b] transition-colors cursor-pointer';
      dirBtn.textContent = 'Get Directions';
      dirBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        handlersRef.current.handleGetDirections(facility);
      });
      popupNode.appendChild(dirBtn);

      marker.bindPopup(popupNode, { closeButton: true, offset: [0, -4] });

      if (isAreaIsolated && tooltipLayout) {
        // Permanent frosted-glass non-overlapping label for the 3-4 local pins
        const tipInfo = tooltipLayout.get(facility.id) ?? {
          direction: 'top' as TooltipDir,
          offset: [0, -10] as [number, number],
        };

        const tipNode = document.createElement('div');
        tipNode.className = 'space-y-0.5 max-w-[168px] leading-tight';

        const nameLine = document.createElement('div');
        nameLine.className = 'text-[10.5px] font-semibold truncate';
        nameLine.textContent = facility.name;
        tipNode.appendChild(nameLine);

        const subLine = document.createElement('div');
        subLine.className = 'flex items-center gap-1.5 text-[9.5px] flex-wrap';

        const distSpan = document.createElement('span');
        distSpan.className = 'font-mono opacity-75';
        distSpan.textContent = `${distanceKm} km · ${driveMinutes} mins`;
        subLine.appendChild(distSpan);

        const badgeSpan = document.createElement('span');
        badgeSpan.className = 'px-1.5 py-0.5 rounded-md font-semibold text-[9px]';
        badgeSpan.setAttribute('style', meta.pillStyle);
        badgeSpan.textContent = meta.label;
        subLine.appendChild(badgeSpan);

        tipNode.appendChild(subLine);

        marker.bindTooltip(tipNode, {
          permanent: true,
          direction: tipInfo.direction,
          offset: tipInfo.offset,
          className: 'medsupply-pin-tooltip',
          opacity: matchesQuery ? 0.96 : 0.45,
        });
      } else {
        const fallbackTip = document.createElement('div');
        fallbackTip.textContent = facility.name;
        marker.bindTooltip(fallbackTip, {
          direction: 'top',
          offset: [0, -6],
          opacity: 0.92,
        });
      }

      marker.on('click', () => {
        handlersRef.current.onSelectFacility(facility.id);
      });
      marker.on('mouseover', () => setHoveredFacilityId(facility.id));
      marker.on('mouseout', () => setHoveredFacilityId(null));

      marker.addTo(markersLayer);
      const markerElement = (
        marker as unknown as { getElement?: () => SVGElement | null }
      ).getElement?.();
      if (markerElement) {
        markerElement.setAttribute('tabindex', '0');
        markerElement.setAttribute('role', 'button');
        markerElement.setAttribute(
          'aria-label',
          `${facility.name}, ${meta.label}. Press Enter to open facility details.`
        );
        markerElement.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            handlersRef.current.onSelectFacility(facility.id);
          }
        });
        markerElement.addEventListener('focus', () => setHoveredFacilityId(facility.id));
        markerElement.addEventListener('blur', () => setHoveredFacilityId(null));
      }
      markerMapRef.current.set(facility.id, marker);
    }

    // Plot simulated "My Current Area" blue location pin
    const areaIcon = L.divIcon({
      className: '',
      html: `<div style="display:flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:9999px;background:#0284c7;border:2.5px solid #ffffff;box-shadow:0 0 0 5px rgba(2,132,199,0.28);"></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    const userMarker = L.marker([currentArea.lat, currentArea.lng], {
      icon: areaIcon,
      zIndexOffset: 500,
    });
    userMarker.bindTooltip(`You (${currentArea.label})`, {
      permanent: isAreaIsolated,
      direction: 'bottom',
      offset: [0, 8],
      opacity: 0.95,
    });
    userMarker.addTo(markersLayer);
  }, [zoneFacilities, selectedZone, selectedFacilityId, activeRoute, currentArea, theme]);

  // Smooth flyToBounds around the active zone ONLY when zone, area, or facility list changes (prevents jarring snaps)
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

    // If an intra-zone route is active, let the route effect fit its bounds cleanly;
    // if a cross-zone transfer route is active, preserve the active zone zoom cleanly!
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

  // Draw active route polyline; smooth flyToBounds ONLY for intra-zone routes (never jump out of isolated zone)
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

    // Outer halo
    L.polyline(activeRoute.polyline, {
      color: activeRoute.mode === 'transfer' ? '#10b981' : '#0284c7',
      weight: 8,
      opacity: 0.25,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(routeLayer);

    // Inner route line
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
      L.marker([activeRoute.origin.lat, activeRoute.origin.lng], {
        icon: originPin,
        zIndexOffset: 650,
      })
        .bindTooltip(`Start: ${activeRoute.resolvedOriginAddress}`, { direction: 'top' })
        .addTo(routeLayer);
    }

    const destPin = L.divIcon({
      className: '',
      html: `<div style="padding:1px 6px;border-radius:9999px;background:#0b2824;color:#fff;font-size:10px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.25);white-space:nowrap;">B</div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });
    L.marker([activeRoute.destination.lat, activeRoute.destination.lng], {
      icon: destPin,
      zIndexOffset: 650,
    })
      .bindTooltip(`Destination: ${activeRoute.resolvedDestinationAddress}`, { direction: 'top' })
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

  return (
    <div className="bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_32px_rgba(12,38,34,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.4)] rounded-3xl p-4 flex flex-col justify-between h-full">
      <div className="space-y-2 relative z-20">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-teal-900/10 dark:bg-teal-400/15 flex items-center justify-center">
              <MapPin className="w-3.5 h-3.5 text-teal-900 dark:text-teal-300 shrink-0" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-teal-950 dark:text-slate-100 leading-tight">
                Hyderabad Network Map
              </h2>
              <div className="text-[10px] text-teal-900/65 dark:text-slate-400">
                {selectedZone
                  ? `${zoneFacilities.length} facilities in ${selectedZone}`
                  : `All ${facilities.length} facilities · Sorted from ${currentArea.label}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleFitLocalZone}
              className="text-[11px] font-medium text-teal-800 dark:text-teal-300 hover:underline whitespace-nowrap shrink-0"
            >
              Fit Area
            </button>
            {(selectedFacilityId || searchQuery.trim() || activeRoute) && (
              <button
                type="button"
                onClick={() => {
                  onSelectFacility(null);
                  onChangeSearch('');
                  onSetActiveRoute(null);
                  handleFitLocalZone();
                }}
                className="text-[11px] font-medium text-teal-800 dark:text-teal-300 hover:underline whitespace-nowrap shrink-0"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Zone Filter + My Current Area Selector + Search above the Map */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <GlassSelect
            ariaLabel="Filter map by zone"
            value={selectedZone ?? ''}
            onChange={(val) => onSelectZone((val || null) as HyderabadZone | null)}
            buttonClassName="py-1.5 text-[11px] rounded-2xl"
            options={[
              {
                value: '',
                label: `All Zones (${facilities.length})`,
                sublabel: 'Show all Hyderabad hospitals',
              },
              ...HYDERABAD_ZONES.map((z) => {
                const zoneCount = facilities.filter((f) => f.zone === z.value).length;
                return {
                  value: z.value,
                  label: z.label,
                  sublabel: `${zoneCount} facilities`,
                };
              }),
            ]}
          />

          <GlassSelect
            ariaLabel="My Current Area"
            value={currentArea.id}
            onChange={onChangeArea}
            align="right"
            icon={
              <Navigation className="w-3 h-3 text-teal-800 dark:text-teal-300" />
            }
            buttonClassName="py-1.5 text-[11px] rounded-2xl"
            options={SIMULATED_AREAS.map((area) => ({
              value: area.id,
              label: area.label,
              buttonLabel: `My Area: ${area.label}`,
              sublabel: area.zone,
            }))}
          />
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-teal-900/50 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            aria-label="Search hospitals, areas, or medicines on the map"
            placeholder="Search hospital, area, or medicine (Dolo 650)..."
            className="w-full pl-8 pr-7 py-1.5 text-[11px] rounded-xl bg-white/75 dark:bg-black/30 border border-white/80 dark:border-white/15 text-teal-950 dark:text-slate-100 placeholder:text-teal-900/50 dark:placeholder:text-slate-400 focus:outline-none focus:border-teal-700 dark:focus:border-teal-400"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onChangeSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-teal-900/50 hover:text-teal-950 dark:text-slate-400 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Color-Coded Pin Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-teal-900/75 dark:text-slate-400 px-0.5">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
              Healthy Surplus
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
              Low Stock
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
              Stockout Risk
            </span>
          </div>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-sky-600 inline-block" />
            You ({currentArea.label.split(' ')[0]})
          </span>
        </div>
      </div>

      {/* Interactive Area-Isolated Leaflet Map Viewport */}
      <div className="mt-2 relative rounded-2xl bg-white/60 dark:bg-black/30 border border-white/75 dark:border-white/10 overflow-hidden">
        <div
          ref={mapContainerRef}
          className="medsupply-leaflet w-full h-[180px]"
          aria-label="Interactive area-isolated Hyderabad hospital Leaflet map"
        />

        {/* Subtle Directional Pill Badge for Incoming Cross-Zone Transfers (without zooming out!) */}
        {incomingCrossZoneTransfers.length > 0 && (
          <div className="px-2.5 py-1.5 bg-teal-950/5 dark:bg-white/5 border-t border-white/70 dark:border-white/10 flex flex-wrap items-center gap-1.5">
            {incomingCrossZoneTransfers.slice(0, 2).map((inc) => (
              <button
                key={`${inc.proposal.id}-${inc.fromFacility.id}`}
                type="button"
                onClick={() => {
                  if (onViewTransferRoute) {
                    onViewTransferRoute(inc.proposal);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 dark:bg-[#0b2421]/95 border border-emerald-600/30 dark:border-emerald-400/30 text-[10.5px] font-medium text-teal-950 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 transition-colors shadow-xs"
              >
                <ArrowLeft className="w-3 h-3 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span className="truncate max-w-[260px]">
                  Incoming Transfer: {inc.fromFacility.name} ({inc.distanceKm} km ·{' '}
                  {inc.driveMinutes} mins)
                </span>
              </button>
            ))}
          </div>
        )}

        {inspected && (
          <div className="px-3 py-1.5 bg-white/85 dark:bg-[#0b1f1c]/90 backdrop-blur-md border-t border-white/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="min-w-0 truncate">
              <span className="font-semibold text-teal-950 dark:text-white">
                {inspected.facility.name}
              </span>
              <span className={`ml-1.5 font-medium ${STATUS_META[inspected.pinStatus].badgeText}`}>
                · {STATUS_META[inspected.pinStatus].label}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono text-[10px] tabular-nums text-teal-900 dark:text-teal-300">
                {inspected.distanceKm} km · {inspected.driveMinutes}m
              </span>
              <button
                type="button"
                onClick={() => handleGetDirections(inspected.facility)}
                className="px-2 py-0.5 rounded-lg bg-[#0b2824] dark:bg-teal-600 text-white text-[10px] font-medium hover:bg-[#143f39] dark:hover:bg-teal-500 transition-colors whitespace-nowrap"
              >
                Get Directions
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Compact Directions & Route Card OR Area-Synced Hospital List */}
      {activeRoute ? (
        <div className="mt-2 p-2.5 rounded-2xl bg-white/85 dark:bg-[#091c1a]/90 border border-teal-700/20 dark:border-teal-400/25 space-y-1.5 max-h-40 overflow-y-auto">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-950 dark:text-white min-w-0">
              <RouteIcon className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300 shrink-0" />
              <span className="truncate">{activeRoute.title}</span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {activeRoute.proposalId && onReviewProposal && (
                <button
                  type="button"
                  onClick={() => onReviewProposal(activeRoute.proposalId!)}
                  className="px-2 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[10.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  Approve
                </button>
              )}
              <a
                href={activeRoute.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Open route in Google Maps"
                className="px-2.5 py-1 rounded-lg bg-[#0b2824] dark:bg-teal-600 hover:bg-[#123d37] dark:hover:bg-teal-500 text-white text-[10.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                <span>Google Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                aria-label="Close directions"
                onClick={() => {
                  routeReqIdRef.current++;
                  onSetActiveRoute(null);
                }}
                className="p-1 rounded-lg text-teal-900/60 dark:text-slate-400 hover:bg-teal-950/10 dark:hover:bg-white/10 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono tabular-nums text-teal-800 dark:text-teal-300">
            <span className="truncate">
              {activeRoute.distanceKm} km · {activeRoute.driveMinutes} mins via{' '}
              {activeRoute.viaLabel}
            </span>
            <a
              href={activeRoute.googleMapsPinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-teal-800/80 dark:text-teal-300/80 hover:underline whitespace-nowrap shrink-0"
            >
              {activeRoute.isLiveRoadRoute ? 'Live · ' : ''}
              {activeRoute.destination.lat.toFixed(4)}°N, {activeRoute.destination.lng.toFixed(4)}°E
            </a>
          </div>

          <div className="space-y-0.5 rounded-xl bg-teal-950/[0.04] dark:bg-white/[0.04] px-2.5 py-1.5 text-[10.5px] leading-snug">
            <div className="truncate text-teal-900/80 dark:text-slate-300">
              <span className="font-semibold text-sky-700 dark:text-sky-300">From:</span>{' '}
              {activeRoute.resolvedOriginAddress}
            </div>
            <div className="truncate text-teal-950 dark:text-slate-100">
              <span className="font-semibold text-emerald-700 dark:text-emerald-300">To:</span>{' '}
              {activeRoute.resolvedDestinationAddress}
            </div>
          </div>

          <ol className="space-y-1 text-[11px] text-teal-950/85 dark:text-slate-200 pt-0.5">
            {activeRoute.steps.map((step, idx) => (
              <li key={idx} className="flex items-start justify-between gap-2 leading-snug">
                <span className="min-w-0">
                  <span className="font-mono font-semibold text-teal-800 dark:text-teal-300 mr-1">
                    {idx + 1}.
                  </span>
                  {step.instruction}
                </span>
                <span className="font-mono text-[10px] tabular-nums text-teal-900/60 dark:text-slate-400 shrink-0">
                  {step.distanceKm} km
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <div className="mt-2 space-y-1.5">
          <div className="flex items-center justify-between px-0.5 text-[10.5px] font-medium text-teal-900/70 dark:text-slate-400">
            <span>
              Showing {matchingList.length}{' '}
              {matchingList.length === 1 ? 'facility' : 'facilities'} in{' '}
              {selectedZone ?? 'All Zones'}
            </span>
          </div>

          <div className="space-y-1 max-h-24 overflow-y-auto pr-1.5">
            {matchingList.map((item) => {
              const selected = selectedFacilityId === item.facility.id;
              const statusDot =
                item.pinStatus === 'critical'
                  ? 'bg-rose-500'
                  : item.pinStatus === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';
              return (
                <div
                  key={item.facility.id}
                  className={`w-full px-2.5 py-1.5 rounded-xl text-[11px] flex items-center justify-between gap-2 transition-colors ${
                    selected
                      ? 'bg-[#0b2824] dark:bg-teal-600 text-white'
                      : 'bg-white/60 dark:bg-black/25 hover:bg-white dark:hover:bg-white/10 text-teal-950 dark:text-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      const nextSelected = !selected;
                      onSelectFacility(nextSelected ? item.facility.id : null);
                      const map = mapInstanceRef.current;
                      if (!map) return;
                      if (nextSelected) {
                        map.flyTo(
                          [item.facility.lat, item.facility.lng],
                          Math.max(map.getZoom(), 14.25),
                          { duration: 0.65, easeLinearity: 0.25 }
                        );
                        markerMapRef.current.get(item.facility.id)?.openPopup();
                      } else {
                        markerMapRef.current.get(item.facility.id)?.closePopup();
                        handleFitLocalZone();
                      }
                    }}
                    className="min-w-0 flex-1 text-left flex items-center gap-2 cursor-pointer"
                  >
                    <span className={`w-2 h-2 rounded-full shrink-0 ${statusDot}`} />
                    <div className="min-w-0 truncate">
                      <span className="font-medium">{item.facility.name}</span>
                      <span
                        className={`text-[10px] ml-1.5 ${
                          selected ? 'text-teal-200' : 'text-teal-900/65 dark:text-slate-400'
                        }`}
                      >
                        {item.facility.city.replace(', Hyderabad', '')}
                        {item.matchedMeds.length > 0
                          ? ` · ${item.matchedMeds[0].medicineName.split(' (')[0]} (${item.matchedMeds[0].currentStock}u)`
                          : ''}
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        selected ? 'text-emerald-200' : 'text-teal-800 dark:text-teal-300'
                      }`}
                    >
                      {item.distanceKm} km · {item.driveMinutes}m
                    </span>
                    <button
                      type="button"
                      onClick={() => handleGetDirections(item.facility)}
                      title={`Directions to ${item.facility.name}`}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-medium whitespace-nowrap transition-colors ${
                        selected
                          ? 'bg-white/20 hover:bg-white/30 text-white'
                          : 'bg-teal-900/10 hover:bg-[#0b2824] text-teal-950 hover:text-white dark:bg-white/10 dark:text-teal-200 dark:hover:bg-teal-600 dark:hover:text-white'
                      }`}
                    >
                      Directions
                    </button>
                  </div>
                </div>
              );
            })}
            {matchingList.length === 0 && (
              <div className="text-[11px] text-center py-2.5 text-teal-900/65 dark:text-slate-400 space-y-1">
                <div>
                  No hospitals match "{searchQuery}" in {selectedZone ?? 'All Zones'}.
                </div>
                {selectedZone && searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => onSelectZone(null)}
                    className="font-medium text-teal-800 dark:text-teal-300 hover:underline"
                  >
                    Search across all {facilities.length} hospitals
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
