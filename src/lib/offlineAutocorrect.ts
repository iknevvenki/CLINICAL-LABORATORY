/**
 * Built-in Offline Autocorrection Library for Gurumurthy Lab Suite.
 * Works 100% locally in the browser with zero network calls or external APIs.
 * Covers Indian clinical diagnostic lab tests, hematology/biochemistry/serology/microbiology terms,
 * reagent/procurement vocabulary, billing/payment terminology, and user-provided catalog words.
 */

export interface AutocorrectChange {
  from: string;
  to: string;
  reason: 'exact-typo' | 'fuzzy-match' | 'phrase';
}

export interface AutocorrectResult {
  corrected: string;
  changes: AutocorrectChange[];
}

// Fast direct typo & common voice-to-text misrecognition map (lowercase key -> preferred replacement)
const DIRECT_TYPO_MAP: Record<string, string> = {
  // Hematology & CBC
  heamoglobin: 'Hemoglobin',
  hemoglobine: 'Hemoglobin',
  haemoglobin: 'Hemoglobin',
  hb: 'Hb',
  wbc: 'WBC',
  rbc: 'RBC',
  platlet: 'Platelet',
  platlets: 'Platelets',
  platelete: 'Platelet',
  platelate: 'Platelet',
  plateeltes: 'Platelets',
  neutrophil: 'Neutrophils',
  neutrophyl: 'Neutrophils',
  lymphocite: 'Lymphocytes',
  lymphocyte: 'Lymphocytes',
  limphocytes: 'Lymphocytes',
  eosinophyl: 'Eosinophils',
  eosinophil: 'Eosinophils',
  monocite: 'Monocytes',
  basophyl: 'Basophils',
  hematocrit: 'Hematocrit',
  haematocrit: 'Hematocrit',
  leucocyte: 'Leukocyte',
  leucocytes: 'Leukocytes',
  leukocite: 'Leukocyte',
  esr: 'ESR',
  pcv: 'PCV',
  mcv: 'MCV',
  mch: 'MCH',
  mchc: 'MCHC',
  cbc: 'CBC',
  anemia: 'Anemia',
  anaemia: 'Anemia',
  aneamic: 'Anemic',
  anemic: 'Anemic',
  thrombocytopenia: 'Thrombocytopenia',
  thrombocytopnia: 'Thrombocytopenia',
  leucocytosis: 'Leukocytosis',
  leukocitosis: 'Leukocytosis',

  // Biochemistry
  bilurubin: 'Bilirubin',
  bilirubine: 'Bilirubin',
  billirubin: 'Bilirubin',
  creatinin: 'Creatinine',
  createnine: 'Creatinine',
  creatinene: 'Creatinine',
  cholestrol: 'Cholesterol',
  colesterol: 'Cholesterol',
  cholestoral: 'Cholesterol',
  trigliceride: 'Triglycerides',
  triglicerides: 'Triglycerides',
  triglycerid: 'Triglyceride',
  glucoze: 'Glucose',
  glucous: 'Glucose',
  diabetis: 'Diabetes',
  diabetic: 'Diabetic',
  hba1c: 'HbA1c',
  hb1ac: 'HbA1c',
  hbalc: 'HbA1c',
  sgpt: 'SGPT',
  sgot: 'SGOT',
  ast: 'AST',
  alt: 'ALT',
  alp: 'ALP',
  ggt: 'GGT',
  albumin: 'Albumin',
  albumn: 'Albumin',
  globuline: 'Globulin',
  electrolite: 'Electrolytes',
  electrolites: 'Electrolytes',
  sodium: 'Sodium',
  potasium: 'Potassium',
  pottasium: 'Potassium',
  cloride: 'Chloride',
  calciam: 'Calcium',
  calicum: 'Calcium',
  phospherous: 'Phosphorus',
  magnessium: 'Magnesium',
  uric: 'Uric',
  lft: 'LFT',
  rft: 'RFT',
  kft: 'KFT',
  hdl: 'HDL',
  ldl: 'LDL',
  vldl: 'VLDL',
  feritin: 'Ferritin',
  amylese: 'Amylase',
  lipase: 'Lipase',

  // Thyroid & Hormones
  thyriod: 'Thyroid',
  throid: 'Thyroid',
  thyrod: 'Thyroid',
  tsh: 'TSH',
  ft3: 'FT3',
  ft4: 'FT4',
  hypothyriod: 'Hypothyroid',
  hyperthyriod: 'Hyperthyroid',
  prolactin: 'Prolactin',
  insuline: 'Insulin',
  vitamine: 'Vitamin',
  b12: 'B12',

  // Serology & Microbiology
  dengu: 'Dengue',
  dengui: 'Dengue',
  ns1: 'NS1',
  typhid: 'Typhoid',
  typhod: 'Typhoid',
  widall: 'Widal',
  widal: 'Widal',
  maleria: 'Malaria',
  malaryia: 'Malaria',
  chikungunia: 'Chikungunya',
  crp: 'CRP',
  aso: 'ASO',
  hiv: 'HIV',
  hbsag: 'HBsAg',
  hcv: 'HCV',
  vdrl: 'VDRL',
  urin: 'Urine',
  urinalisis: 'Urinalysis',
  sputam: 'Sputum',
  stole: 'Stool',
  cultur: 'Culture',
  sensitivty: 'Sensitivity',
  negetive: 'Negative',
  negitive: 'Negative',
  positve: 'Positive',
  postive: 'Positive',
  reactve: 'Reactive',
  nonreactive: 'Non-Reactive',
  microbiolgy: 'Microbiology',
  serolgy: 'Serology',
  hematolgy: 'Hematology',
  haematology: 'Hematology',
  biochemstry: 'Biochemistry',
  biochem: 'Biochemistry',
  patholgy: 'Pathology',
  histopatholgy: 'Histopathology',

  // Reagent, Inventory & Purchase Entry terms
  reagant: 'Reagent',
  reagants: 'Reagents',
  reagent: 'Reagent',
  reegent: 'Reagent',
  catridge: 'Cartridge',
  cartrige: 'Cartridge',
  casette: 'Cassette',
  casset: 'Cassette',
  dilunt: 'Diluent',
  diluant: 'Diluent',
  lyse: 'Lyse',
  calibtrator: 'Calibrator',
  calibrater: 'Calibrator',
  callibrator: 'Calibrator',
  contrl: 'Control',
  consumable: 'Consumable',
  consumabls: 'Consumables',
  consumebles: 'Consumables',
  cuvet: 'Cuvette',
  cuvets: 'Cuvettes',
  cuvete: 'Cuvette',
  pipet: 'Pipette',
  pipete: 'Pipette',
  vacutainr: 'Vacutainer',
  vacutaner: 'Vacutainer',
  edta: 'EDTA',
  heparin: 'Heparin',
  fluride: 'Fluoride',
  syring: 'Syringe',
  neddle: 'Needle',
  suplier: 'Supplier',
  suplyer: 'Supplier',
  supliers: 'Suppliers',
  distributer: 'Distributor',
  purchace: 'Purchase',
  purchas: 'Purchase',
  purcahse: 'Purchase',
  puchase: 'Purchase',
  recieved: 'Received',
  receved: 'Received',
  recieve: 'Receive',
  invocie: 'Invoice',
  invoce: 'Invoice',
  invoic: 'Invoice',
  expir: 'Expiry',
  expiery: 'Expiry',
  expirty: 'Expiry',
  expred: 'Expired',
  bacth: 'Batch',
  btach: 'Batch',
  quantiy: 'Quantity',
  quanity: 'Quantity',
  qnty: 'Qty',
  adjusment: 'Adjustment',
  adjustmnt: 'Adjustment',
  opning: 'Opening',
  grn: 'GRN',
  gst: 'GST',
  gstin: 'GSTIN',
  hsn: 'HSN',
  roche: 'Roche',
  rosh: 'Roche',
  abbot: 'Abbott',
  mindrey: 'Mindray',
  sysmax: 'Sysmex',
  siemns: 'Siemens',
  transasia: 'Transasia',
  agape: 'Agappe',
  agappe: 'Agappe',

  // Billing, Patient & Clinical Remarks
  patinet: 'Patient',
  paitent: 'Patient',
  patiant: 'Patient',
  refered: 'Referred',
  reffered: 'Referred',
  docter: 'Doctor',
  doctr: 'Doctor',
  hospital: 'Hospital',
  hospitel: 'Hospital',
  clinicl: 'Clinical',
  clinicaly: 'Clinically',
  correlat: 'Correlate',
  corelate: 'Correlate',
  correlate: 'Correlate',
  impresion: 'Impression',
  impreson: 'Impression',
  norml: 'Normal',
  nrmal: 'Normal',
  abnorml: 'Abnormal',
  borderlin: 'Borderline',
  boderline: 'Borderline',
  fastng: 'Fasting',
  postprandial: 'Postprandial',
  ppbs: 'PPBS',
  fbs: 'FBS',
  rbs: 'RBS',
  rendom: 'Random',
  specimn: 'Specimen',
  specmen: 'Specimen',
  sampl: 'Sample',
  colection: 'Collection',
  collectd: 'Collected',
  verifed: 'Verified',
  verfy: 'Verify',
  reportd: 'Reported',
  discnt: 'Discount',
  discont: 'Discount',
  dicount: 'Discount',
  reciept: 'Receipt',
  recipt: 'Receipt',
  paymnt: 'Payment',
  paymet: 'Payment',
  balnce: 'Balance',
  balanc: 'Balance',
  panding: 'Pending',
  pendng: 'Pending',
  urgnt: 'Urgent',
  routin: 'Routine',
  stat: 'STAT',
  upi: 'UPI',
  neft: 'NEFT',
  rtgs: 'RTGS',
  tpa: 'TPA',
  uhid: 'UHID',
  nabl: 'NABL',
  icmr: 'ICMR',
  cheque: 'Cheque',
  check: 'check',
  femail: 'Female',
  femele: 'Female',
  maile: 'Male',
  mela: 'Male',
  mildly: 'mildly',
  mildy: 'mildly',
  moderatly: 'moderately',
  severly: 'severely',
  elevatd: 'elevated',
  decreasd: 'decreased',
  increasd: 'increased',
  sugested: 'suggested',
  sugests: 'suggests',
  recheck: 'recheck',
  repeat: 'repeat',
  folowup: 'follow-up',
  monitr: 'monitor',
  adviced: 'advised',
  advisd: 'advised',
};

// Core canonical vocabulary used for Damerau-Levenshtein fuzzy correction offline
const CANONICAL_WORDS: string[] = [
  'Hemoglobin', 'Platelets', 'Neutrophils', 'Lymphocytes', 'Eosinophils', 'Monocytes', 'Basophils',
  'Hematocrit', 'Leukocyte', 'Leukocytosis', 'Thrombocytopenia', 'Anemia',
  'Bilirubin', 'Creatinine', 'Cholesterol', 'Triglycerides', 'Glucose', 'Diabetes', 'Albumin',
  'Globulin', 'Electrolytes', 'Sodium', 'Potassium', 'Chloride', 'Calcium', 'Phosphorus',
  'Magnesium', 'Ferritin', 'Amylase', 'Lipase', 'Thyroid', 'Hypothyroid', 'Hyperthyroid',
  'Prolactin', 'Insulin', 'Vitamin', 'Dengue', 'Typhoid', 'Widal', 'Malaria', 'Chikungunya',
  'Urinalysis', 'Sputum', 'Culture', 'Sensitivity', 'Negative', 'Positive', 'Reactive',
  'Microbiology', 'Serology', 'Hematology', 'Biochemistry', 'Pathology', 'Histopathology',
  'Reagent', 'Reagents', 'Cartridge', 'Cassette', 'Diluent', 'Calibrator', 'Control',
  'Consumable', 'Consumables', 'Cuvette', 'Pipette', 'Vacutainer', 'Heparin', 'Fluoride',
  'Syringe', 'Needle', 'Supplier', 'Distributor', 'Purchase', 'Received', 'Invoice',
  'Expiry', 'Batch', 'Quantity', 'Adjustment', 'Opening', 'Return',
  'Patient', 'Referred', 'Doctor', 'Hospital', 'Clinical', 'Clinically', 'Correlate',
  'Impression', 'Normal', 'Abnormal', 'Borderline', 'Fasting', 'Postprandial', 'Random',
  'Specimen', 'Sample', 'Collection', 'Collected', 'Verified', 'Reported', 'Discount',
  'Receipt', 'Payment', 'Balance', 'Pending', 'Urgent', 'Routine', 'Serum', 'Plasma', 'Urine',
  'Blood', 'Bottle', 'Kit', 'Pack', 'Vial', 'Box', 'Shelf', 'Calibration', 'Transit', 'Damage',
  'Elevated', 'Decreased', 'Increased', 'Suggested', 'Moderate', 'Severe', 'Advised',
  'Roche', 'Abbott', 'Mindray', 'Sysmex', 'Siemens', 'Transasia', 'Agappe', 'Diagnostics',
  'Profile', 'Panel', 'Complete', 'Count', 'Function', 'Test', 'Lipid', 'Renal', 'Liver',
  'Male', 'Female', 'Other', 'Credit', 'Cash', 'Card',
];

const PHRASE_FIXES: Array<[RegExp, string, string]> = [
  [/\bfastng blood sugar\b/gi, 'Fasting Blood Sugar', 'fastng blood sugar'],
  [/\bliver function tset\b/gi, 'Liver Function Test', 'liver function tset'],
  [/\brenal function tset\b/gi, 'Renal Function Test', 'renal function tset'],
  [/\blipid profil\b/gi, 'Lipid Profile', 'lipid profil'],
  [/\bcomplete blood cout\b/gi, 'Complete Blood Count', 'complete blood cout'],
  [/\bcorrelate clinicaly\b/gi, 'Correlate clinically', 'correlate clinicaly'],
  [/\bwithin normal limts\b/gi, 'within normal limits', 'within normal limts'],
  [/\bpurchace entry\b/gi, 'Purchase Entry', 'purchace entry'],
  [/\bpurchace order\b/gi, 'Purchase Order', 'purchace order'],
  [/\bstock adjusment\b/gi, 'Stock Adjustment', 'stock adjusment'],
];

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

function matchCase(original: string, replacement: string): string {
  // Preserve ALL-CAPS acronyms from dictionary (e.g., CBC, TSH, UPI)
  if (replacement === replacement.toUpperCase() && replacement.length <= 6 && /[A-Z]/.test(replacement)) {
    return replacement;
  }
  if (original === original.toUpperCase() && original.length > 1) {
    return replacement.toUpperCase();
  }
  if (original[0] === original[0].toUpperCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  if (original === original.toLowerCase() && replacement[0] === replacement[0].toUpperCase()) {
    return replacement;
  }
  return replacement;
}

/**
 * Autocorrect a string using the built-in offline lab/medical/inventory/billing library
 * plus optional dynamic vocabulary from live app catalogs (test names, reagents, suppliers, doctors).
 */
export function autocorrectText(input: string, extraTerms: string[] = []): AutocorrectResult {
  if (!input || !input.trim()) {
    return { corrected: input, changes: [] };
  }

  let text = input;
  const changes: AutocorrectChange[] = [];

  // 1. Phrase-level fixes first
  for (const [regex, replacement, label] of PHRASE_FIXES) {
    if (regex.test(text)) {
      text = text.replace(regex, replacement);
      changes.push({ from: label, to: replacement, reason: 'phrase' });
    }
  }

  // Build dynamic vocabulary map (deduped)
  const vocabMap = new Map<string, string>();
  for (const w of CANONICAL_WORDS) {
    vocabMap.set(w.toLowerCase(), w);
  }
  for (const phrase of extraTerms) {
    const tokens = phrase.split(/[\s,;/()·-]+/);
    for (const tok of tokens) {
      const clean = tok.replace(/[^A-Za-z0-9]/g, '');
      if (clean.length >= 4 && !/^\d+$/.test(clean) && !vocabMap.has(clean.toLowerCase())) {
        vocabMap.set(clean.toLowerCase(), clean);
      }
    }
  }
  const vocabList = Array.from(vocabMap.entries());

  // 2. Token-by-token offline typo & fuzzy correction (preserving punctuation & spacing)
  const corrected = text.replace(/\b([A-Za-z][A-Za-z0-9-]{1,})\b/g, (word) => {
    const lower = word.toLowerCase();

    // Exact canonical hit -> skip
    if (vocabMap.has(lower) && !DIRECT_TYPO_MAP[lower]) {
      return word;
    }

    // Direct typo dictionary hit
    if (DIRECT_TYPO_MAP[lower]) {
      const mapped = DIRECT_TYPO_MAP[lower];
      const next = matchCase(word, mapped);
      if (next !== word && next.toLowerCase() !== word.toLowerCase()) {
        changes.push({ from: word, to: next, reason: 'exact-typo' });
        return next;
      }
      if (next !== word && mapped === mapped.toUpperCase() && mapped.length <= 6) {
        changes.push({ from: word, to: next, reason: 'exact-typo' });
        return next;
      }
      return word;
    }

    // Skip short words, codes with hyphens/digits, or mixed alphanumeric tokens
    if (word.length < 5 || /\d/.test(word) || word.includes('-')) {
      return word;
    }

    // Fuzzy Damerau-Levenshtein match against built-in + catalog dictionary
    const maxDist = word.length >= 8 ? 2 : 1;
    let bestMatch = '';
    let bestDist = maxDist + 1;

    for (const [canonLower, canonWord] of vocabList) {
      if (canonLower[0] !== lower[0]) continue;
      if (Math.abs(canonLower.length - lower.length) > maxDist) continue;
      const dist = damerauLevenshtein(lower, canonLower);
      if (dist > 0 && dist < bestDist) {
        bestDist = dist;
        bestMatch = canonWord;
      }
    }

    if (bestMatch) {
      const next = matchCase(word, bestMatch);
      if (next !== word) {
        changes.push({ from: word, to: next, reason: 'fuzzy-match' });
        return next;
      }
    }

    return word;
  });

  // Clean duplicate change notifications
  const uniqueChanges: AutocorrectChange[] = [];
  const seen = new Set<string>();
  for (const ch of changes) {
    const k = `${ch.from.toLowerCase()}->${ch.to.toLowerCase()}`;
    if (!seen.has(k)) {
      seen.add(k);
      uniqueChanges.push(ch);
    }
  }

  return { corrected, changes: uniqueChanges };
}

export const OFFLINE_DICTIONARY_COUNT =
  Object.keys(DIRECT_TYPO_MAP).length + CANONICAL_WORDS.length + PHRASE_FIXES.length;
