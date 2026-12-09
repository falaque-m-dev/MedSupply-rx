import { Facility, InventoryBatch, MedicineCatalogItem } from '../../shared/types.ts';
import { sanitizeBatch } from './forecaster.ts';

export const MAX_CSV_BYTES = 65_536;
export const MAX_CSV_ROWS = 200;
export const MAX_CSV_BATCH_QUANTITY = 10_000;

export interface ParsedClinicCsvResult {
  batches: InventoryBatch[];
  flaggedCount: number;
}

function isCalendarIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function stripControlChars(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      out += value[i];
    }
  }
  return out;
}

export function parseCsvMatrix(rawCsv: string): string[][] {
  const text = rawCsv.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (field.length > 0) {
        throw new Error('Malformed CSV: unexpected quote character inside unquoted field.');
      }
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i += 1;
      }
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    throw new Error('Malformed CSV: unclosed quoted field.');
  }

  row.push(field.trim());
  if (row.some((cell) => cell !== '')) {
    rows.push(row);
  }

  return rows;
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  for (const candidate of candidates) {
    const idx = headers.indexOf(candidate);
    if (idx !== -1) return idx;
  }
  return -1;
}

function parseBooleanCell(rawValue: string, defaultValue: boolean, rowNumber: number): boolean {
  if (!rawValue) return defaultValue;
  const normalized = rawValue.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
  if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
  throw new Error(
    `Row ${rowNumber}: coldChainVerified must be true/false, yes/no, or 1/0 (received "${rawValue}").`
  );
}

export function parseClinicBatchCsv(
  csvText: string,
  facilities: Facility[],
  catalog: MedicineCatalogItem[],
  simDate: string
): ParsedClinicCsvResult {
  if (typeof csvText !== 'string' || !csvText.trim()) {
    throw new Error('CSV payload cannot be empty.');
  }
  if (Buffer.byteLength(csvText, 'utf8') > MAX_CSV_BYTES) {
    throw new Error(`CSV payload exceeds the ${MAX_CSV_BYTES / 1024} KB upload limit.`);
  }

  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    throw new Error('CSV must include a header row and at least one clinic batch row.');
  }

  const dataRowCount = matrix.length - 1;
  if (dataRowCount > MAX_CSV_ROWS) {
    throw new Error(`CSV cannot exceed ${MAX_CSV_ROWS} batch rows per upload.`);
  }

  const headers = matrix[0].map((h) => h.trim().toLowerCase());
  const facilityIdx = findColumnIndex(headers, ['facility', 'facilityid', 'facilitycode', 'facility_id', 'facility_code']);
  const skuIdx = findColumnIndex(headers, ['sku', 'medicinesku', 'medicine_sku']);
  const qtyIdx = findColumnIndex(headers, ['quantity', 'qty', 'units']);
  const batchIdx = findColumnIndex(headers, ['batchnumber', 'batch_number', 'batch']);
  const expiryIdx = findColumnIndex(headers, ['expirydate', 'expiry_date', 'expiry']);
  const coldIdx = findColumnIndex(headers, ['coldchainverified', 'cold_chain_verified', 'coldchain']);

  if (facilityIdx === -1 || skuIdx === -1 || qtyIdx === -1) {
    throw new Error(
      'CSV header must include facility (or facilityCode/facilityId), sku, and quantity columns.'
    );
  }

  const facilityByIdOrCode = new Map<string, Facility>();
  for (const fac of facilities) {
    facilityByIdOrCode.set(fac.id.toLowerCase(), fac);
    facilityByIdOrCode.set(fac.code.toLowerCase(), fac);
  }
  const catalogBySku = new Map<string, MedicineCatalogItem>(
    catalog.map((item) => [item.sku.toLowerCase(), item])
  );

  const batches: InventoryBatch[] = [];
  let flaggedCount = 0;

  for (let i = 1; i < matrix.length; i++) {
    const rowNumber = i + 1;
    const cells = matrix[i];

    const rawFacility = stripControlChars(cells[facilityIdx] ?? '').trim();
    const rawSku = stripControlChars(cells[skuIdx] ?? '').trim();
    const rawQty = (cells[qtyIdx] ?? '').trim();
    const rawBatchNo = batchIdx !== -1 ? stripControlChars(cells[batchIdx] ?? '').trim().slice(0, 40) : '';
    const rawExpiry = expiryIdx !== -1 ? stripControlChars(cells[expiryIdx] ?? '').trim() : '';
    const rawCold = coldIdx !== -1 ? stripControlChars(cells[coldIdx] ?? '').trim() : '';

    const facility = facilityByIdOrCode.get(rawFacility.toLowerCase());
    if (!facility) {
      throw new Error(`Row ${rowNumber}: unknown facility "${rawFacility}". Use facility ID or code (e.g. HYD-D).`);
    }

    const med = catalogBySku.get(rawSku.toLowerCase());
    if (!med) {
      throw new Error(`Row ${rowNumber}: unknown medicine SKU "${rawSku}".`);
    }

    if (!/^\d+$/.test(rawQty)) {
      throw new Error(`Row ${rowNumber}: quantity must be a positive whole number.`);
    }
    const quantity = Number.parseInt(rawQty, 10);
    if (quantity < 1 || quantity > MAX_CSV_BATCH_QUANTITY) {
      throw new Error(
        `Row ${rowNumber}: quantity must be between 1 and ${MAX_CSV_BATCH_QUANTITY}.`
      );
    }

    if (rawExpiry && !isCalendarIsoDate(rawExpiry)) {
      throw new Error(
        `Row ${rowNumber}: expiryDate "${rawExpiry}" must be a valid YYYY-MM-DD calendar date.`
      );
    }

    const coldChainVerified = parseBooleanCell(rawCold, !med.coldChainRequired, rowNumber);

    const sanitized = sanitizeBatch(
      {
        id: `bat-csv-${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 5)}`,
        facilityId: facility.id,
        sku: med.sku,
        batchNumber: rawBatchNo || null,
        quantity,
        expiryDate: rawExpiry || null,
        daysToExpiry: 0,
        imputedExpiry: false,
        missingFields: [],
        confidenceScore: 1,
        coldChainVerified,
        receivedDate: simDate,
      },
      simDate
    );

    if (sanitized.missingFields.length > 0) {
      flaggedCount += 1;
    }
    batches.push(sanitized);
  }

  return { batches, flaggedCount };
}
