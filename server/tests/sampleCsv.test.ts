import { describe, expect, it } from 'vitest';
import { SupplyStateStore } from '../../server/engine/stateStore';
import { parseClinicBatchCsv } from '../../server/engine/csv';
import { buildSampleClinicCsv } from '../../src/utils/csv';

describe('buildSampleClinicCsv', () => {
  for (const id of ['hyderabad', 'delhi', 'mumbai', 'bengaluru'] as const) {
    it(`uses ${id} facility codes that the importer accepts`, () => {
      const { facilities, catalog } = new SupplyStateStore(id).getSnapshot();
      const csv = buildSampleClinicCsv(facilities.map((f) => f.code));
      expect(() => parseClinicBatchCsv(csv, facilities, catalog, '2026-12-07')).not.toThrow();
    });
  }
});
