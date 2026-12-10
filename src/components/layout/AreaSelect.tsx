import React from 'react';
import { Navigation } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { SIMULATED_AREAS } from '../../utils/geo';
import { GlassSelect } from '../GlassSelect';

interface AreaSelectProps {
  areaId: string;
  onChangeArea: (areaId: string) => void;
  className?: string;
}

export const AreaSelect: React.FC<AreaSelectProps> = ({ areaId, onChangeArea, className }) => {
  const { t } = useLanguage();
  return (
    <div className={className}>
      <GlassSelect
        ariaLabel={t('simulateArea')}
        value={areaId}
        onChange={onChangeArea}
        icon={<Navigation className="size-4 text-primary" aria-hidden="true" />}
        buttonClassName="min-h-10 py-2 text-sm rounded-lg"
        options={SIMULATED_AREAS.map((area) => ({
          value: area.id,
          label: area.label,
          buttonLabel: t('myArea', { area: area.label }),
          sublabel: area.zone,
        }))}
      />
    </div>
  );
};
