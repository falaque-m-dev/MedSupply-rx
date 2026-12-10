import type { CityId } from '../../shared/types';
import type { Lang } from './index';

const NAMES: Partial<Record<Lang, Record<CityId, string>>> = {
  hi: { hyderabad: 'हैदराबाद', delhi: 'दिल्ली', mumbai: 'मुंबई', bengaluru: 'बेंगलुरु' },
  te: { hyderabad: 'హైదరాబాద్', delhi: 'ఢిల్లీ', mumbai: 'ముంబై', bengaluru: 'బెంగళూరు' },
  ur: { hyderabad: 'حیدرآباد', delhi: 'دہلی', mumbai: 'ممبئی', bengaluru: 'بنگلورو' },
};

export function localizedCityName(lang: Lang, id: CityId, fallback: string): string {
  return NAMES[lang]?.[id] ?? fallback;
}
