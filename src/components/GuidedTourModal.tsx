import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Play } from 'lucide-react';

interface GuidedTourModalProps {
  open: boolean;
  ready?: boolean;
  onClose: () => void;
  onStartLiveDemo: () => void;
}

type PlacementSide = 'right' | 'left' | 'bottom' | 'top';

interface CoachStep {
  targetId: string;
  title: string;
  description: string;
  preferredSide: PlacementSide;
  padding?: number;
  borderRadius?: number;
}

const COACH_STEPS: CoachStep[] = [
  {
    targetId: 'tour-my-area',
    title: 'Pick Your Area',
    description:
      'Switch between Charminar, Jubilee Hills, or any Hyderabad zone to filter nearby hospitals.',
    preferredSide: 'right',
    padding: 6,
    borderRadius: 16,
  },
  {
    targetId: 'tour-kpis',
    title: 'Live Stock Health',
    description:
      'Check total medicines tracked, 7-day stockout risks, expiring value in ₹, and active transfers.',
    preferredSide: 'bottom',
    padding: 8,
    borderRadius: 24,
  },
  {
    targetId: 'tour-forecast-chart',
    title: 'Shortage Timeline',
    description:
      'Spot which essential medicines will run out first over the next 14 days.',
    preferredSide: 'right',
    padding: 6,
    borderRadius: 24,
  },
  {
    targetId: 'tour-network-map',
    title: 'Local Hospital Map',
    description:
      'See nearby clinics by stock status and get instant turn-by-turn road directions.',
    preferredSide: 'right',
    padding: 6,
    borderRadius: 24,
  },
  {
    targetId: 'tour-recommendations',
    title: 'Smart Action Plans',
    description:
      'Approve safe inter-hospital transfers or substitutions in one click before shelves run dry.',
    preferredSide: 'left',
    padding: 6,
    borderRadius: 24,
  },
  {
    targetId: 'tour-live-demo',
    title: 'Run the Full Simulation',
    description:
      'Tap Run Live Demo to watch an automated dengue surge, map transfer, and stock rescue in action.',
    preferredSide: 'top',
    padding: 6,
    borderRadius: 9999,
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface CalloutPosition {
  top: number;
  left: number;
  side: PlacementSide;
  arrowOffset: number;
}

const CALLOUT_WIDTH = 290;
const VIEWPORT_MARGIN = 12;
const TARGET_GAP = 14;

export const GuidedTourModal: React.FC<GuidedTourModalProps> = ({
  open,
  ready = true,
  onClose,
  onStartLiveDemo,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [calloutHeight, setCalloutHeight] = useState(164);
  const calloutRef = useRef<HTMLDivElement | null>(null);

  const step = COACH_STEPS[stepIdx] ?? COACH_STEPS[0];
  const isLast = stepIdx === COACH_STEPS.length - 1;

  // Always reset to Step 1 whenever the guide opens
  useEffect(() => {
    if (open) {
      setStepIdx(0);
    } else {
      setTargetRect(null);
    }
  }, [open]);

  const measureTarget = useCallback(() => {
    if (!open || !ready) return;
    const el = document.querySelector<HTMLElement>(
      `[data-tour-id="${step.targetId}"]`
    );
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    setTargetRect((prev) => {
      if (
        prev &&
        Math.abs(prev.top - r.top) < 0.5 &&
        Math.abs(prev.left - r.left) < 0.5 &&
        Math.abs(prev.width - r.width) < 0.5 &&
        Math.abs(prev.height - r.height) < 0.5
      ) {
        return prev;
      }
      return {
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      };
    });
  }, [open, ready, step.targetId]);

  // Smoothly scroll target element into view and track its position while scrolling settles
  useEffect(() => {
    if (!open || !ready) return;

    let rafId = 0;
    let stopTrackingAt = performance.now() + 550;

    const findAndScroll = () => {
      const el = document.querySelector<HTMLElement>(
        `[data-tour-id="${step.targetId}"]`
      );
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        measureTarget();
      }
    };

    findAndScroll();

    const tick = () => {
      measureTarget();
      if (performance.now() < stopTrackingAt) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    const handleViewportChange = () => {
      measureTarget();
    };

    window.addEventListener('scroll', handleViewportChange, true);
    window.addEventListener('resize', handleViewportChange);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleViewportChange, true);
      window.removeEventListener('resize', handleViewportChange);
    };
  }, [open, ready, step.targetId, stepIdx, measureTarget]);

  // Measure actual callout bubble height for precise viewport clamping
  useLayoutEffect(() => {
    if (!open || !calloutRef.current) return;
    const h = calloutRef.current.offsetHeight;
    if (h > 0 && Math.abs(h - calloutHeight) > 1) {
      setCalloutHeight(h);
    }
  }, [open, stepIdx, targetRect, calloutHeight]);

  // Close cleanly on Escape key
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !ready || !targetRect) return null;

  const pad = step.padding ?? 6;
  const cutTop = Math.max(4, targetRect.top - pad);
  const cutLeft = Math.max(4, targetRect.left - pad);
  const cutWidth = targetRect.width + pad * 2;
  const cutHeight = targetRect.height + pad * 2;
  const cutRight = cutLeft + cutWidth;
  const cutBottom = cutTop + cutHeight;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;

  const computeCalloutPosition = (): CalloutPosition => {
    const order: PlacementSide[] = (() => {
      switch (step.preferredSide) {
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
    })();

    const fitsSide = (side: PlacementSide): boolean => {
      if (side === 'right') return cutRight + TARGET_GAP + CALLOUT_WIDTH + VIEWPORT_MARGIN <= vw;
      if (side === 'left') return cutLeft - TARGET_GAP - CALLOUT_WIDTH - VIEWPORT_MARGIN >= 0;
      if (side === 'bottom') return cutBottom + TARGET_GAP + calloutHeight + VIEWPORT_MARGIN <= vh;
      return cutTop - TARGET_GAP - calloutHeight - VIEWPORT_MARGIN >= 0;
    };

    const chosenSide = order.find(fitsSide) ?? step.preferredSide;
    const targetCenterX = cutLeft + cutWidth / 2;
    const targetCenterY = cutTop + cutHeight / 2;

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
      const left = clampLeft(cutLeft - TARGET_GAP - CALLOUT_WIDTH);
      const top = clampTop(targetCenterY - calloutHeight / 2);
      const arrowOffset = Math.max(20, Math.min(calloutHeight - 20, targetCenterY - top));
      return { top, left, side: 'left', arrowOffset };
    }

    if (chosenSide === 'top') {
      const top = clampTop(cutTop - TARGET_GAP - calloutHeight);
      const left = clampLeft(targetCenterX - CALLOUT_WIDTH / 2);
      const arrowOffset = Math.max(20, Math.min(CALLOUT_WIDTH - 20, targetCenterX - left));
      return { top, left, side: 'top', arrowOffset };
    }

    const top = clampTop(cutBottom + TARGET_GAP);
    const left = clampLeft(targetCenterX - CALLOUT_WIDTH / 2);
    const arrowOffset = Math.max(20, Math.min(CALLOUT_WIDTH - 20, targetCenterX - left));
    return { top, left, side: 'bottom', arrowOffset };
  };

  const pos = computeCalloutPosition();

  const handleLaunchDemo = () => {
    setStepIdx(0);
    onClose();
    onStartLiveDemo();
  };

  const handleNextOrRun = () => {
    if (isLast) {
      handleLaunchDemo();
    } else {
      setStepIdx((i) => Math.min(COACH_STEPS.length - 1, i + 1));
    }
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[2000] pointer-events-auto"
        role="dialog"
        aria-modal="true"
        aria-label={step.title}
      >
        {/* Transparent click-shield behind cutout; dark overlay is rendered via cutout box-shadow so the target stays 100% bright */}
        <div
          className="fixed inset-0 bg-transparent"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Adobe Scan–Style Glowing Cutout Ring + Dimmed Outer Scrim */}
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            top: cutTop,
            left: cutLeft,
            width: cutWidth,
            height: cutHeight,
            borderRadius: step.borderRadius ?? 18,
            border: '2px solid #2dd4bf',
            boxShadow:
              '0 0 0 9999px rgba(7, 19, 18, 0.56), 0 0 22px rgba(45, 212, 191, 0.5)',
            transition: 'all 260ms cubic-bezier(0.16, 1, 0.3, 1)',
            pointerEvents: 'none',
          }}
        />

        {/* Compact Floating Coach-Mark Bubble (290px width, 16px radius, pointer arrow) */}
        <motion.div
          ref={calloutRef}
          key={stepIdx}
          initial={{ opacity: 0, scale: 0.96, y: 4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 4 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            width: CALLOUT_WIDTH,
            borderRadius: 16,
          }}
          className="bg-white/95 dark:bg-[#0d1f1d]/95 backdrop-blur-2xl border border-teal-500/35 dark:border-teal-400/35 shadow-[0_18px_48px_rgba(7,19,18,0.28)] dark:shadow-[0_20px_54px_rgba(0,0,0,0.65)] p-4 text-teal-950 dark:text-slate-100"
        >
          {/* Directional Triangle Pointer Aimed at Highlighted Feature */}
          {pos.side === 'bottom' && (
            <span
              aria-hidden="true"
              style={{ left: pos.arrowOffset - 6 }}
              className="absolute -top-[7px] w-3 h-3 rotate-45 bg-white/95 dark:bg-[#0d1f1d]/95 border-l border-t border-teal-500/35 dark:border-teal-400/35"
            />
          )}
          {pos.side === 'top' && (
            <span
              aria-hidden="true"
              style={{ left: pos.arrowOffset - 6 }}
              className="absolute -bottom-[7px] w-3 h-3 rotate-45 bg-white/95 dark:bg-[#0d1f1d]/95 border-r border-b border-teal-500/35 dark:border-teal-400/35"
            />
          )}
          {pos.side === 'right' && (
            <span
              aria-hidden="true"
              style={{ top: pos.arrowOffset - 6 }}
              className="absolute -left-[7px] w-3 h-3 rotate-45 bg-white/95 dark:bg-[#0d1f1d]/95 border-l border-b border-teal-500/35 dark:border-teal-400/35"
            />
          )}
          {pos.side === 'left' && (
            <span
              aria-hidden="true"
              style={{ top: pos.arrowOffset - 6 }}
              className="absolute -right-[7px] w-3 h-3 rotate-45 bg-white/95 dark:bg-[#0d1f1d]/95 border-r border-t border-teal-500/35 dark:border-teal-400/35"
            />
          )}

          <h2 className="text-[15px] font-bold tracking-tight text-teal-950 dark:text-white font-display leading-snug">
            {step.title}
          </h2>
          <p className="text-xs text-teal-900/80 dark:text-slate-300 mt-1.5 leading-relaxed">
            {step.description}
          </p>

          {/* Bottom Control Row: Progress Dots, Skip, Next / Run Live Demo */}
          <div className="mt-4 pt-2.5 border-t border-teal-950/10 dark:border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5" aria-label={`Step ${stepIdx + 1} of ${COACH_STEPS.length}`}>
              {COACH_STEPS.map((s, idx) => (
                <button
                  key={s.targetId}
                  type="button"
                  aria-label={`Go to ${s.title}`}
                  onClick={() => setStepIdx(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === stepIdx
                      ? 'w-4 bg-teal-600 dark:bg-teal-400'
                      : 'w-1.5 bg-teal-950/20 dark:bg-white/25 hover:bg-teal-950/40 dark:hover:bg-white/45'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-medium text-teal-900/65 dark:text-slate-400 hover:text-teal-950 dark:hover:text-white transition-colors cursor-pointer"
              >
                Skip
              </button>

              <button
                type="button"
                onClick={handleNextOrRun}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-full bg-[#0b2824] dark:bg-teal-600 hover:bg-[#123d37] dark:hover:bg-teal-500 text-white inline-flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer whitespace-nowrap"
              >
                {isLast ? (
                  <>
                    <Play className="w-3 h-3 fill-current" />
                    <span>Run Live Demo</span>
                  </>
                ) : (
                  <span>Next</span>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
