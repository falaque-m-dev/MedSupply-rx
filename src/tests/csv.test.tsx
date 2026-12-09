import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AuditEvent, ExecutionPacket, NetworkKPIs } from '../../shared/types';
import { ExecutionPacketsView } from '../components/ExecutionPacketsView';
import {
  buildCsv,
  exportAuditLogCsv,
  exportDispatchPacketsCsv,
  sanitizeCsvCell,
} from '../utils/csv';

describe('CSV export security and Reports view', () => {
  it('neutralizes formula injection characters and escapes quotes properly', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(sanitizeCsvCell('+1+2')).toBe("'+1+2");
    expect(sanitizeCsvCell('-2+3')).toBe("'-2+3");
    expect(sanitizeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(sanitizeCsvCell('\t=IMPORTXML()')).toBe("'\t=IMPORTXML()");
    expect(sanitizeCsvCell('Osmania, "Main" Wing')).toBe('"Osmania, ""Main"" Wing"');

    const csv = buildCsv(['Hospital', 'Note'], [['HYD-F', '=HYPERLINK("http://evil")']]);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
  });

  it('formats dispatch manifests and audit logs safely and renders export actions in Reports', async () => {
    const user = userEvent.setup();
    const createObjectUrlSpy = vi.fn().mockReturnValue('blob:mock-csv');
    const revokeObjectUrlSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      writable: true,
      value: createObjectUrlSpy,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      writable: true,
      value: revokeObjectUrlSpy,
    });

    const packets: ExecutionPacket[] = [
      {
        packetId: 'PKT-901',
        type: 'TRANSFER_MANIFEST',
        approvedBy: 'Dr. Elena Vance, PharmD',
        approvedAt: '2026-12-07T08:00:00Z',
        targetFacilityId: 'fac-f',
        targetFacilityName: 'Osmania General Hospital',
        sku: 'MED-ORS',
        medicineName: 'Electral ORS',
        totalPrimaryUnits: 120,
        estimatedCost: 480,
        wasteSavedValue: 1250,
        coldChainInstructions: 'Ambient validated transport',
        receivingChecklist: ['Inspect tamper seal'],
      },
    ];

    const auditLog: AuditEvent[] = [
      {
        id: 'evt-1',
        timestamp: '2026-12-07T08:05:00Z',
        actor: 'Clinic CSV Import',
        action: 'CSV_BATCH_IMPORTED',
        detail: 'Imported 2 records safely',
      },
    ];

    const kpis: NetworkKPIs = {
      stockoutsPrevented: 1,
      expiryWastageSaved: 1250,
      avgFulfillmentHours: 2.5,
      networkResilienceScore: 92,
      activeCriticalAlerts: 2,
      incompleteRecordsGuarded: 4,
      approvedActionsCount: 1,
    };

    expect(exportDispatchPacketsCsv(packets)).toContain('PKT-901');
    expect(exportAuditLogCsv(auditLog)).toContain('CSV_BATCH_IMPORTED');

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    try {
      render(
        <ExecutionPacketsView
          packets={packets}
          auditLog={auditLog}
          kpis={kpis}
          onInspectPacket={vi.fn()}
        />
      );

      await user.click(screen.getByRole('button', { name: /Export Manifests CSV/i }));
      await user.click(screen.getByRole('button', { name: /Export Activity CSV/i }));
      expect(createObjectUrlSpy).toHaveBeenCalledTimes(2);
      expect(clickSpy).toHaveBeenCalledTimes(2);
    } finally {
      clickSpy.mockRestore();
    }
  });
});
