import React from 'react';
import { Building2 } from 'lucide-react';
import type { CityId } from '../../../shared/types';
import { useCityControls } from '../../context/CityContext';
import { GlassSelect } from '../GlassSelect';

export const CitySelect: React.FC<{ className?: string }> = ({ className }) => {
  const { city, cities, changeCity } = useCityControls();
  return (
    <div className={className}>
      <GlassSelect
        ariaLabel="Choose city"
        value={city.id}
        onChange={(id) => changeCity(id as CityId)}
        icon={<Building2 className="size-4 text-primary" aria-hidden="true" />}
        buttonClassName="min-h-10 py-2 text-sm rounded-lg"
        options={cities.map((c) => ({
          value: c.id,
          label: c.name,
          buttonLabel: c.name,
          sublabel: c.state,
        }))}
      />
    </div>
  );
};
