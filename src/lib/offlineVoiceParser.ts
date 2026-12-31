import { autocorrectText } from './offlineAutocorrect';

export type OfflineVoiceMode = 'purchase' | 'lab-report' | 'billing';

interface InventoryContextItem {
  code: string;
  name: string;
  unit?: string;
  unitValue?: number;
  gstPercent?: number;
}

interface ReportParamContextItem {
  testCode?: string;
  paramName: string;
  unit?: string;
  refRange?: string;
}

interface BillingTestContextItem {
  code: string;
  name: string;
  opRate?: number;
  ipRate?: number;
}

interface BillingDoctorContextItem {
  id?: string;
  name: string;
  department?: string;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'from', 'with', 'into', 'kit', 'kits', 'pack', 'packs',
  'box', 'boxes', 'bottle', 'bottles', 'vial', 'vials', 'test', 'tests',
  'profile', 'panel', 'paid', 'rate', 'gst', 'qty', 'quantity', 'batch', 'lot',
  'invoice', 'inv', 'add', 'order', 'purchase', 'change', 'male', 'female',
  'other', 'urgent', 'routine', 'stat', 'cash', 'upi', 'card', 'credit',
  'discount', 'remarks', 'remark', 'patient', 'age', 'years', 'year', 'yrs',
]);

function normalizeText(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s/-]/g, ' ').replace(/\s+/g, ' ').trim();
}

function tokenizeSignificant(s: string): string[] {
  return normalizeText(s)
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function scoreOverlap(haystackLower: string, haystackTokens: Set<string>, candidateName: string): number {
  const candNorm = normalizeText(candidateName);
  if (!candNorm) return 0;
  if (haystackLower.includes(candNorm)) return 100 + candNorm.length;

  const candTokens = tokenizeSignificant(candidateName);
  if (candTokens.length === 0) return 0;

  let hits = 0;
  let score = 0;
  for (const tok of candTokens) {
    if (haystackTokens.has(tok)) {
      hits += 1;
      score += tok.length >= 4 ? 12 : 8;
    } else if (tok.length >= 4 && haystackLower.includes(tok)) {
      hits += 1;
      score += 10;
    } else if (tok.length >= 5) {
      // Prefix fuzzy match for spoken variants (e.g., "triglycerid" vs "triglycerides")
      const stem = tok.slice(0, Math.min(tok.length - 1, 5));
      if (Array.from(haystackTokens).some((h) => h.startsWith(stem))) {
        hits += 0.6;
        score += 5;
      }
    }
  }
  if (hits === 0) return 0;
  const coverage = hits / candTokens.length;
  return score + coverage * 20;
}

function extractAgeAndSex(text: string): { age?: number; sex?: 'Male' | 'Female' | 'Other' } {
  let age: number | undefined;
  let sex: 'Male' | 'Female' | 'Other' | undefined;

  const agePatterns = [
    /\bage\s*[:=-]?\s*(\d{1,3})\b/i,
    /\b(\d{1,3})\s*(?:years?|yrs?|y\/o|yo)\b/i,
    /\b(\d{1,3})\s*(?:year\s*old)\b/i,
    /\b(\d{1,3})\s*(?:male|female|m|f)\b/i,
  ];
  for (const re of agePatterns) {
    const m = text.match(re);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n >= 0 && n <= 120) {
        age = Math.round(n);
        break;
      }
    }
  }

  if (/\bfemale\b|\bwoman\b|\bgirl\b|\bmrs\.?\b|\bms\.?\b/i.test(text)) {
    sex = 'Female';
  } else if (/\bmale\b|\bman\b|\bboy\b|\bmr\.?\b/i.test(text)) {
    sex = 'Male';
  } else if (/\bother\b/i.test(text)) {
    sex = 'Other';
  }

  return { age, sex };
}

function extractPatientName(text: string, knownWords: string[] = []): string | undefined {
  // Explicit pattern: "patient Rahul Sharma" / "name: Priya Devi"
  const explicit = text.match(/(?:patient(?:\s+name)?|name)\s*[:=-]?\s+([A-Za-z][A-Za-z.]*(?:\s+[A-Za-z][A-Za-z.]*){0,2})/i);
  if (explicit) {
    const raw = explicit[1]
      .replace(/\b(age|male|female|other|op|ip|lab|urgent|stat|routine|for|cbc|paid|cash|upi|card|phone|mobile)\b.*$/i, '')
      .trim();
    if (raw.length >= 2) {
      return toTitleCase(raw);
    }
  }

  // Leading name pattern (common in billing dictation): "Ramesh Kumar 42 male OP ..."
  const leading = text.match(/^\s*([A-Za-z][A-Za-z.]*(?:\s+[A-Za-z][A-Za-z.]*){0,2})\s+(?=\d{1,3}\b|age\b|male\b|female\b|op\b|ip\b|urgent\b|stat\b|routine\b)/i);
  if (leading) {
    const candidate = leading[1].trim();
    const lower = candidate.toLowerCase();
    const candidateTokens = lower.split(/\s+/);
    const knownTokenSet = new Set(
      knownWords
        .flatMap((w) => w.toLowerCase().split(/[^a-z0-9]+/))
        .filter((t) => t.length >= 2)
    );
    const forbidden = new Set([
      'add', 'bill', 'new', 'create', 'order', 'purchase', 'patient', 'test', 'for',
      'remarks', 'remark', 'result', 'results', 'fasting', 'random', 'serum', 'urine',
      'blood', 'total', 'platelets', 'platelet', 'hemoglobin', 'hb', 'wbc', 'rbc',
      'hba1c', 'tsh', 'glucose', 'sugar', 'creatinine', 'cholesterol', 'triglycerides',
    ]);
    if (
      candidate.length >= 2 &&
      !forbidden.has(candidateTokens[0]) &&
      !candidateTokens.every((t) => knownTokenSet.has(t) || forbidden.has(t)) &&
      !knownWords.some((w) => w.toLowerCase() === lower || w.toLowerCase().includes(lower))
    ) {
      return toTitleCase(candidate);
    }
  }

  return undefined;
}

function toTitleCase(s: string): string {
  return s
    .trim()
    .split(/\s+/)
    .map((w) => (w.length <= 2 && w.endsWith('.') ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()))
    .join(' ');
}

function parsePurchaseOffline(text: string, context: Record<string, unknown>): Record<string, unknown> {
  const inventoryItems = Array.isArray(context.inventoryItems)
    ? (context.inventoryItems as InventoryContextItem[])
    : [];
  const suppliers = Array.isArray(context.suppliers) ? (context.suppliers as string[]) : [];
  const departments = Array.isArray(context.departments) ? (context.departments as string[]) : [];

  const norm = normalizeText(text);
  const tokens = new Set(tokenizeSignificant(text));

  // Extract quantity
  let qty: number | undefined;
  const qtyMatch =
    text.match(/(?:qty|quantity(?:\s+to)?|order|purchase|add|receive|received|issue|issued|return|returned)\s*[:=-]?\s*(\d+(?:\.\d+)?)\b/i) ||
    text.match(/\b(\d+(?:\.\d+)?)\s*(?:kits?|packs?|boxes?|box|bottles?|vials?|units?|pcs?|pieces?|nos?|tubes?|strips?|cartridges?|reagents?)\b/i);
  if (qtyMatch) {
    const n = Number(qtyMatch[1]);
    if (Number.isFinite(n) && n > 0) qty = Math.round(n);
  }

  // Extract unit rate
  let unitRate: number | undefined;
  const rateMatch =
    text.match(/(?:rate|price|cost|at|@)\s*(?:is|of|:|=|-)?\s*(?:rs\.?|inr|₹)?\s*(\d+(?:,\d{3})*(?:\.\d+)?)/i) ||
    text.match(/(?:rs\.?|inr|₹)\s*(\d+(?:,\d{3})*(?:\.\d+)?)/i);
  if (rateMatch) {
    const n = Number(rateMatch[1].replace(/,/g, ''));
    if (Number.isFinite(n) && n >= 0) unitRate = n;
  }

  // Extract GST percent
  let gstPercent: number | undefined;
  const gstMatch = text.match(/(?:gst|tax)\s*[:=-]?\s*(\d{1,2})\s*%?/i);
  if (gstMatch) {
    const n = Number(gstMatch[1]);
    if ([0, 5, 12, 18, 28].includes(n)) gstPercent = n;
  }

  // Extract batch/lot number
  let batchNo: string | undefined;
  const batchMatch = text.match(/(?:batch(?:\s*no\.?|\s*number)?|lot(?:\s*no\.?|\s*number)?)\s*[:=-]?\s*([A-Za-z0-9][A-Za-z0-9-_/]*)/i);
  if (batchMatch) {
    batchNo = batchMatch[1].toUpperCase();
  }

  // Match inventory item by code or name overlap
  let bestItem: InventoryContextItem | undefined;
  let bestScore = 0;
  for (const item of inventoryItems) {
    let score = 0;
    if (item.code && new RegExp(`\\b${escapeRegex(item.code)}\\b`, 'i').test(text)) {
      score += 200;
    }
    score += scoreOverlap(norm, tokens, item.name);
    if (score > bestScore && score >= 14) {
      bestScore = score;
      bestItem = item;
    }
  }

  // Match supplier or department
  let partyOrSection: string | undefined;
  let bestPartyScore = 0;
  for (const party of [...suppliers, ...departments]) {
    if (!party) continue;
    const score = scoreOverlap(norm, tokens, party);
    if (score > bestPartyScore && score >= 14) {
      bestPartyScore = score;
      partyOrSection = party;
    }
  }

  // Explicit "from <Supplier>" fallback if no catalog match
  if (!partyOrSection) {
    const fromMatch = text.match(/\bfrom\s+([A-Za-z][A-Za-z0-9&\s.-]{2,40}?)(?=\s+(?:batch|lot|rate|gst|invoice|inv|qty|$)|,|$)/i);
    if (fromMatch) {
      partyOrSection = fromMatch[1].trim();
    }
  }

  // Remarks: capture invoice ref or full corrected note
  const invMatch = text.match(/\b(?:invoice|inv)\s*(?:no\.?|number|#)?\s*[:=-]?\s*([A-Za-z0-9][A-Za-z0-9-_/]*)/i);
  const remarksParts: string[] = [];
  if (invMatch) remarksParts.push(`Invoice ${invMatch[1].toUpperCase()}`);
  remarksParts.push(text.trim());
  const remarks = remarksParts.length > 1 ? `${remarksParts[0]} — ${remarksParts[1]}` : text.trim();

  const summaryBits: string[] = [];
  if (qty) summaryBits.push(`Qty ${qty}`);
  if (bestItem) summaryBits.push(bestItem.name);
  if (partyOrSection) summaryBits.push(`from ${partyOrSection}`);
  if (unitRate !== undefined) summaryBits.push(`rate ₹${unitRate}`);
  if (gstPercent !== undefined) summaryBits.push(`GST ${gstPercent}%`);
  if (batchNo) summaryBits.push(`batch ${batchNo}`);

  return {
    summary:
      summaryBits.length > 0
        ? `Offline parser filled: ${summaryBits.join(', ')}.`
        : 'Offline parser updated remarks from transcript.',
    ...(bestItem ? { itemCode: bestItem.code, itemName: bestItem.name } : {}),
    ...(qty !== undefined ? { qty } : {}),
    ...(unitRate !== undefined ? { unitRate } : {}),
    ...(gstPercent !== undefined ? { gstPercent } : {}),
    ...(partyOrSection ? { partyOrSection } : {}),
    ...(batchNo ? { batchNo } : {}),
    remarks,
  };
}

function normalizeSpokenNumericValue(rawVal: string, unitHint = ''): string {
  const cleaned = rawVal.trim().replace(/,/g, '');
  const lakhMatch = cleaned.match(/^(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs)$/i);
  if (lakhMatch) {
    const n = Number(lakhMatch[1]);
    // If unit says lakh(s) or /cumm, preserve appropriately
    if (/lakh/i.test(unitHint)) return String(n);
    return String(Math.round(n * 100000));
  }
  const thousandMatch = cleaned.match(/^(\d+(?:\.\d+)?)\s*(?:thousand|k)$/i);
  if (thousandMatch) {
    return String(Math.round(Number(thousandMatch[1]) * 1000));
  }
  return cleaned;
}

function buildParamAliases(paramName: string): string[] {
  const lower = paramName.toLowerCase();
  const aliases = new Set<string>([lower]);
  // Strip parenthetical abbreviations while also keeping them as separate aliases
  const parenMatches = lower.match(/\(([^)]+)\)/g);
  if (parenMatches) {
    for (const pm of parenMatches) {
      const inner = pm.replace(/[()]/g, '').trim();
      if (inner.length >= 2) aliases.add(inner);
    }
    const stripped = lower.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
    if (stripped.length >= 2) aliases.add(stripped);
  }
  // Common Indian diagnostic aliases
  if (/hemoglobin|\bhb\b/.test(lower) && !/hba1c|a1c/.test(lower)) {
    aliases.add('hemoglobin');
    aliases.add('hb');
  }
  if (/total\s+leukocyte|wbc|\btlc\b/.test(lower)) {
    aliases.add('wbc');
    aliases.add('tlc');
    aliases.add('total leukocyte count');
    aliases.add('leukocyte count');
  }
  if (/platelet/.test(lower)) {
    aliases.add('platelets');
    aliases.add('platelet');
    aliases.add('platelet count');
    aliases.add('plt');
  }
  if (/fasting.*glucose|fasting.*sugar|\bfbs\b/.test(lower)) {
    aliases.add('fasting glucose');
    aliases.add('fasting blood sugar');
    aliases.add('fbs');
  }
  if (/post\s*prandial|\bppbs\b/.test(lower)) {
    aliases.add('ppbs');
    aliases.add('postprandial glucose');
  }
  if (/hba1c|glycated/.test(lower)) {
    aliases.add('hba1c');
    aliases.add('hb a1c');
  }
  if (/\btsh\b|thyroid stimulating/.test(lower)) {
    aliases.add('tsh');
  }
  if (/creatinine/.test(lower)) {
    aliases.add('creatinine');
    aliases.add('serum creatinine');
  }
  if (/total\s+cholesterol/.test(lower)) {
    aliases.add('total cholesterol');
    aliases.add('cholesterol');
  }
  if (/triglyceride/.test(lower)) {
    aliases.add('triglycerides');
    aliases.add('tg');
  }
  if (/\bhdl\b/.test(lower)) aliases.add('hdl');
  if (/\bldl\b/.test(lower)) aliases.add('ldl');
  if (/sgpt|\balt\b/.test(lower)) {
    aliases.add('sgpt');
    aliases.add('alt');
  }
  if (/sgot|\bast\b/.test(lower)) {
    aliases.add('sgot');
    aliases.add('ast');
  }
  return Array.from(aliases).sort((a, b) => b.length - a.length);
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseLabReportOffline(text: string, context: Record<string, unknown>): Record<string, unknown> {
  const params = Array.isArray(context.parameters)
    ? (context.parameters as ReportParamContextItem[])
    : [];

  const { age, sex } = extractAgeAndSex(text);
  const explicitPatientMatch = text.match(/(?:patient(?:\s+name)?|name)\s*[:=-]?\s+([A-Za-z][A-Za-z.]*(?:\s+[A-Za-z][A-Za-z.]*){0,2})/i);
  const patientName = explicitPatientMatch
    ? toTitleCase(
        explicitPatientMatch[1]
          .replace(/\b(age|male|female|other|remarks?|hemoglobin|hb|wbc|rbc|platelets?|glucose|hba1c|tsh)\b.*$/i, '')
          .trim()
      )
    : undefined;

  // Extract explicit remarks section if spoken
  let remarks: string | undefined;
  const remarksMatch = text.match(/(?:remarks?|impression|notes?|comment|advice)\s*[:=-]?\s*(.+)$/i);
  if (remarksMatch) {
    remarks = remarksMatch[1].trim().replace(/^[.,;:\s]+/, '');
  } else if (/\b(?:correlate|repeat|recheck|follow-up|monitor|advised|borderline|normal limits)\b/i.test(text)) {
    const clauses = text.split(/[.;]+|\b(?:and\s+)?(?=correlate|repeat|recheck|follow-up|monitor|advised)/i);
    const noteClause = clauses.find((c) => /\b(?:correlate|repeat|recheck|follow-up|monitor|advised)\b/i.test(c));
    if (noteClause) remarks = noteClause.trim();
  }

  // Extract verifiedBy if explicitly spoken
  let verifiedBy: string | undefined;
  const verMatch = text.match(/(?:verified|signed|reported)\s+by\s+([A-Za-z][A-Za-z.\s]{1,35}?)(?=,|\.|$)/i);
  if (verMatch) {
    verifiedBy = verMatch[1].trim();
  }

  // Match parameters against spoken values
  const results: Array<{ paramName: string; value: string; flag?: string }> = [];
  const usedParams = new Set<string>();

  for (const param of params) {
    const key = param.paramName.toLowerCase();
    if (usedParams.has(key)) continue;
    const aliases = buildParamAliases(param.paramName);

    let matched = false;
    for (const alias of aliases) {
      const pattern = new RegExp(
        `\\b${escapeRegex(alias)}\\b\\s*(?:is|=|:|-|of|value)?\\s*(\\d+(?:,\\d{3})*(?:\\.\\d+)?\\s*(?:lakhs?|lacs?|thousand|k)?|positive|negative|reactive|non-reactive|trace|absent|present|nil|normal|abnormal)(?:\\s*(low|high|normal|abnormal|borderline))?`,
        'i'
      );
      const m = text.match(pattern);
      if (m) {
        const value = normalizeSpokenNumericValue(m[1], param.unit ?? '');
        const rawFlag = (m[2] ?? '').toLowerCase();
        let flag: string | undefined;
        if (rawFlag === 'low') flag = 'Low';
        else if (rawFlag === 'high') flag = 'High';
        else if (rawFlag === 'normal') flag = 'Normal';
        else if (rawFlag === 'abnormal' || rawFlag === 'borderline') flag = 'Abnormal';

        results.push({ paramName: param.paramName, value, ...(flag ? { flag } : {}) });
        usedParams.add(key);
        matched = true;
        break;
      }
    }
    if (matched) continue;
  }

  const summaryBits: string[] = [];
  if (results.length > 0) summaryBits.push(`${results.length} parameter(s)`);
  if (patientName) summaryBits.push(`patient ${patientName}`);
  if (remarks) summaryBits.push('remarks');

  return {
    summary:
      summaryBits.length > 0
        ? `Offline parser filled ${summaryBits.join(', ')}. Click Save Results to save.`
        : 'Offline parser found no matching report parameters in transcript.',
    ...(patientName ? { patientName } : {}),
    ...(age !== undefined ? { age } : {}),
    ...(sex ? { sex } : {}),
    results,
    ...(remarks ? { remarks } : {}),
    ...(verifiedBy ? { verifiedBy } : {}),
  };
}

function parseBillingOffline(text: string, context: Record<string, unknown>): Record<string, unknown> {
  const catalogTests = Array.isArray(context.tests) ? (context.tests as BillingTestContextItem[]) : [];
  const doctors = Array.isArray(context.doctors) ? (context.doctors as BillingDoctorContextItem[]) : [];

  const norm = normalizeText(text);
  const tokens = new Set(tokenizeSignificant(text));

  // Visit type
  let visitType: 'OP' | 'IP' | 'Lab' | undefined;
  if (/\b(?:ip|ipd|inpatient|in-patient|ward|bed)\b/i.test(text)) visitType = 'IP';
  else if (/\b(?:op|opd|outpatient|out-patient)\b/i.test(text)) visitType = 'OP';
  else if (/\bwalk[- ]?in\b|\blab\s+visit\b/i.test(text)) visitType = 'Lab';

  // Priority
  let priority: 'Routine' | 'Urgent' | 'STAT' | undefined;
  if (/\bstat\b|\bemergency\b/i.test(text)) priority = 'STAT';
  else if (/\burgent\b/i.test(text)) priority = 'Urgent';
  else if (/\broutine\b/i.test(text)) priority = 'Routine';

  // Age & Sex
  const { age, sex } = extractAgeAndSex(text);

  // Patient name
  const knownCatalogWords = [...catalogTests.map((t) => t.name), ...doctors.map((d) => d.name)];
  const patientName = extractPatientName(text, knownCatalogWords);

  // Phone number (10 digits)
  let phone: string | undefined;
  const phoneMatch = text.match(/(?:\+91[\s-]?)?\b([6-9]\d{9})\b/) || text.match(/(?:phone|mobile|mob|ph|contact)\s*[:=-]?\s*(\d{10})\b/i);
  if (phoneMatch) {
    phone = phoneMatch[1].replace(/\D/g, '');
  }

  // Ward / bed
  let wardBed: string | undefined;
  const wardMatch = text.match(/\b((?:ward|bed|icu|room)\s*[A-Za-z0-9-]+(?:\s*bed\s*[A-Za-z0-9-]+)?)/i);
  if (wardMatch) {
    wardBed = wardMatch[1].trim();
  }

  // Payment mode
  let paymentMode: 'Cash' | 'UPI' | 'Card' | 'IP Credit' | 'TPA Credit' | undefined;
  if (/\b(?:upi|gpay|google pay|phonepe|paytm|qr)\b/i.test(text)) paymentMode = 'UPI';
  else if (/\btpa\b|\binsurance\b/i.test(text)) paymentMode = 'TPA Credit';
  else if (/\bip\s*credit\b|\bcredit\b/i.test(text)) paymentMode = 'IP Credit';
  else if (/\bcard\b|\bdebit\b|\bpos\b/i.test(text)) paymentMode = 'Card';
  else if (/\bcash\b/i.test(text)) paymentMode = 'Cash';

  // Discount amount
  let discountAmount: number | undefined;
  const discMatch = text.match(/(?:discount|disc|less)\s*(?:of|:|=|-)?\s*(?:rs\.?|inr|₹)?\s*(\d+(?:,\d{3})*(?:\.\d+)?)/i);
  if (discMatch) {
    const n = Number(discMatch[1].replace(/,/g, ''));
    if (Number.isFinite(n) && n > 0) discountAmount = n;
  }

  // Paid amount
  let paidAmount: number | undefined;
  const paidMatch = text.match(/(?:paid|collected|advance|received)\s*(?:amount|rs\.?|inr|₹|:|=|-)?\s*(\d+(?:,\d{3})*(?:\.\d+)?)/i);
  if (paidMatch) {
    const n = Number(paidMatch[1].replace(/,/g, ''));
    if (Number.isFinite(n) && n >= 0) paidAmount = n;
  }

  // Match doctor only when a doctor/referral cue is present or the doctor name does not collide with patientName
  let doctorName: string | undefined;
  const hasDocCue = /\b(?:dr\.?|doctor|ref(?:erred)?(?:\s+by)?)\b/i.test(text);
  const patientLowerTokens = new Set((patientName ?? '').toLowerCase().split(/\s+/).filter(Boolean));
  let bestDocScore = 0;
  for (const doc of doctors) {
    const cleanDoc = doc.name.replace(/^dr\.?\s*/i, '').trim();
    const docTokens = normalizeText(cleanDoc).split(/\s+/).filter((t) => t.length >= 2);
    if (!hasDocCue) {
      // Avoid mistaking a patient's own name (e.g. "Ramesh Kumar") for "Dr. Ramesh"
      if (docTokens.every((t) => patientLowerTokens.has(t))) continue;
      continue;
    }
    const score = scoreOverlap(norm, tokens, cleanDoc);
    if (score > bestDocScore && score >= 14) {
      bestDocScore = score;
      doctorName = doc.name;
    }
  }

  // Match tests (code match or strong name/synonym match)
  const testCodes: string[] = [];
  const lowerText = text.toLowerCase();

  for (const t of catalogTests) {
    const code = t.code.toUpperCase();
    const nameLower = t.name.toLowerCase();
    let matched = false;

    // Exact code match (e.g. CBC, LFT, RFT, TSH, HBA1C, FBS, CRP)
    if (code.length >= 2 && new RegExp(`\\b${escapeRegex(code)}\\b`, 'i').test(text)) {
      matched = true;
    } else if (nameLower.length >= 4 && lowerText.includes(nameLower)) {
      matched = true;
    } else {
      // Check common shortened test phrases
      const strippedName = nameLower.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
      if (strippedName.length >= 5 && lowerText.includes(strippedName)) {
        matched = true;
      } else {
        const paren = nameLower.match(/\(([^)]+)\)/);
        if (paren) {
          const abbr = paren[1].trim();
          if (abbr.length >= 3 && new RegExp(`\\b${escapeRegex(abbr)}\\b`, 'i').test(text)) {
            matched = true;
          }
        }
      }
      if (!matched) {
        const testTokens = tokenizeSignificant(strippedName);
        if (testTokens.length >= 2 && testTokens.every((tok) => tokens.has(tok) || lowerText.includes(tok))) {
          matched = true;
        }
      }
    }

    if (matched && !testCodes.includes(code)) {
      testCodes.push(code);
    }
  }

  // Provisional notes
  let provisionalNotes: string | undefined;
  const noteMatch = text.match(/(?:notes?|indication|history|complaint|c\/o|symptoms?)\s*[:=-]?\s*(.+)$/i);
  if (noteMatch) provisionalNotes = noteMatch[1].trim();

  const summaryBits: string[] = [];
  if (patientName) summaryBits.push(patientName);
  if (testCodes.length > 0) summaryBits.push(`${testCodes.length} test(s): ${testCodes.slice(0, 4).join(', ')}`);
  if (visitType) summaryBits.push(visitType);
  if (paymentMode) summaryBits.push(paymentMode);
  if (discountAmount) summaryBits.push(`discount ₹${discountAmount}`);

  return {
    summary:
      summaryBits.length > 0
        ? `Offline parser filled: ${summaryBits.join(', ')}.`
        : 'Offline parser checked transcript but found no matching bill fields.',
    ...(visitType ? { visitType } : {}),
    ...(patientName ? { patientName } : {}),
    ...(age !== undefined ? { age } : {}),
    ...(sex ? { sex } : {}),
    ...(phone ? { phone } : {}),
    ...(wardBed ? { wardBed } : {}),
    ...(priority ? { priority } : {}),
    ...(doctorName ? { doctorName } : {}),
    testCodes,
    ...(paymentMode ? { paymentMode } : {}),
    ...(discountAmount !== undefined ? { discountAmount } : {}),
    ...(paidAmount !== undefined ? { paidAmount } : {}),
    ...(provisionalNotes ? { provisionalNotes } : {}),
  };
}

/**
 * Deterministic, 100% browser-local voice command parser used when the Gemini AI
 * voice endpoint is unavailable or unconfigured. Always clearly labeled by the caller.
 */
export function parseVoiceCommandOffline(
  mode: OfflineVoiceMode,
  transcript: string,
  context: Record<string, unknown> = {},
  extraVocab: string[] = []
): Record<string, unknown> {
  const corrected = autocorrectText(transcript, extraVocab).corrected.trim();
  if (mode === 'purchase') return parsePurchaseOffline(corrected, context);
  if (mode === 'lab-report') return parseLabReportOffline(corrected, context);
  return parseBillingOffline(corrected, context);
}
