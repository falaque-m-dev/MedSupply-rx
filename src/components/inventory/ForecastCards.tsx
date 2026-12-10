import React from 'react';
import { ForecastResult } from '../../../shared/types';
import { Card } from '../ui/card';
import { RiskBadge } from './RiskBadge';
import { StockAdjustButtons } from './StockAdjustButtons';

interface ForecastCardsProps {
  rows: ForecastResult[];
  mode: 'inventory' | 'predictions';
  onAdjustStock?: React.ComponentProps<typeof StockAdjustButtons>['onAdjustStock'];
}

const Stat: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div>
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="font-mono text-sm font-medium tabular-nums text-foreground">{value}</dd>
  </div>
);

export const ForecastCards: React.FC<ForecastCardsProps> = ({ rows, mode, onAdjustStock }) => (
  <ul className="space-y-3 p-3 md:hidden">
    {rows.map((row) => (
      <li key={`${row.facilityId}-${row.sku}`}>
        <Card className="space-y-3 p-4 shadow-none">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-semibold text-foreground">{row.medicineName}</div>
              <div className="text-xs text-muted-foreground">
                {row.facilityName}
                {row.coldChainRequired ? ' · Refrigerated (2–8°C)' : ''}
              </div>
            </div>
            <RiskBadge level={row.riskLevel} />
          </div>
          <dl className="grid grid-cols-3 gap-3">
            <Stat label="In stock" value={row.currentStock} />
            <Stat label="Days left" value={`${row.daysUntilStockout}d`} />
            <Stat label="Daily use" value={`${row.effectiveDailyDemand.toFixed(1)}/day`} />
            <Stat label="Trend" value={`${row.trendVelocityPct >= 0 ? '+' : ''}${row.trendVelocityPct}%`} />
            {mode === 'predictions' && (
              <Stat label="7-day range" value={`${row.confidenceInterval95[0]}–${row.confidenceInterval95[1]}u`} />
            )}
            <Stat label="Data quality" value={`${(row.confidenceScore * 100).toFixed(0)}%`} />
          </dl>
          {row.imputationNotes.length > 0 && (
            <p className="text-xs text-amber-800 dark:text-amber-300">{row.imputationNotes[0]}</p>
          )}
          {onAdjustStock && (
            <StockAdjustButtons facilityId={row.facilityId} sku={row.sku} onAdjustStock={onAdjustStock} />
          )}
        </Card>
      </li>
    ))}
  </ul>
);
