import React from 'react';
import { localityOf } from '../../context/CityContext';
import { Facility, ForecastResult, Zone } from '../../../shared/types';
import { FacilityPinStatus } from './mapConfig';

export interface DirectoryFacilityItem {
  facility: Facility;
  totalUnits: number;
  pinStatus: FacilityPinStatus;
  distanceKm: number;
  driveMinutes: number;
  matchedMeds: ForecastResult[];
}

interface FacilityDirectoryListProps {
  matchingList: DirectoryFacilityItem[];
  totalFacilities: number;
  selectedFacilityId: string | null;
  selectedZone: Zone | null;
  searchQuery: string;
  onToggleFacilityZoom: (facility: Facility, currentlySelected: boolean) => void;
  onGetDirections: (facility: Facility) => void;
  onSelectZone: (zone: Zone | null) => void;
}

export const FacilityDirectoryList: React.FC<FacilityDirectoryListProps> = ({
  matchingList,
  totalFacilities,
  selectedFacilityId,
  selectedZone,
  searchQuery,
  onToggleFacilityZoom,
  onGetDirections,
  onSelectZone,
}) => {
  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex items-center justify-between px-0.5 text-[10.5px] font-medium text-teal-900/80 dark:text-slate-400">
        <span>
          Showing {matchingList.length}{' '}
          {matchingList.length === 1 ? 'facility' : 'facilities'} in{' '}
          {selectedZone ?? 'All Zones'}
        </span>
      </div>

      <div className="space-y-1 max-h-24 overflow-y-auto pe-1.5">
        {matchingList.map((item) => {
          const selected = selectedFacilityId === item.facility.id;
          const statusDot =
            item.pinStatus === 'critical'
              ? 'bg-rose-500'
              : item.pinStatus === 'warning'
                ? 'bg-amber-500'
                : 'bg-emerald-500';
          return (
            <div
              key={item.facility.id}
              className={`w-full px-2.5 py-1.5 rounded-xl text-[11px] flex items-center justify-between gap-2 transition-colors ${
                selected
                  ? 'bg-teal-700 dark:bg-teal-700 text-white'
                  : 'bg-white dark:bg-black/25 hover:bg-white dark:hover:bg-white/10 text-teal-950 dark:text-slate-200'
              }`}
            >
              <button
                type="button"
                onClick={() => onToggleFacilityZoom(item.facility, selected)}
                className="min-w-0 flex-1 text-start flex items-center gap-2 cursor-pointer"
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${statusDot}`} />
                <div className="min-w-0 truncate">
                  <span className="font-medium">{item.facility.name}</span>
                  <span
                    className={`text-[10px] ms-1.5 ${
                      selected ? 'text-teal-200' : 'text-teal-900/80 dark:text-slate-400'
                    }`}
                  >
                    {localityOf(item.facility.city)}
                    {item.matchedMeds.length > 0
                      ? ` · ${item.matchedMeds[0].medicineName.split(' (')[0]} (${item.matchedMeds[0].currentStock}u)`
                      : ''}
                  </span>
                </div>
              </button>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    selected ? 'text-emerald-200' : 'text-teal-800 dark:text-teal-300'
                  }`}
                >
                  {item.distanceKm} km · {item.driveMinutes}m
                </span>
                <button
                  type="button"
                  onClick={() => onGetDirections(item.facility)}
                  title={`Directions to ${item.facility.name}`}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-medium whitespace-nowrap transition-colors ${
                    selected
                      ? 'bg-white/20 hover:bg-white/30 text-white'
                      : 'bg-teal-900/10 hover:bg-teal-700 text-teal-950 hover:text-white dark:bg-white/10 dark:text-teal-200 dark:hover:bg-teal-700 dark:hover:text-white'
                  }`}
                >
                  Directions
                </button>
              </div>
            </div>
          );
        })}
        {matchingList.length === 0 && (
          <div className="text-[11px] text-center py-2.5 text-teal-900/80 dark:text-slate-400 space-y-1">
            <div>
              No hospitals match "{searchQuery}" in {selectedZone ?? 'All Zones'}.
            </div>
            {selectedZone && searchQuery.trim() && (
              <button
                type="button"
                onClick={() => onSelectZone(null)}
                className="font-medium text-teal-800 dark:text-teal-300 hover:underline"
              >
                Search across all {totalFacilities} hospitals
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
