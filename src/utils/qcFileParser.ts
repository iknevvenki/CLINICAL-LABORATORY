import { evaluateQCStatus, QC_ANALYTE_PRESETS } from '../data/qcSeedData';
import type { QCStatus } from '../types/lab';

export interface ImportedQCRow {
  rowId: string;
  selected: boolean;
  date: string;
  time: string;
  department: string;
  analyzer: string;
  analyte: string;
  unit: string;
  controlLevel: 'L1' | 'L2' | 'L3';
  lotNo: string;
  expectedMean: number;
  sd: number;
  observedValue: number;
  standardMatched: boolean;
  remarks: string;
}

export interface EvaluatedImportRow extends ImportedQCRow {
  variance: number;
  percentDiff: number;
  zScore: number;
  rule: string;
  status: QCStatus;
}

export function evaluateImportRow(row: ImportedQCRow): EvaluatedImportRow {
  const variance = Number((row.observedValue - row.expectedMean).toFixed(3));
  const percentDiff =
    row.expectedMean !== 0
      ? Number((((row.observedValue - row.expectedMean) / row.expectedMean) * 100).toFixed(2))
      : 0;
  const ev = evaluateQCStatus(row.observedValue, row.expectedMean, row.sd);
  return {
    ...row,
    variance,
    percentDiff,
    zScore: ev.zScore,
    rule: ev.rule,
    status: ev.status,
  };
}

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseControlLevel(raw: string | undefined): 'L1' | 'L2' | 'L3' {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === 'l2' || v === '2' || v === 'level2' || v.includes('norm') || v.includes('mid')) return 'L2';
  if (v === 'l3' || v === '3' || v === 'level3' || v.includes('high')) return 'L3';
  return 'L1';
}

function findPreset(analyteName: string) {
  const q = analyteName.trim().toLowerCase();
  if (!q) return undefined;
  return (
    QC_ANALYTE_PRESETS.find((p) => p.analyte.toLowerCase() === q) ??
    QC_ANALYTE_PRESETS.find(
      (p) => p.analyte.toLowerCase().includes(q) || q.includes(p.analyte.toLowerCase().split(' ')[0])
    )
  );
}

function normalizeDate(raw: string | undefined): string {
  const fallback = new Date().toISOString().slice(0, 10);
  if (!raw?.trim()) return fallback;
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmY = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmY) {
    return `${dmY[3]}-${dmY[2].padStart(2, '0')}-${dmY[1].padStart(2, '0')}`;
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return fallback;
}

function detectDelimiter(headerLine: string): string {
  const commas = (headerLine.match(/,/g) ?? []).length;
  const tabs = (headerLine.match(/\t/g) ?? []).length;
  const semis = (headerLine.match(/;/g) ?? []).length;
  if (tabs >= commas && tabs >= semis && tabs > 0) return '\t';
  if (semis > commas && semis > 0) return ';';
  return ',';
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function getField(record: Record<string, string>, aliases: string[]): string | undefined {
  for (const alias of aliases) {
    const val = record[alias];
    if (val !== undefined && val !== '') return val;
  }
  return undefined;
}

function recordToImportRow(record: Record<string, string>, index: number): ImportedQCRow | null {
  const analyte = getField(record, ['analyte', 'test', 'testname', 'parameter', 'param', 'name']) ?? '';
  const rawActual = getField(record, [
    'actual',
    'actualqc',
    'actualvalue',
    'observed',
    'observedvalue',
    'value',
    'result',
    'measured',
    'qcvalue',
    'reading',
  ]);
  if (!analyte || rawActual === undefined) return null;

  const observedValue = Number(rawActual.replace(/[^\d.\-+eE]/g, ''));
  if (!Number.isFinite(observedValue)) return null;

  const level = parseControlLevel(
    getField(record, ['level', 'controllevel', 'ctrllevel', 'qclevel', 'lvl'])
  );
  const preset = findPreset(analyte);
  const presetMean = preset
    ? level === 'L1'
      ? preset.meanL1
      : level === 'L2'
        ? preset.meanL2
        : preset.meanL3
    : undefined;
  const presetSd = preset
    ? level === 'L1'
      ? preset.sdL1
      : level === 'L2'
        ? preset.sdL2
        : preset.sdL3
    : undefined;

  const rawMean = getField(record, [
    'expectedmean',
    'expected',
    'standard',
    'standardqc',
    'standardvalue',
    'stdvalue',
    'target',
    'targetmean',
    'mean',
  ]);
  const rawSd = getField(record, ['sd', 'stddev', 'standarddeviation', 'std']);

  const parsedMean = rawMean !== undefined ? Number(rawMean.replace(/[^\d.\-+eE]/g, '')) : NaN;
  const parsedSd = rawSd !== undefined ? Number(rawSd.replace(/[^\d.\-+eE]/g, '')) : NaN;

  const hasExplicitStd = Number.isFinite(parsedMean) && Number.isFinite(parsedSd) && parsedSd > 0;
  const expectedMean = Number.isFinite(parsedMean) ? parsedMean : (presetMean ?? observedValue);
  const sd = Number.isFinite(parsedSd) && parsedSd > 0 ? parsedSd : (presetSd ?? Math.max(0.1, Number((Math.abs(expectedMean) * 0.03).toFixed(2))));

  const timeFallback = (() => {
    const d = new Date();
    const hh = d.getHours();
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ampm = hh >= 12 ? 'PM' : 'AM';
    const h12 = hh % 12 === 0 ? 12 : hh % 12;
    return `${String(h12).padStart(2, '0')}:${mm} ${ampm}`;
  })();

  return {
    rowId: `imp-${Date.now()}-${index}`,
    selected: true,
    date: normalizeDate(getField(record, ['date', 'rundate', 'qcdate', 'testdate'])),
    time: getField(record, ['time', 'runtime']) ?? timeFallback,
    department: getField(record, ['department', 'dept', 'section']) ?? preset?.department ?? 'Biochemistry',
    analyzer: getField(record, ['analyzer', 'instrument', 'machine']) ?? preset?.analyzer ?? 'Roche Cobas c311',
    analyte: preset?.analyte ?? analyte,
    unit: getField(record, ['unit', 'units']) ?? preset?.unit ?? 'Unit',
    controlLevel: level,
    lotNo: getField(record, ['lotno', 'lot', 'batch', 'controllot']) ?? preset?.lotNo ?? 'QC-IMP',
    expectedMean,
    sd,
    observedValue,
    standardMatched: hasExplicitStd || Boolean(preset),
    remarks: getField(record, ['remarks', 'comment', 'note', 'notes']) ?? 'Imported from analyzer file',
  };
}

export function parseQCFileContent(fileName: string, rawContent: string): ImportedQCRow[] {
  const clean = rawContent.replace(/^\uFEFF/, '').trim();
  if (!clean) {
    throw new Error('The selected file is empty.');
  }

  // JSON format
  if (fileName.toLowerCase().endsWith('.json') || clean.startsWith('[') || clean.startsWith('{')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(clean);
    } catch {
      throw new Error('Could not parse JSON file. Ensure it contains a valid array of QC entries.');
    }
    const items = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { records?: unknown[] }).records)
        ? (parsed as { records: unknown[] }).records
        : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { data?: unknown[] }).data)
          ? (parsed as { data: unknown[] }).data
          : [];
    const rows: ImportedQCRow[] = [];
    items.forEach((item, idx) => {
      if (typeof item !== 'object' || item === null) return;
      const rec: Record<string, string> = {};
      Object.entries(item as Record<string, unknown>).forEach(([k, v]) => {
        rec[normalizeHeader(k)] = String(v ?? '');
      });
      const mapped = recordToImportRow(rec, idx);
      if (mapped) rows.push(mapped);
    });
    if (rows.length === 0) {
      throw new Error('No valid QC rows found. Include at least "analyte" and "actual" / "observed" fields.');
    }
    return rows;
  }

  // CSV / TSV / TXT format
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('File must include a header row and at least one QC data row.');
  }
  const delimiter = detectDelimiter(lines[0]);
  const headers = splitDelimitedLine(lines[0], delimiter).map(normalizeHeader);
  const rows: ImportedQCRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitDelimitedLine(lines[i], delimiter);
    const rec: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rec[h] = cols[idx] ?? '';
    });
    const mapped = recordToImportRow(rec, i);
    if (mapped) rows.push(mapped);
  }
  if (rows.length === 0) {
    throw new Error('No valid QC rows detected. Ensure headers include Analyte and Actual/Observed Value.');
  }
  return rows;
}
