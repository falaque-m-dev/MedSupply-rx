import { PlacementSide } from '../tourSteps';

export interface CalloutPosition {
  top: number;
  left: number;
  side: PlacementSide;
  arrowOffset: number;
}

export interface CutRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const CALLOUT_WIDTH = 290;
const VIEWPORT_MARGIN = 12;
const TARGET_GAP = 14;

function sideOrder(preferred: PlacementSide): PlacementSide[] {
  switch (preferred) {
    case 'right':
      return ['right', 'bottom', 'left', 'top'];
    case 'left':
      return ['left', 'bottom', 'right', 'top'];
    case 'top':
      return ['top', 'left', 'bottom', 'right'];
    case 'bottom':
    default:
      return ['bottom', 'top', 'right', 'left'];
  }
}

export function computeCalloutPosition(
  preferredSide: PlacementSide,
  cut: CutRect,
  vw: number,
  vh: number,
  calloutHeight: number
): CalloutPosition {
  const cutRight = cut.left + cut.width;
  const cutBottom = cut.top + cut.height;

  const fitsSide = (side: PlacementSide): boolean => {
    if (side === 'right') return cutRight + TARGET_GAP + CALLOUT_WIDTH + VIEWPORT_MARGIN <= vw;
    if (side === 'left') return cut.left - TARGET_GAP - CALLOUT_WIDTH - VIEWPORT_MARGIN >= 0;
    if (side === 'bottom') return cutBottom + TARGET_GAP + calloutHeight + VIEWPORT_MARGIN <= vh;
    return cut.top - TARGET_GAP - calloutHeight - VIEWPORT_MARGIN >= 0;
  };

  const chosenSide = sideOrder(preferredSide).find(fitsSide) ?? preferredSide;
  const targetCenterX = cut.left + cut.width / 2;
  const targetCenterY = cut.top + cut.height / 2;

  const clampLeft = (val: number) =>
    Math.max(VIEWPORT_MARGIN, Math.min(vw - CALLOUT_WIDTH - VIEWPORT_MARGIN, val));
  const clampTop = (val: number) =>
    Math.max(VIEWPORT_MARGIN, Math.min(vh - calloutHeight - VIEWPORT_MARGIN, val));

  if (chosenSide === 'right') {
    const left = clampLeft(cutRight + TARGET_GAP);
    const top = clampTop(targetCenterY - calloutHeight / 2);
    const arrowOffset = Math.max(20, Math.min(calloutHeight - 20, targetCenterY - top));
    return { top, left, side: 'right', arrowOffset };
  }

  if (chosenSide === 'left') {
    const left = clampLeft(cut.left - TARGET_GAP - CALLOUT_WIDTH);
    const top = clampTop(targetCenterY - calloutHeight / 2);
    const arrowOffset = Math.max(20, Math.min(calloutHeight - 20, targetCenterY - top));
    return { top, left, side: 'left', arrowOffset };
  }

  if (chosenSide === 'top') {
    const top = clampTop(cut.top - TARGET_GAP - calloutHeight);
    const left = clampLeft(targetCenterX - CALLOUT_WIDTH / 2);
    const arrowOffset = Math.max(20, Math.min(CALLOUT_WIDTH - 20, targetCenterX - left));
    return { top, left, side: 'top', arrowOffset };
  }

  const top = clampTop(cutBottom + TARGET_GAP);
  const left = clampLeft(targetCenterX - CALLOUT_WIDTH / 2);
  const arrowOffset = Math.max(20, Math.min(CALLOUT_WIDTH - 20, targetCenterX - left));
  return { top, left, side: 'bottom', arrowOffset };
}
