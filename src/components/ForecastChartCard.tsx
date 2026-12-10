import React, { useCallback, useMemo, useState } from 'react';
import { TrendingDown } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { ForecastResult } from '../../shared/types';
import { useChartSize } from '../hooks/useChartSize';
import {
  MAX_CHART_DAYS,
  REORDER_ZONE_PCT,
  CHART_DAYS,
  CHART_DAY_LABELS,
  buildAreaPath,
  buildSeriesData,
  buildSmoothPath,
  selectTopSeries,
} from './chart/forecastSeries';

interface ForecastChartCardProps {
  forecasts: ForecastResult[];
  selectedFacilityId: string | null;
  allowedFacilityIds?: Set<string> | null;
}

export const ForecastChartCard: React.FC<ForecastChartCardProps> = ({
  forecasts,
  selectedFacilityId,
  allowedFacilityIds,
}) => {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const { ref: chartWrapRef, size: chartSize } = useChartSize();
  const reduce = useReducedMotion();

  const topSeries = useMemo(
    () => selectTopSeries(forecasts, selectedFacilityId, allowedFacilityIds),
    [forecasts, selectedFacilityId, allowedFacilityIds]
  );

  const days = CHART_DAYS;
  const dayLabels = CHART_DAY_LABELS;
  const seriesData = useMemo(() => buildSeriesData(topSeries), [topSeries]);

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
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-sm rounded-xl p-4 flex flex-col justify-between h-full">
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
              <svg width="22" height="6" aria-hidden="true">
                <line x1="0" x2="22" y1="3" y2="3" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dash} strokeLinecap="round" />
              </svg>
              <span className="truncate max-w-[100px]">
                {s.shortLabel}
              </span>
            </span>
          ))}
        </div>
      </div>

      <div className="mt-2.5 flex-1 min-h-[210px] max-h-[340px] flex flex-col relative rounded-lg bg-muted/40 border border-border dark:border-white/10 p-2">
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
            {seriesData.map((s, i) => (
              <linearGradient key={i} id={`fc-grad-${i}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity="0.22" />
                <stop offset="100%" stopColor={s.color} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>

          <rect
            x={padL}
            y={yForPct(REORDER_ZONE_PCT)}
            width={width - padL - padR}
            height={padT + plotH - yForPct(REORDER_ZONE_PCT)}
            className="fill-red-500/10"
          />
          <text
            x={width - padR - 6}
            y={yForPct(REORDER_ZONE_PCT) - 5}
            textAnchor="end"
            className="fill-red-700 dark:fill-red-300 text-[10px] font-semibold"
          >
            Reorder zone
          </text>

          {[0, 25, 50, 75, 100].map((tick) => {
            const y = yForPct(tick);
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-white/10"
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-600 dark:fill-slate-400 text-[10px] font-mono"
                >
                  {Math.round((tick / 100) * MAX_CHART_DAYS)}d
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
              className="fill-slate-600 dark:fill-slate-400 text-[10px]"
            >
              {lbl}
            </text>
          ))}

          {hoveredDay !== null && (
            <line
              x1={xForIndex(hoveredDay)}
              x2={xForIndex(hoveredDay)}
              y1={padT}
              y2={padT + plotH}
              className="stroke-slate-400 dark:stroke-slate-500"
              strokeDasharray="3 3"
            />
          )}

          {seriesData.map((s, si) => {
            const coords = s.points.map((p, idx) => ({
              x: xForIndex(idx),
              y: yForPct(p.pct),
            }));
            return (
              <g key={`${s.item.facilityId}-${s.item.sku}`}>
                <motion.path
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.8, delay: 0.5 + si * 0.2 }}
                  d={buildAreaPath(coords, padT + plotH)}
                  fill={`url(#fc-grad-${si})`}
                />
                <motion.path
                  initial={reduce ? false : { pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 1.1, ease: 'easeOut', delay: si * 0.2 }}
                  strokeDasharray={s.dash}
                  d={buildSmoothPath(coords)}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                {coords.map((c, idx) => (
                  <motion.circle
                    key={idx}
                    initial={reduce ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.3, delay: 0.6 + idx * 0.05 }}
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
                className="fill-red-700 dark:fill-red-600"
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
                className="fill-red-50 text-[10px] font-mono"
              >
                in {riskCalloutPt.daysLeft} Days
              </text>
            </g>
          )}
          </svg>
        </div>
      </div>

      <div className="pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-teal-900/80 dark:text-slate-400">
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
        <span className="text-[11px] font-mono">14-day horizon · y-axis = days of cover</span>
      </div>
    </div>
  );
};
