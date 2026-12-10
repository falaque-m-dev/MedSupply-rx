import { AuditEvent, ExecutionPacket, ForecastResult } from '../../shared/types';

export function buildSampleClinicCsv(facilityCodes: string[]): string {
  const [a, b = a, c = a] = facilityCodes;
  const tag = (code: string) => code.split('-')[0];
  return [
    'facility,sku,quantity,batchNumber,expiryDate,coldChainVerified',
    `${a},MED-ORS,120,,,true`,
    `${b},MED-DOLO650,240,DOL-${tag(b)}-991,2027-06-15,true`,
    `${c},MED-INS,45,INS-${tag(c)}-402,2027-04-20,true`,
  ].join('\n');
}

const FORMULA_TRIGGER_RE = /^[\s\u0000-\u001F]*[=+\-@\t\r]/;

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  let normalized = String(value).replace(/\r\n|\r|\n/g, ' ');
  if (FORMULA_TRIGGER_RE.test(normalized)) {
    normalized = `'${normalized}`;
  }

  if (/[",\r\n]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

export function buildCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(',');
  const dataLines = rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

export function downloadCsv(filename: string, csvContent: string): void {
  if (typeof window === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return;
  }

  const blob = new Blob(['\uFEFF', csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportInventoryForecastsCsv(forecasts: ForecastResult[]): string {
  const headers = [
    'Facility ID',
    'Hospital / Clinic',
    'SKU',
    'Medicine Name',
    'Category',
    'Cold Chain Required',
    'In Stock (Units)',
    'Effective Daily Usage',
    'Usage Trend (%)',
    '7-Day Demand Horizon',
    '95% CI Low',
    '95% CI High',
    'Days Left',
    'Expiring Value (INR)',
    'Record Quality (%)',
    'Risk Status',
  ];

  const rows = forecasts.map((row) => [
    row.facilityId,
    row.facilityName,
    row.sku,
    row.medicineName,
    row.category,
    row.coldChainRequired ? 'Yes' : 'No',
    row.currentStock,
    row.effectiveDailyDemand.toFixed(1),
    row.trendVelocityPct,
    row.forecastHorizon7d,
    row.confidenceInterval95[0],
    row.confidenceInterval95[1],
    row.daysUntilStockout,
    row.expiryRiskValue.toFixed(2),
    Math.round(row.confidenceScore * 100),
    row.riskLevel === 'critical' ? 'At Risk' : row.riskLevel === 'warning' ? 'Watch' : 'Healthy',
  ]);

  return buildCsv(headers, rows);
}

export function exportDispatchPacketsCsv(packets: ExecutionPacket[]): string {
  const headers = [
    'Packet ID',
    'Order Type',
    'SKU',
    'Medicine Name',
    'Destination Facility',
    'Primary Units',
    'Estimated Cost (INR)',
    'Waste Saved (INR)',
    'Approved By',
    'Approved At',
    'Cold Chain Instructions',
  ];

  const rows = packets.map((pkt) => [
    pkt.packetId,
    pkt.type,
    pkt.sku,
    pkt.medicineName,
    pkt.targetFacilityName,
    pkt.totalPrimaryUnits,
    pkt.estimatedCost.toFixed(2),
    pkt.wasteSavedValue.toFixed(2),
    pkt.approvedBy,
    pkt.approvedAt,
    pkt.coldChainInstructions,
  ]);

  return buildCsv(headers, rows);
}

export function exportAuditLogCsv(auditLog: AuditEvent[]): string {
  const headers = ['Event ID', 'Timestamp', 'Action', 'Actor', 'Detail'];
  const rows = auditLog.map((evt) => [
    evt.id,
    evt.timestamp,
    evt.action,
    evt.actor,
    evt.detail,
  ]);
  return buildCsv(headers, rows);
}
