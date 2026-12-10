import { MutableRefObject, useEffect, useRef, useState } from 'react';
import { localityOf } from '../../context/CityContext';
import L from 'leaflet';
import { Facility, ForecastResult, Zone } from '../../../shared/types';
import { ComputedRoute, SimulatedArea } from '../../utils/geo';
import { EnrichedFacility } from './facilityMapData';
import { STATUS_META, TooltipDir, assignNonOverlappingDirections } from './mapConfig';

interface UseFacilityMarkersArgs {
  markersLayerRef: MutableRefObject<L.LayerGroup | null>;
  theme: 'light' | 'dark';
  zoneFacilities: EnrichedFacility[];
  selectedZone: Zone | null;
  selectedFacilityId: string | null;
  currentArea: SimulatedArea;
  activeRoute: ComputedRoute | null;
  matchedByFacilityId: Map<string, { matchesQuery: boolean; matchedMeds: ForecastResult[] }>;
  onSelectFacility: (id: string | null) => void;
  onGetDirections: (facility: Facility) => void;
}

export function useFacilityMarkers({
  markersLayerRef,
  theme,
  zoneFacilities,
  selectedZone,
  selectedFacilityId,
  currentArea,
  activeRoute,
  matchedByFacilityId,
  onSelectFacility,
  onGetDirections,
}: UseFacilityMarkersArgs) {
  const markerMapRef = useRef<Map<string, L.CircleMarker>>(new Map());
  const tooltipMapRef = useRef<Map<string, L.Tooltip>>(new Map());
  const [hoveredFacilityId, setHoveredFacilityId] = useState<string | null>(null);

  const matchedRef = useRef(matchedByFacilityId);
  matchedRef.current = matchedByFacilityId;

  const handlersRef = useRef({
    onSelectFacility,
    handleGetDirections: onGetDirections,
  });
  handlersRef.current = {
    onSelectFacility,
    handleGetDirections: onGetDirections,
  };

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
      metaEl.textContent = `${meta.label} · ${localityOf(facility.city)}`;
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
        badgeSpan.setAttribute('style', theme === 'dark' ? meta.pillStyleDark : meta.pillStyle);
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
      keyboard: false,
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
  }, [markersLayerRef, zoneFacilities, selectedZone, currentArea, theme]);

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

  return { hoveredFacilityId, markerMapRef };
}
