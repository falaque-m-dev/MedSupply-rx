import React from 'react';
import { useCityName } from '../../context/CityContext';
import { Zone } from '../../../shared/types';
import { useLanguage } from '../../hooks/useLanguage';
import { CrisisSimulatorBar } from '../CrisisSimulatorBar';
import { Card } from '../ui/card';
import { FacilitySearchPanel, SidebarFacilityItem } from '../network/FacilitySearchPanel';

type CrisisProps = React.ComponentProps<typeof CrisisSimulatorBar>;

interface NetworkViewProps {
  totalFacilities: number;
  sidebarFacilities: SidebarFacilityItem[];
  facilitySearch: string;
  onChangeSearch: (q: string) => void;
  selectedFacilityId: string | null;
  onSelectFacility: (id: string | null) => void;
  selectedZone: Zone | null;
  onSelectZone: (zone: Zone | null) => void;
  crisis: CrisisProps;
}

export const NetworkView: React.FC<NetworkViewProps> = ({
  totalFacilities,
  sidebarFacilities,
  facilitySearch,
  onChangeSearch,
  selectedFacilityId,
  onSelectFacility,
  selectedZone,
  onSelectZone,
  crisis,
}) => {
  const { t } = useLanguage();
  const cityName = useCityName();
  return (
    <div className="space-y-6">
      <Card className="space-y-3 p-4 sm:p-5">
        <div className="flex items-center justify-between text-sm font-semibold text-foreground">
          <h2>{t('network', { city: cityName })}</h2>
          <span className="font-mono text-xs text-muted-foreground">
            {sidebarFacilities.length}/{totalFacilities}
          </span>
        </div>

        <FacilitySearchPanel
          totalFacilities={totalFacilities}
          sidebarFacilities={sidebarFacilities}
          facilitySearch={facilitySearch}
          onChangeSearch={onChangeSearch}
          selectedFacilityId={selectedFacilityId}
          onSelectFacility={onSelectFacility}
          selectedZone={selectedZone}
          onSelectZone={onSelectZone}
        />
      </Card>

      <CrisisSimulatorBar {...crisis} />
    </div>
  );
};
