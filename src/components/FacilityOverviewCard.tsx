import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowLeft, MapPin, Navigation, Search, X } from 'lucide-react';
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
import { FacilityDirectoryList } from './map/FacilityDirectoryList';
import { RouteDirectionsPanel } from './map/RouteDirectionsPanel';
import {
  FacilityPinStatus,
  STATUS_META,
  TooltipDir,
  assignNonOverlappingDirections,
  renderTilesForTheme,
} from './map/mapConfig';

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
  const tooltipMapRef = useRef<Map<string, L.Tooltip>>(new Map());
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

        return {
          facility,
          totalUnits,
          pinStatus,
          distanceKm,
          driveMinutes,
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [facilities, forecasts, currentArea]);

  const zoneFacilities = useMemo(() => {
    if (!selectedZone) return enrichedAll;
    return enrichedAll.filter((item) => item.facility.zone === selectedZone);
  }, [enrichedAll, selectedZone]);

  const matchedByFacilityId = useMemo(() => {
    const map = new Map<
      string,
      { matchesQuery: boolean; matchedMeds: ForecastResult[] }
    >();
    for (const item of zoneFacilities) {
      map.set(item.facility.id, {
        matchesQuery: facilityMatchesSearch(item.facility, searchQuery, forecasts),
        matchedMeds: getMatchingMedicinesForFacility(
          item.facility.id,
          searchQuery,
          forecasts
        ),
      });
    }
    return map;
  }, [zoneFacilities, searchQuery, forecasts]);

  const matchedRef = useRef(matchedByFacilityId);
  matchedRef.current = matchedByFacilityId;

  const matchingList = useMemo(
    () =>
      zoneFacilities
        .filter((item) => matchedByFacilityId.get(item.facility.id)?.matchesQuery ?? true)
        .map((item) => ({
          ...item,
          matchedMeds: matchedByFacilityId.get(item.facility.id)?.matchedMeds ?? [],
        })),
    [zoneFacilities, matchedByFacilityId]
  );

  const zoneFacilityIds = useMemo(
    () => new Set(zoneFacilities.map((z) => z.facility.id)),
    [zoneFacilities]
  );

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
    const bgEdgesLayer = L.layerGroup().addTo(map);
    const markersLayer = L.layerGroup().addTo(map);
    const routeLayer = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    tileGroupRef.current = tileGroup;
    backgroundEdgesLayerRef.current = bgEdgesLayer;
    markersLayerRef.current = markersLayer;
    routeLayerRef.current = routeLayer;

    const markerMap = markerMapRef.current;
    const tooltipMap = tooltipMapRef.current;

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
      markerMap.clear();
      tooltipMap.clear();
    };
  }, []);

  useEffect(() => {
    const tileGroup = tileGroupRef.current;
    if (!tileGroup) return;
    renderTilesForTheme(tileGroup, theme);
  }, [theme]);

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

  useEffect(() => {
    const markersLayer = markersLayerRef.current;
    if (!markersLayer) return;
    markersLayer.clearLayers();
    markerMapRef.current.clear();
    tooltipMapRef.current.clear();

    const isAreaIsolated = selectedZone !== null;
    const tooltipLayout = isAreaIsolated
      ? assignNonOverlappingDirections(zoneFacilities)
      : null;

    for (const item of zoneFacilities) {
      const { facility, pinStatus, distanceKm, driveMinutes } = item;
      const meta = STATUS_META[pinStatus];

      const marker = L.circleMarker([facility.lat, facility.lng], {
        radius: 7.5,
        color: theme === 'dark' ? '#0d1f1d' : '#ffffff',
        weight: 2,
        fillColor: meta.color,
        fillOpacity: 1,
        opacity: 1,
      });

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
      distEl.textContent = `${distanceKm} km (~${driveMinutes} min from ${currentArea.label})`;
      popupNode.appendChild(distEl);

      marker.on('popupopen', () => {
        const matchedMeds = matchedRef.current.get(facility.id)?.matchedMeds ?? [];
        distEl.textContent =
          matchedMeds.length > 0
            ? `${distanceKm} km (~${driveMinutes} min) · ${matchedMeds[0].medicineName.split(' (')[0]}: ${matchedMeds[0].currentStock}u`
            : `${distanceKm} km (~${driveMinutes} min from ${currentArea.label})`;
      });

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
          opacity: 0.96,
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
      const tip = marker.getTooltip();
      if (tip) tooltipMapRef.current.set(facility.id, tip);
    }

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
    const userTipNode = document.createElement('span');
    userTipNode.textContent = `You (${currentArea.label})`;
    userMarker.bindTooltip(userTipNode, {
      permanent: isAreaIsolated,
      direction: 'bottom',
      offset: [0, 8],
      opacity: 0.95,
    });
    userMarker.addTo(markersLayer);
  }, [zoneFacilities, selectedZone, currentArea, theme]);

  useEffect(() => {
    const isAreaIsolated = selectedZone !== null;
    for (const item of zoneFacilities) {
      const marker = markerMapRef.current.get(item.facility.id);
      if (!marker) continue;
      const matchesQuery = matchedByFacilityId.get(item.facility.id)?.matchesQuery ?? true;
      const isSelected = selectedFacilityId === item.facility.id;
      const isRouteEndpoint = Boolean(
        activeRoute &&
          ((Math.abs(activeRoute.destination.lat - item.facility.lat) < 0.0005 &&
            Math.abs(activeRoute.destination.lng - item.facility.lng) < 0.0005) ||
            (Math.abs(activeRoute.origin.lat - item.facility.lat) < 0.0005 &&
              Math.abs(activeRoute.origin.lng - item.facility.lng) < 0.0005))
      );
      const opacity = matchesQuery || isSelected || isRouteEndpoint ? 1 : 0.35;

      marker.setStyle({
        radius: isSelected || isRouteEndpoint ? 9.5 : 7.5,
        color: isSelected ? '#0f172a' : theme === 'dark' ? '#0d1f1d' : '#ffffff',
        weight: isSelected ? 2.5 : 2,
        opacity,
        fillOpacity: opacity,
      });

      const tip = tooltipMapRef.current.get(item.facility.id);
      if (tip && isAreaIsolated) {
        tip.setOpacity(matchesQuery ? 0.96 : 0.45);
      }
    }
  }, [zoneFacilities, matchedByFacilityId, selectedFacilityId, activeRoute, selectedZone, theme]);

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

  const handleToggleFacilityZoom = (facility: Facility, currentlySelected: boolean) => {
    const nextSelected = !currentlySelected;
    onSelectFacility(nextSelected ? facility.id : null);
    const map = mapInstanceRef.current;
    if (!map) return;
    if (nextSelected) {
      map.flyTo([facility.lat, facility.lng], Math.max(map.getZoom(), 14.25), {
        duration: 0.65,
        easeLinearity: 0.25,
      });
      markerMapRef.current.get(facility.id)?.openPopup();
    } else {
      markerMapRef.current.get(facility.id)?.closePopup();
      handleFitLocalZone();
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
            icon={<Navigation className="w-3 h-3 text-teal-800 dark:text-teal-300" />}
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

      <div className="mt-2 relative rounded-2xl bg-white/60 dark:bg-black/30 border border-white/75 dark:border-white/10 overflow-hidden">
        <div
          ref={mapContainerRef}
          className="medsupply-leaflet w-full h-[180px]"
          aria-label="Interactive area-isolated Hyderabad hospital Leaflet map"
        />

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

      {activeRoute ? (
        <RouteDirectionsPanel
          activeRoute={activeRoute}
          onClose={() => {
            routeReqIdRef.current++;
            onSetActiveRoute(null);
          }}
          onReviewProposal={onReviewProposal}
        />
      ) : (
        <FacilityDirectoryList
          matchingList={matchingList}
          totalFacilities={facilities.length}
          selectedFacilityId={selectedFacilityId}
          selectedZone={selectedZone}
          searchQuery={searchQuery}
          onToggleFacilityZoom={handleToggleFacilityZoom}
          onGetDirections={handleGetDirections}
          onSelectZone={onSelectZone}
        />
      )}
    </div>
  );
};
