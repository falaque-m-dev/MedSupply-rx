import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';

export interface GlassSelectOption {
  value: string;
  label: string;
  buttonLabel?: string;
  sublabel?: string;
}

interface GlassSelectProps {
  value: string;
  options: GlassSelectOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  icon?: React.ReactNode;
  buttonClassName?: string;
  menuClassName?: string;
  align?: 'left' | 'right';
}

export const GlassSelect: React.FC<GlassSelectProps> = ({
  value,
  options,
  onChange,
  ariaLabel,
  icon,
  buttonClassName = '',
  menuClassName = '',
  align = 'left',
}) => {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(() =>
    Math.max(
      0,
      options.findIndex((o) => o.value === value)
    )
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selectedOption =
    options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    const idx = options.findIndex((o) => o.value === value);
    if (idx >= 0) setHighlightedIndex(idx);
  }, [value, options]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setHighlightedIndex((prev) => (prev + 1) % Math.max(1, options.length));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setHighlightedIndex(
          (prev) => (prev - 1 + options.length) % Math.max(1, options.length)
        );
      }
    } else if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault();
      const target = options[highlightedIndex];
      if (target) {
        onChange(target.value);
        setOpen(false);
      }
    } else if (e.key === 'Tab' && open) {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={`${ariaLabel}: ${selectedOption?.buttonLabel ?? selectedOption?.label ?? ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
        className={`w-full flex items-center justify-between gap-2.5 pl-3 pr-4 py-2 text-[11.5px] font-medium rounded-2xl bg-white/80 dark:bg-black/30 hover:bg-white dark:hover:bg-black/45 border border-white/85 dark:border-white/15 text-teal-950 dark:text-slate-100 shadow-xs transition-all cursor-pointer focus:outline-none focus:border-teal-700 dark:focus:border-teal-400 focus:ring-2 focus:ring-teal-700/15 dark:focus:ring-teal-400/20 ${buttonClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1 text-left">
          {icon && <span className="shrink-0 flex items-center">{icon}</span>}
          <span className="truncate">
            {selectedOption?.buttonLabel ?? selectedOption?.label ?? ''}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-teal-900/80 dark:text-slate-300 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute z-50 mt-1.5 left-0 right-0 w-full rounded-2xl p-1.5 bg-white/95 dark:bg-[#0b1f1c]/95 backdrop-blur-2xl border border-teal-950/10 dark:border-white/15 shadow-[0_14px_38px_rgba(12,38,34,0.18)] dark:shadow-[0_18px_42px_rgba(0,0,0,0.6)] ${align === 'right' ? 'origin-top-right' : 'origin-top-left'} ${menuClassName}`}
          >
            <ul
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel}
              className="max-h-60 overflow-y-auto pr-1.5 space-y-0.5"
            >
              {options.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <li key={opt.value || '__all__'} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left text-[11.5px] transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#0b2824] dark:bg-teal-700 text-white font-medium shadow-xs'
                          : isHighlighted
                            ? 'bg-teal-950/[0.06] dark:bg-white/10 text-teal-950 dark:text-white'
                            : 'text-teal-950/90 dark:text-slate-200 hover:bg-teal-950/[0.06] dark:hover:bg-white/10'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate leading-tight">{opt.label}</div>
                        {opt.sublabel && (
                          <div
                            className={`text-[10px] truncate mt-0.5 ${
                              isSelected
                                ? 'text-teal-100/85'
                                : 'text-teal-900/80 dark:text-slate-400'
                            }`}
                          >
                            {opt.sublabel}
                          </div>
                        )}
                      </div>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-emerald-300 dark:text-white shrink-0" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
