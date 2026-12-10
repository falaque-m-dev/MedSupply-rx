import type { ClinicalContextSignal } from '../../../shared/types.ts';

export const SEED_SIGNALS: ClinicalContextSignal[] = [
  {
    id: 'sig-icu-occupancy',
    title: 'Apollo Jubilee Hills ICU 88%',
    rawText: 'Apollo Hospitals Jubilee Hills ICU bed occupancy climbed to 88% over the last 72h.',
    category: 'critical_care',
    facilityId: 'fac-a',
    demandMultiplier: 1.15,
    leadTimeBufferDays: 0,
    active: true,
    source: 'system',
    rationale: 'High ICU occupancy elevates vasopressor & parenteral therapy velocity by +15%.',
  },
];
