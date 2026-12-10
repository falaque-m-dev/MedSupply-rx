import React from 'react';
import { Navigation } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { useCity } from '../../context/CityContext';
import { GlassSelect } from '../GlassSelect';

interface AreaSelectProps {
  areaId: string;
  onChangeArea: (areaId: string) => void;
  className?: string;
}

export const AreaSelect: React.FC<AreaSelectProps> = ({ areaId, onChangeArea, className }) => {
  const { t } = useLanguage();
  const city = useCity();
  return (
    <div className={className}>
      <GlassSelect
        ariaLabel={t('simulateArea')}
        value={areaId}
        onChange={onChangeArea}
        icon={<Navigation className="size-4 text-primary" aria-hidden="true" />}
        buttonClassName="min-h-10 py-2 text-sm rounded-lg"
        options={city.areas.map((area) => ({
          value: area.id,
          label: area.label,
          buttonLabel: t('myArea', { area: area.label }),
          sublabel: area.zone,
        }))}
      />
    </div>
  );
};
