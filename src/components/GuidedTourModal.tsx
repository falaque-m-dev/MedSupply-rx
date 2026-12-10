import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Play } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { COACH_STEPS } from './tourSteps';
import { CalloutArrow } from './tour/CalloutArrow';
import { CALLOUT_WIDTH, computeCalloutPosition } from './tour/calloutPosition';

interface GuidedTourModalProps {
  open: boolean;
  ready?: boolean;
  onClose: () => void;
  onStartLiveDemo: () => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findTarget(id: string): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>(`[data-tour-id^="${id}"]`);
  return Array.from(all).find((el) => el.getBoundingClientRect().width > 0) ?? null;
}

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
  const tourActive = open && ready && Boolean(targetRect);

  useFocusTrap(calloutRef, tourActive, onClose, false, stepIdx);

  useEffect(() => {
    if (open) {
      setStepIdx(0);
    } else {
      setTargetRect(null);
    }
  }, [open]);

  const measureTarget = useCallback(() => {
    if (!open || !ready) return;
    const el = findTarget(step.targetId);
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

  useEffect(() => {
    if (!open || !ready) return;

    let rafId = 0;
    const stopTrackingAt = performance.now() + 550;

    const findAndScroll = () => {
      const el = findTarget(step.targetId);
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

  useLayoutEffect(() => {
    if (!open || !calloutRef.current) return;
    const h = calloutRef.current.offsetHeight;
    if (h > 0 && Math.abs(h - calloutHeight) > 1) {
      setCalloutHeight(h);
    }
  }, [open, stepIdx, targetRect, calloutHeight]);

  if (!open || !ready || !targetRect) return null;

  const pad = step.padding ?? 6;
  const cutTop = Math.max(4, targetRect.top - pad);
  const cutLeft = Math.max(4, targetRect.left - pad);
  const cutWidth = targetRect.width + pad * 2;
  const cutHeight = targetRect.height + pad * 2;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;

  const pos = computeCalloutPosition(
    step.preferredSide,
    { top: cutTop, left: cutLeft, width: cutWidth, height: cutHeight },
    vw,
    vh,
    calloutHeight
  );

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

        <div
          className="fixed inset-0 bg-transparent"
          onClick={onClose}
          aria-hidden="true"
        />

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

        <motion.div
          ref={calloutRef}
          tabIndex={-1}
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
          className="bg-white dark:bg-slate-900  border border-teal-500/35 dark:border-teal-400/35 shadow-sm dark:shadow-sm p-4 text-teal-950 dark:text-slate-100"
        >

          <CalloutArrow pos={pos} />

          <h2 className="text-[15px] font-bold tracking-tight text-teal-950 dark:text-white font-display leading-snug">
            {step.title}
          </h2>
          <p className="text-xs text-teal-900/80 dark:text-slate-300 mt-1.5 leading-relaxed">
            {step.description}
          </p>

          <div className="mt-4 pt-2.5 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-x-2 gap-y-2">            <div className="flex items-center" aria-label={`Step ${stepIdx + 1} of ${COACH_STEPS.length}`}>
              {COACH_STEPS.map((s, idx) => (
                <button
                  key={s.targetId}
                  type="button"
                  aria-label={`Go to ${s.title}`}
                  onClick={() => setStepIdx(idx)}
                  className="group flex h-6 min-w-6 items-center justify-center cursor-pointer"
                >
                  <span
                    className={`h-1.5 rounded-full transition-all ${
                      idx === stepIdx
                        ? 'w-4 bg-teal-600 dark:bg-teal-400'
                        : 'w-1.5 bg-teal-950/20 dark:bg-white/25 group-hover:bg-teal-950/40 dark:group-hover:bg-white/45'
                    }`}
                  />
                </button>
              ))}
            </div>

            <div className="ms-auto flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-medium text-teal-900/80 dark:text-slate-400 hover:text-teal-950 dark:hover:text-white transition-colors cursor-pointer"
              >
                Skip
              </button>

              <button
                type="button"
                data-autofocus
                onClick={handleNextOrRun}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-full bg-teal-700 dark:bg-teal-700 hover:bg-teal-800 dark:hover:bg-teal-800 text-white inline-flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer whitespace-nowrap"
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
