import React, { useRef, useState } from 'react';
import { Download, Search, Upload, X } from 'lucide-react';
import { Facility, HyderabadZone } from '../../../shared/types';
import { downloadCsv, SAMPLE_CLINIC_CSV } from '../../utils/csv';
import { GlassSelect } from '../GlassSelect';
import { RiskFilter } from './filterForecasts';

const HYDERABAD_ZONES: HyderabadZone[] = [
  'Charminar & Old City',
  'Jubilee & Banjara Hills',
  'Secunderabad & Begumpet',
  'Somajiguda & Ameerpet',
  'Gachibowli & HITEC City',
  'Balanagar & Kukatpally',
];

interface LedgerToolbarProps {
  mode: 'inventory' | 'predictions';
  facilities: Facility[];
  selectedZone: HyderabadZone | null;
  onSelectZone?: (zone: HyderabadZone | null) => void;
  search: string;
  onSearchChange: (value: string) => void;
  riskFilter: RiskFilter;
  onRiskFilterChange: (tier: RiskFilter) => void;
  exportDisabled: boolean;
  onExportCsv: () => void;
  onImportCsv?: (csvText: string) => Promise<{ importedCount: number; flaggedCount: number }>;
}

export const LedgerToolbar: React.FC<LedgerToolbarProps> = ({
  mode,
  facilities,
  selectedZone,
  onSelectZone,
  search,
  onSearchChange,
  riskFilter,
  onRiskFilterChange,
  exportDisabled,
  onExportCsv,
  onImportCsv,
}) => {
  const [importingCsv, setImportingCsv] = useState(false);
  const [csvFeedback, setCsvFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const handleCsvFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !onImportCsv) return;

    if (file.size > 65_536) {
      setCsvFeedback({
        kind: 'error',
        message: 'CSV file exceeds the 64 KB limit. Split clinic exports into smaller batches.',
      });
      return;
    }

    setImportingCsv(true);
    setCsvFeedback(null);
    try {
      const text = await file.text();
      const result = await onImportCsv(text);
      const flaggedSuffix =
        result.flaggedCount > 0
          ? ` (${result.flaggedCount} missing batch/expiry fields placed under 18d safety limit)`
          : '';
      setCsvFeedback({
        kind: 'success',
        message: `Imported ${result.importedCount} clinic batch record${result.importedCount === 1 ? '' : 's'}${flaggedSuffix}.`,
      });
    } catch (err) {
      setCsvFeedback({
        kind: 'error',
        message: (err as Error).message || 'Could not import CSV file.',
      });
    } finally {
      setImportingCsv(false);
    }
  };

  return (
    <>
      <div className="relative z-20 p-5 rounded-t-3xl border-b border-teal-950/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-teal-950 dark:text-white">
            {mode === 'predictions'
              ? '14-Day Usage & Stockout Predictions'
              : 'Hospital Medicine Inventory'}
          </h2>
          <p className="text-xs text-teal-900/80 dark:text-slate-400 mt-0.5">
            {mode === 'predictions'
              ? 'Tracks accelerating daily usage and clinical outbreak signals ahead of static averages'
              : 'Current stock counts, days of supply remaining, and expiring batches across Hyderabad'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onSelectZone && (
            <div className="min-w-[185px]">
              <GlassSelect
                ariaLabel="Filter by Hyderabad Zone"
                value={selectedZone ?? ''}
                onChange={(val) =>
                  onSelectZone((val || null) as HyderabadZone | null)
                }
                buttonClassName="py-1.5 text-xs rounded-full"
                options={[
                  {
                    value: '',
                    label: 'All 6 Zones',
                    sublabel: `${facilities.length} Hyderabad facilities`,
                  },
                  ...HYDERABAD_ZONES.map((z) => ({
                    value: z,
                    label: z,
                    sublabel: `${facilities.filter((f) => f.zone === z).length} facilities`,
                  })),
                ]}
              />
            </div>
          )}

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-teal-900/80 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Search medicines, areas, or hospitals"
              placeholder="Search medicine, area, or hospital..."
              className="pl-9 pr-7 py-2 text-xs bg-white/70 dark:bg-black/25 border border-white/80 dark:border-white/15 rounded-full text-teal-950 dark:text-slate-100 placeholder:text-teal-900/80 dark:placeholder:text-slate-400 focus:outline-none focus:border-teal-700 dark:focus:border-teal-400 w-56"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-teal-900/80 hover:text-teal-950 dark:text-slate-400 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-white/60 dark:bg-black/25 border border-white/80 dark:border-white/10 rounded-full">
            {(['all', 'critical', 'warning', 'nominal'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => onRiskFilterChange(tier)}
                className={`px-3 py-1 text-xs font-medium rounded-full capitalize transition-colors whitespace-nowrap shrink-0 ${
                  riskFilter === tier
                    ? 'bg-[#0b2824] dark:bg-teal-700 text-white'
                    : 'text-teal-900/80 dark:text-slate-300 hover:text-teal-950 dark:hover:text-white'
                }`}
              >
                {tier === 'nominal' ? 'Healthy' : tier === 'warning' ? 'Watch' : tier}
              </button>
            ))}
          </div>

          {mode === 'inventory' && onImportCsv && (
            <>
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,text/csv"
                aria-label="Import clinic batch CSV file"
                onChange={handleCsvFileChange}
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => downloadCsv('hyderabad-clinic-sample.csv', SAMPLE_CLINIC_CSV)}
                className="px-3 py-1.5 text-xs font-medium bg-white/70 dark:bg-white/10 text-teal-950 dark:text-slate-100 border border-white/80 dark:border-white/15 rounded-full hover:bg-white dark:hover:bg-white/20 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Sample CSV
              </button>
              <button
                type="button"
                disabled={importingCsv}
                onClick={() => csvInputRef.current?.click()}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#0b2824] dark:bg-teal-700 rounded-full hover:bg-[#123d37] dark:hover:bg-teal-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                {importingCsv ? 'Importing...' : 'Import CSV'}
              </button>
            </>
          )}

          <button
            type="button"
            disabled={exportDisabled}
            onClick={onExportCsv}
            className="px-3 py-1.5 text-xs font-medium bg-white/70 dark:bg-white/10 text-teal-950 dark:text-slate-100 border border-white/80 dark:border-white/15 rounded-full hover:bg-white dark:hover:bg-white/20 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {csvFeedback && (
        <div
          role={csvFeedback.kind === 'error' ? 'alert' : 'status'}
          className={`px-5 py-2.5 text-xs flex items-center justify-between gap-3 border-b ${
            csvFeedback.kind === 'error'
              ? 'bg-rose-500/10 border-rose-500/20 text-rose-900 dark:text-rose-200'
              : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-900 dark:text-emerald-200'
          }`}
        >
          <span>{csvFeedback.message}</span>
          <button
            type="button"
            aria-label="Dismiss CSV message"
            onClick={() => setCsvFeedback(null)}
            className="text-current opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
};
