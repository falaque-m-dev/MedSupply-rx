import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TrendingDown } from 'lucide-react';
import { ForecastResult, PRIORITY_MED_SKUS } from '../../shared/types';

interface ForecastChartCardProps {
  forecasts: ForecastResult[];
  selectedFacilityId: string | null;
  allowedFacilityIds?: Set<string> | null;
}

const LINE_COLORS = ['#dc2626', '#0f766e', '#475569'];
const PRIORITY_SET = new Set<string>(PRIORITY_MED_SKUS);
const CHART_DAYS = [0, 3, 7, 10, 14] as const;
const CHART_DAY_LABELS = ['Today', '3 Days', '7 Days', '10 Days', '14 Days'] as const;

function shortMedicineLabel(name: string): string {
  const base = name.split(' (')[0].trim();
  if (base.startsWith('Vitamin D3')) return 'Vit D3';
  if (base.startsWith('Vitamin B')) return 'Vit B';
  if (base.startsWith('Vitamin A')) return 'Vit A';
  if (base.startsWith('Electral ORS')) return 'ORS';
  if (base.startsWith('Cetirizine')) return 'Cetirizine';
  if (base.startsWith('Aspirin')) return 'Aspirin';
  return base;
}

export const ForecastChartCard: React.FC<ForecastChartCardProps> = ({
  forecasts,
  selectedFacilityId,
  allowedFacilityIds,
}) => {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const chartWrapRef = useRef<HTMLDivElement | null>(null);
  const [chartSize, setChartSize] = useState({ width: 420, height: 240 });

  useEffect(() => {
    const el = chartWrapRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nextW = Math.max(260, Math.round(rect.width));
        const nextH = Math.max(185, Math.round(rect.height));
        setChartSize((prev) =>
          prev.width === nextW && prev.height === nextH
            ? prev
            : { width: nextW, height: nextH }
        );
      }
    };

    updateSize();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateSize);
      return () => window.removeEventListener('resize', updateSize);
    }

    const observer = new ResizeObserver(() => updateSize());
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const topSeries = useMemo(() => {
    const scoped = selectedFacilityId
      ? forecasts.filter((f) => f.facilityId === selectedFacilityId)
      : allowedFacilityIds
        ? forecasts.filter((f) => allowedFacilityIds.has(f.facilityId))
        : forecasts;

    const prioritySorted = [...scoped]
      .filter((f) => PRIORITY_SET.has(f.sku))
      .sort((a, b) => a.daysUntilStockout - b.daysUntilStockout);

    const chosen: ForecastResult[] = [];
    const seenSkus = new Set<string>();

    for (const item of prioritySorted) {
      if (!seenSkus.has(item.sku)) {
        chosen.push(item);
        seenSkus.add(item.sku);
        if (chosen.length === 3) break;
      }
    }

    if (chosen.length < 3) {
      const remaining = [...scoped].sort(
        (a, b) => a.daysUntilStockout - b.daysUntilStockout
      );
      for (const item of remaining) {
        if (!seenSkus.has(item.sku)) {
          chosen.push(item);
          seenSkus.add(item.sku);
          if (chosen.length === 3) break;
        }
      }
    }

    return chosen;
  }, [forecasts, selectedFacilityId, allowedFacilityIds]);

  const days = CHART_DAYS;
  const dayLabels = CHART_DAY_LABELS;

  const seriesData = useMemo(() => {
    return topSeries.map((item, idx) => {
      const startCoverageDays = Math.max(1, item.daysUntilStockout);
      const maxScaleDays = 16;
      const points = CHART_DAYS.map((d) => {
        const remainingDays = Math.max(0, startCoverageDays - d);
        const pct = Math.min(100, Math.round((remainingDays / maxScaleDays) * 100));
        const unitsLeft = Math.max(
          0,
          Math.round(item.currentStock - d * item.effectiveDailyDemand)
        );
        return { day: d, pct, unitsLeft };
      });
      return {
        item,
        shortLabel: shortMedicineLabel(item.medicineName),
        color: LINE_COLORS[idx % LINE_COLORS.length],
        points,
      };
    });
  }, [topSeries]);

  const primaryRisk = seriesData[0];

  const width = chartSize.width;
  const height = chartSize.height;
  const padL = 34;
  const padR = 20;
  const padT = 26;
  const padB = 28;
  const plotW = Math.max(120, width - padL - padR);
  const plotH = Math.max(100, height - padT - padB);

  const xForIndex = useCallback(
    (i: number) => padL + (i / (CHART_DAYS.length - 1)) * plotW,
    [plotW]
  );
  const yForPct = useCallback(
    (pct: number) => padT + ((100 - pct) / 100) * plotH,
    [plotH]
  );

  const buildSmoothPath = (pts: Array<{ x: number; y: number }>) => {
    if (pts.length === 0) return '';
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const curr = pts[i];
      const next = pts[i + 1];
      const midX = (curr.x + next.x) / 2;
      d += ` C ${midX} ${curr.y}, ${midX} ${next.y}, ${next.x} ${next.y}`;
    }
    return d;
  };

  const buildAreaPath = (pts: Array<{ x: number; y: number }>) => {
    if (pts.length === 0) return '';
    const line = buildSmoothPath(pts);
    const baselineY = padT + plotH;
    return `${line} L ${pts[pts.length - 1].x} ${baselineY} L ${pts[0].x} ${baselineY} Z`;
  };

  const riskCalloutPt = useMemo(() => {
    if (!primaryRisk) return null;
    const targetIdx = primaryRisk.points.findIndex((p) => p.pct <= 15);
    const idx = targetIdx === -1 ? 2 : targetIdx;
    return {
      x: xForIndex(idx),
      y: yForPct(primaryRisk.points[idx].pct),
      daysLeft: primaryRisk.item.daysUntilStockout,
    };
  }, [primaryRisk, xForIndex, yForPct]);

  return (
    <div className="bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_32px_rgba(12,38,34,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.4)] rounded-3xl p-4 flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-teal-900/10 dark:bg-teal-400/15 flex items-center justify-center">
            <TrendingDown className="w-3.5 h-3.5 text-teal-900 dark:text-teal-300 shrink-0" />
          </div>
          <h2 className="text-sm font-semibold text-teal-950 dark:text-slate-100">
            Predictive Stockout Forecast
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-teal-900/80 dark:text-slate-300">
          {seriesData.map((s) => (
            <span key={`${s.item.facilityId}-${s.item.sku}`} className="flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full inline-block"
                style={{ backgroundColor: s.color }}
              />
              <span className="truncate max-w-[100px]">
                {s.shortLabel}
              </span>
            </span>
          ))}
        </div>
      </div>

      <div className="mt-2.5 flex-1 min-h-[210px] max-h-[340px] flex flex-col relative rounded-2xl bg-white/55 dark:bg-black/25 border border-white/70 dark:border-white/10 p-2">
        <div ref={chartWrapRef} className="flex-1 w-full min-h-[195px] relative">
          <svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${width} ${height}`}
            className="absolute inset-0 w-full h-full block select-none"
            role="img"
            aria-label="14-day medicine stockout forecast chart"
          >
            <title>14-day medicine stockout forecast</title>
            <desc>
              {seriesData.length > 0
                ? seriesData
                    .map(
                      (s) =>
                        `${s.shortLabel}: ${s.item.currentStock} units on hand, projected stockout in ${s.item.daysUntilStockout} days`
                    )
                    .join('. ')
                : 'No forecast data is available for the selected scope.'}
            </desc>
          <defs>
            <linearGradient id="glass-area-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f766e" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#0f766e" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 25, 50, 75, 100].map((tick) => {
            const y = yForPct(tick);
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  className="stroke-teal-950/10 dark:stroke-white/10"
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-teal-900/60 dark:fill-slate-400 text-[10px] font-mono"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {dayLabels.map((lbl, i) => (
            <text
              key={lbl}
              x={xForIndex(i)}
              y={height - 6}
              textAnchor="middle"
              className="fill-teal-900/70 dark:fill-slate-400 text-[10px]"
            >
              {lbl}
            </text>
          ))}

          {seriesData[1] && (
            <path
              d={buildAreaPath(
                seriesData[1].points.map((p, idx) => ({
                  x: xForIndex(idx),
                  y: yForPct(p.pct),
                }))
              )}
              fill="url(#glass-area-grad)"
            />
          )}

          {seriesData.map((s) => {
            const coords = s.points.map((p, idx) => ({
              x: xForIndex(idx),
              y: yForPct(p.pct),
            }));
            return (
              <g key={`${s.item.facilityId}-${s.item.sku}`}>
                <path
                  d={buildSmoothPath(coords)}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                {coords.map((c, idx) => (
                  <circle
                    key={idx}
                    cx={c.x}
                    cy={c.y}
                    r={hoveredDay === idx ? 4.5 : 2.8}
                    fill={s.color}
                    className="cursor-pointer transition-all"
                    tabIndex={0}
                    role="img"
                    aria-label={`${s.item.medicineName} at ${s.item.facilityName}, ${dayLabels[idx]}: ${s.points[idx].unitsLeft} units remaining`}
                    onMouseEnter={() => setHoveredDay(idx)}
                    onMouseLeave={() => setHoveredDay(null)}
                    onFocus={() => setHoveredDay(idx)}
                    onBlur={() => setHoveredDay(null)}
                  />
                ))}
              </g>
            );
          })}

          {riskCalloutPt && (
            <g
              transform={`translate(${Math.min(
                width - 68,
                Math.max(padL + 64, riskCalloutPt.x)
              )}, ${Math.min(
                padT + plotH - 18,
                Math.max(28, riskCalloutPt.y - 26)
              )})`}
            >
              <rect
                x="-64"
                y="-22"
                width="128"
                height="34"
                rx="10"
                fill="#0b2824"
                className="dark:fill-rose-600"
              />
              <text
                textAnchor="middle"
                dy="-7"
                className="fill-white text-[10px] font-semibold"
              >
                Stockout Risk
              </text>
              <text
                textAnchor="middle"
                dy="6"
                className="fill-rose-200 dark:fill-rose-100 text-[10px] font-mono"
              >
                in {riskCalloutPt.daysLeft} Days
              </text>
            </g>
          )}
          </svg>
        </div>
      </div>

      <div className="pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-teal-900/75 dark:text-slate-400">
        {hoveredDay !== null && primaryRisk ? (
          <span className="font-mono tabular-nums text-teal-950 dark:text-slate-100">
            Day {days[hoveredDay]}:{' '}
            {seriesData
              .map(
                (s) =>
                  `${s.shortLabel} ${s.points[hoveredDay].unitsLeft}u`
              )
              .join(' · ')}
          </span>
        ) : primaryRisk ? (
          <span className="truncate">
            Urgent: <strong className="text-teal-950 dark:text-white font-semibold">{primaryRisk.item.medicineName}</strong>
          </span>
        ) : (
          <span>All tracked facilities nominal</span>
        )}
        <span className="text-[11px] font-mono">14d trend horizon</span>
      </div>
    </div>
  );
};
