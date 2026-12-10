import type { CityId, CityInfo } from '../../../shared/types.ts';
import type { CityPack } from './cityPack.ts';
import { BENGALURU_SPEC } from './bengaluru.ts';
import { DELHI_SPEC } from './delhi.ts';
import { buildCityPack } from './generate.ts';
import { HYDERABAD_PACK } from './hyderabad.ts';
import { MUMBAI_SPEC } from './mumbai.ts';

export const CITY_PACKS: Record<CityId, CityPack> = {
  hyderabad: HYDERABAD_PACK,
  delhi: buildCityPack(DELHI_SPEC),
  mumbai: buildCityPack(MUMBAI_SPEC),
  bengaluru: buildCityPack(BENGALURU_SPEC),
};

export const CITY_IDS = Object.keys(CITY_PACKS) as CityId[];

export function getCityPack(id: string): CityPack {
  const pack = (CITY_PACKS as Record<string, CityPack | undefined>)[id];
  if (!pack) throw new Error(`Unknown city: ${id}`);
  return pack;
}

export function listCities(): CityInfo[] {
  return CITY_IDS.map((id) => CITY_PACKS[id].info);
}
