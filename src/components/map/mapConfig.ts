import L from 'leaflet';
import { Facility } from '../../../shared/types';

export type FacilityPinStatus = 'surplus' | 'warning' | 'critical';
export type TooltipDir = 'top' | 'right' | 'bottom' | 'left';

export const STATUS_META: Record<
  FacilityPinStatus,
  {
    label: string;
    color: string;
    badgeBg: string;
    badgeText: string;
    pillStyle: string;
    pillStyleDark: string;
  }
> = {
  surplus: {
    label: 'Healthy Surplus',
    color: '#10b981',
    badgeBg: 'rgba(16, 185, 129, 0.14)',
    badgeText: 'text-emerald-700 dark:text-emerald-400',
    pillStyle: 'background:rgba(16,185,129,0.16);color:#047857;',
    pillStyleDark: 'background:rgba(16,185,129,0.22);color:#6ee7b7;',
  },
  warning: {
    label: 'Low Stock',
    color: '#f59e0b',
    badgeBg: 'rgba(245, 158, 11, 0.16)',
    badgeText: 'text-amber-700 dark:text-amber-400',
    pillStyle: 'background:rgba(245,158,11,0.18);color:#b45309;',
    pillStyleDark: 'background:rgba(245,158,11,0.22);color:#fcd34d;',
  },
  critical: {
    label: 'Stockout Risk',
    color: '#ef4444',
    badgeBg: 'rgba(239, 68, 68, 0.15)',
    badgeText: 'text-rose-700 dark:text-rose-400',
    pillStyle: 'background:rgba(239,68,68,0.16);color:#b91c1c;',
    pillStyleDark: 'background:rgba(239,68,68,0.22);color:#fca5a5;',
  },
};

const LIGHT_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
const DARK_BASE_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
const DARK_REF_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}';

export function renderTilesForTheme(group: L.LayerGroup, theme: 'light' | 'dark') {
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

const DIR_OFFSETS: Record<TooltipDir, [number, number]> = {
  top: [0, -11],
  right: [11, 0],
  bottom: [0, 11],
  left: [-11, 0],
};

export function assignNonOverlappingDirections(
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
