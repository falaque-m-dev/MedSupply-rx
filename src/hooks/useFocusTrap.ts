import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

let scrollLockCount = 0;
let previousBodyOverflow = '';
const trapStack: symbol[] = [];

/**
 * Traps keyboard focus inside a dialog, closes on Escape, restores focus to the
 * previously active element on unmount, and optionally locks body scrolling.
 */
export function useFocusTrap<T extends HTMLElement>(
  containerRef: RefObject<T | null>,
  active: boolean,
  onClose?: () => void,
  lockScroll = true,
  resetKey?: string | number
) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!active) return;
    const container = containerRef.current;
    if (!container) return;

    const trapToken = Symbol('focus-trap');
    trapStack.push(trapToken);

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const getFocusable = () =>
      Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) =>
          el.getAttribute('aria-hidden') !== 'true' &&
          (el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement)
      );

    const preferred = container.querySelector<HTMLElement>('[data-autofocus]');
    (preferred ?? getFocusable()[0] ?? container).focus({ preventScroll: false });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (trapStack[trapStack.length - 1] !== trapToken) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current?.();
        return;
      }
      if (event.key !== 'Tab') return;

      const items = getFocusable();
      if (items.length === 0) {
        event.preventDefault();
        event.stopPropagation();
        container.focus();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      if (!container.contains(document.activeElement)) {
        event.preventDefault();
        event.stopPropagation();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === container)) {
        event.preventDefault();
        event.stopPropagation();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        event.stopPropagation();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    if (lockScroll) {
      if (scrollLockCount === 0) {
        previousBodyOverflow = document.body.style.overflow;
      }
      scrollLockCount += 1;
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      const stackIndex = trapStack.indexOf(trapToken);
      if (stackIndex !== -1) trapStack.splice(stackIndex, 1);
      if (lockScroll) {
        scrollLockCount = Math.max(0, scrollLockCount - 1);
        if (scrollLockCount === 0) {
          document.body.style.overflow = previousBodyOverflow;
        }
      }
      previouslyFocused?.focus({ preventScroll: true });
    };
  }, [active, containerRef, lockScroll, resetKey]);
}
