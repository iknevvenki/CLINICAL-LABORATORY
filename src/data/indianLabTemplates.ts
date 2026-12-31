import type {
  LabReport,
  LabReportResultItem,
  LabTestMaster,
  LabTestParameter,
  ResultFlag,
} from '../types/lab';
import { ICMR_EXTRA_TEMPLATES } from './icmrExtraTests';

export interface IndianTestTemplate {
  specimenContainer: string;
  interpretationNote: string;
  parameters: LabTestParameter[];
}

export const INDIAN_LAB_TEMPLATES: Record<string, IndianTestTemplate> = {
  'LAB-CBC': {
    specimenContainer: 'EDTA Vacutainer (Purple Top)',
    interpretationNote:
      'Reference intervals per ICMR / NABL Indian adult hematology standards. Correlate clinically with peripheral smear if TLC, Hb, or platelet counts fall outside reference limits.',
    parameters: [
      { id: 'cbc-hb', name: 'Hemoglobin (Hb)', unit: 'g/dL', refRangeMale: '13.0 – 17.0', refRangeFemale: '12.0 – 15.0', lowNormal: 13.0, highNormal: 17.0, lowNormalFemale: 12.0, highNormalFemale: 15.0, method: 'Cyanmethemoglobin / SLS' },
      { id: 'cbc-rbc', name: 'Total RBC Count', unit: 'million/cumm', refRangeMale: '4.5 – 5.5', refRangeFemale: '3.8 – 4.8', lowNormal: 4.5, highNormal: 5.5, lowNormalFemale: 3.8, highNormalFemale: 4.8, method: 'Impedance' },
      { id: 'cbc-pcv', name: 'Packed Cell Volume (PCV / Hct)', unit: '%', refRangeMale: '40.0 – 50.0', refRangeFemale: '36.0 – 46.0', lowNormal: 40.0, highNormal: 50.0, lowNormalFemale: 36.0, highNormalFemale: 46.0, method: 'Calculated' },
      { id: 'cbc-mcv', name: 'MCV', unit: 'fL', refRangeMale: '83.0 – 101.0', refRangeFemale: '83.0 – 101.0', lowNormal: 83.0, highNormal: 101.0, method: 'Calculated' },
      { id: 'cbc-mch', name: 'MCH', unit: 'pg', refRangeMale: '27.0 – 32.0', refRangeFemale: '27.0 – 32.0', lowNormal: 27.0, highNormal: 32.0, method: 'Calculated' },
      { id: 'cbc-mchc', name: 'MCHC', unit: 'g/dL', refRangeMale: '31.5 – 34.5', refRangeFemale: '31.5 – 34.5', lowNormal: 31.5, highNormal: 34.5, method: 'Calculated' },
      { id: 'cbc-tlc', name: 'Total Leucocyte Count (WBC / TLC)', unit: 'cells/cumm', refRangeMale: '4000 – 11000', refRangeFemale: '4000 – 11000', lowNormal: 4000, highNormal: 11000, method: 'Impedance / Flow Cytometry' },
      { id: 'cbc-neut', name: 'Neutrophils', unit: '%', refRangeMale: '40 – 80', refRangeFemale: '40 – 80', lowNormal: 40, highNormal: 80, method: 'Microscopy / Auto Diff' },
      { id: 'cbc-lymp', name: 'Lymphocytes', unit: '%', refRangeMale: '20 – 40', refRangeFemale: '20 – 40', lowNormal: 20, highNormal: 40, method: 'Microscopy / Auto Diff' },
      { id: 'cbc-eosi', name: 'Eosinophils', unit: '%', refRangeMale: '1 – 6', refRangeFemale: '1 – 6', lowNormal: 1, highNormal: 6, method: 'Microscopy / Auto Diff' },
      { id: 'cbc-mono', name: 'Monocytes', unit: '%', refRangeMale: '2 – 10', refRangeFemale: '2 – 10', lowNormal: 2, highNormal: 10, method: 'Microscopy / Auto Diff' },
      { id: 'cbc-baso', name: 'Basophils', unit: '%', refRangeMale: '0 – 2', refRangeFemale: '0 – 2', lowNormal: 0, highNormal: 2, method: 'Microscopy / Auto Diff' },
      { id: 'cbc-plt', name: 'Platelet Count', unit: 'Lakh/cumm', refRangeMale: '1.50 – 4.50', refRangeFemale: '1.50 – 4.50', lowNormal: 1.5, highNormal: 4.5, method: 'Impedance' },
      { id: 'cbc-esr', name: 'ESR (Westergren)', unit: 'mm/hr', refRangeMale: '0 – 15', refRangeFemale: '0 – 20', lowNormal: 0, highNormal: 15, lowNormalFemale: 0, highNormalFemale: 20, method: 'Westergren' },
    ],
  },
  'LAB-LIP': {
    specimenContainer: 'Plain / SST Gel Tube (Red/Yellow Top)',
    interpretationNote:
      'As per Lipid Association of India (LAI) Consensus Statement: Optimal LDL-C is < 100 mg/dL (< 70 mg/dL in high-risk ASCVD / diabetes; < 50 mg/dL in very high-risk patients). 12-hour fasting sample recommended.',
    parameters: [
      { id: 'lip-tc', name: 'Total Cholesterol', unit: 'mg/dL', refRangeMale: 'Desirable: < 200', refRangeFemale: 'Desirable: < 200', lowNormal: 0, highNormal: 200, method: 'CHOD-PAP' },
      { id: 'lip-tg', name: 'Triglycerides (TG)', unit: 'mg/dL', refRangeMale: 'Normal: < 150', refRangeFemale: 'Normal: < 150', lowNormal: 0, highNormal: 150, method: 'GPO-PAP' },
      { id: 'lip-hdl', name: 'HDL Cholesterol', unit: 'mg/dL', refRangeMale: '> 40', refRangeFemale: '> 50', lowNormal: 40, highNormal: 120, lowNormalFemale: 50, highNormalFemale: 120, method: 'Direct Homogeneous' },
      { id: 'lip-ldl', name: 'LDL Cholesterol', unit: 'mg/dL', refRangeMale: 'Optimal: < 100', refRangeFemale: 'Optimal: < 100', lowNormal: 0, highNormal: 100, method: 'Friedewald / Direct' },
      { id: 'lip-vldl', name: 'VLDL Cholesterol', unit: 'mg/dL', refRangeMale: '5 – 30', refRangeFemale: '5 – 30', lowNormal: 5, highNormal: 30, method: 'Calculated' },
      { id: 'lip-nonhdl', name: 'Non-HDL Cholesterol', unit: 'mg/dL', refRangeMale: 'Optimal: < 130', refRangeFemale: 'Optimal: < 130', lowNormal: 0, highNormal: 130, method: 'Calculated (TC - HDL)' },
      { id: 'lip-ratio', name: 'TC / HDL Ratio', unit: 'Ratio', refRangeMale: '< 4.5', refRangeFemale: '< 4.5', lowNormal: 0, highNormal: 4.5, method: 'Calculated' },
    ],
  },
  'LAB-HBA1C': {
    specimenContainer: 'EDTA Vacutainer (Purple Top)',
    interpretationNote:
      'As per ICMR / RSSDI Indian Diabetes Guidelines: Normal < 5.7% · Pre-Diabetes 5.7 – 6.4% · Diabetes Mellitus ≥ 6.5%. Target for most non-pregnant adults with diabetes is < 7.0%.',
    parameters: [
      { id: 'hba1c-val', name: 'HbA1c (Glycosylated Hemoglobin)', unit: '%', refRangeMale: '< 5.7 (Normal)', refRangeFemale: '< 5.7 (Normal)', lowNormal: 4.0, highNormal: 5.6, method: 'HPLC (NGSP Certified)' },
      { id: 'hba1c-eag', name: 'Estimated Average Glucose (eAG)', unit: 'mg/dL', refRangeMale: '70 – 117', refRangeFemale: '70 – 117', lowNormal: 70, highNormal: 117, method: 'Calculated' },
    ],
  },
  'LAB-TFT': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote:
      'As per Indian Thyroid Society guidelines: Interpret TSH in conjunction with Free T4 / Total T3 & clinical context. Subclinical hypothyroidism typically presents with TSH 4.5–10 µIU/mL and normal FT4.',
    parameters: [
      { id: 'tft-tsh', name: 'Thyroid Stimulating Hormone (TSH)', unit: 'µIU/mL', refRangeMale: '0.45 – 4.50', refRangeFemale: '0.45 – 4.50', lowNormal: 0.45, highNormal: 4.5, method: 'CLIA' },
      { id: 'tft-t3', name: 'Total Triiodothyronine (T3)', unit: 'ng/mL', refRangeMale: '0.80 – 2.00', refRangeFemale: '0.80 – 2.00', lowNormal: 0.8, highNormal: 2.0, method: 'CLIA' },
      { id: 'tft-t4', name: 'Total Thyroxine (T4)', unit: 'µg/dL', refRangeMale: '5.10 – 14.10', refRangeFemale: '5.10 – 14.10', lowNormal: 5.1, highNormal: 14.1, method: 'CLIA' },
      { id: 'tft-ft3', name: 'Free T3 (FT3)', unit: 'pg/mL', refRangeMale: '2.00 – 4.40', refRangeFemale: '2.00 – 4.40', lowNormal: 2.0, highNormal: 4.4, method: 'CLIA' },
      { id: 'tft-ft4', name: 'Free T4 (FT4)', unit: 'ng/dL', refRangeMale: '0.93 – 1.70', refRangeFemale: '0.93 – 1.70', lowNormal: 0.93, highNormal: 1.7, method: 'CLIA' },
    ],
  },
  'LAB-LFT': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote:
      'IFCC kinetic standards per Indian clinical chemistry laboratories. Persistent transaminase elevation (> 2× ULN) warrants viral hepatitis and metabolic steatosis evaluation.',
    parameters: [
      { id: 'lft-tbil', name: 'Total Bilirubin', unit: 'mg/dL', refRangeMale: '0.2 – 1.2', refRangeFemale: '0.2 – 1.2', lowNormal: 0.2, highNormal: 1.2, method: 'Diazo / Jendrassik' },
      { id: 'lft-dbil', name: 'Direct Bilirubin', unit: 'mg/dL', refRangeMale: '0.0 – 0.3', refRangeFemale: '0.0 – 0.3', lowNormal: 0, highNormal: 0.3, method: 'Diazo' },
      { id: 'lft-ibil', name: 'Indirect Bilirubin', unit: 'mg/dL', refRangeMale: '0.2 – 0.9', refRangeFemale: '0.2 – 0.9', lowNormal: 0.2, highNormal: 0.9, method: 'Calculated' },
      { id: 'lft-sgot', name: 'SGOT (AST)', unit: 'U/L', refRangeMale: '10 – 40', refRangeFemale: '10 – 35', lowNormal: 10, highNormal: 40, lowNormalFemale: 10, highNormalFemale: 35, method: 'IFCC Kinetic' },
      { id: 'lft-sgpt', name: 'SGPT (ALT)', unit: 'U/L', refRangeMale: '10 – 45', refRangeFemale: '10 – 35', lowNormal: 10, highNormal: 45, lowNormalFemale: 10, highNormalFemale: 35, method: 'IFCC Kinetic' },
      { id: 'lft-alp', name: 'Alkaline Phosphatase (ALP)', unit: 'U/L', refRangeMale: '40 – 130', refRangeFemale: '40 – 130', lowNormal: 40, highNormal: 130, method: 'p-NPP Kinetic' },
      { id: 'lft-tp', name: 'Total Protein', unit: 'g/dL', refRangeMale: '6.4 – 8.3', refRangeFemale: '6.4 – 8.3', lowNormal: 6.4, highNormal: 8.3, method: 'Biuret' },
      { id: 'lft-alb', name: 'Serum Albumin', unit: 'g/dL', refRangeMale: '3.5 – 5.2', refRangeFemale: '3.5 – 5.2', lowNormal: 3.5, highNormal: 5.2, method: 'BCG' },
      { id: 'lft-glob', name: 'Serum Globulin', unit: 'g/dL', refRangeMale: '2.0 – 3.5', refRangeFemale: '2.0 – 3.5', lowNormal: 2.0, highNormal: 3.5, method: 'Calculated' },
      { id: 'lft-ag', name: 'A/G Ratio', unit: 'Ratio', refRangeMale: '1.1 – 2.2', refRangeFemale: '1.1 – 2.2', lowNormal: 1.1, highNormal: 2.2, method: 'Calculated' },
    ],
  },
  'LAB-RFT': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote:
      'Reference ranges aligned with Indian Society of Nephrology / KDIGO criteria. eGFR < 60 mL/min/1.73m² persisting ≥ 3 months indicates chronic kidney disease.',
    parameters: [
      { id: 'rft-urea', name: 'Blood Urea', unit: 'mg/dL', refRangeMale: '15 – 40', refRangeFemale: '15 – 40', lowNormal: 15, highNormal: 40, method: 'Urease GLDH' },
      { id: 'rft-creat', name: 'Serum Creatinine', unit: 'mg/dL', refRangeMale: '0.70 – 1.30', refRangeFemale: '0.60 – 1.10', lowNormal: 0.7, highNormal: 1.3, lowNormalFemale: 0.6, highNormalFemale: 1.1, method: 'Enzymatic / Jaffe' },
      { id: 'rft-egfr', name: 'eGFR (CKD-EPI)', unit: 'mL/min/1.73m²', refRangeMale: '> 90', refRangeFemale: '> 90', lowNormal: 90, highNormal: 200, method: 'Calculated' },
      { id: 'rft-ua', name: 'Serum Uric Acid', unit: 'mg/dL', refRangeMale: '3.5 – 7.2', refRangeFemale: '2.6 – 6.0', lowNormal: 3.5, highNormal: 7.2, lowNormalFemale: 2.6, highNormalFemale: 6.0, method: 'Uricase POD' },
      { id: 'rft-na', name: 'Sodium (Na+)', unit: 'mEq/L', refRangeMale: '136 – 145', refRangeFemale: '136 – 145', lowNormal: 136, highNormal: 145, method: 'ISE Direct' },
      { id: 'rft-k', name: 'Potassium (K+)', unit: 'mEq/L', refRangeMale: '3.5 – 5.1', refRangeFemale: '3.5 – 5.1', lowNormal: 3.5, highNormal: 5.1, method: 'ISE Direct' },
      { id: 'rft-cl', name: 'Chloride (Cl-)', unit: 'mEq/L', refRangeMale: '98 – 107', refRangeFemale: '98 – 107', lowNormal: 98, highNormal: 107, method: 'ISE Direct' },
      { id: 'rft-ca', name: 'Serum Calcium (Total)', unit: 'mg/dL', refRangeMale: '8.6 – 10.2', refRangeFemale: '8.6 – 10.2', lowNormal: 8.6, highNormal: 10.2, method: 'Arsenazo III' },
    ],
  },
  'LAB-CRP': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote:
      'Values < 6.0 mg/L indicate absence of significant acute inflammation. Levels > 10 mg/L warrant clinical correlation for bacterial infection or systemic inflammatory disease.',
    parameters: [
      { id: 'crp-val', name: 'C-Reactive Protein (Quantitative)', unit: 'mg/L', refRangeMale: '< 6.0', refRangeFemale: '< 6.0', lowNormal: 0, highNormal: 6.0, method: 'Immunoturbidimetry' },
    ],
  },
  'LAB-TROP': {
    specimenContainer: 'Lithium Heparin / SST Gel Tube',
    interpretationNote:
      'Sex-specific 99th percentile URL as per Cardiological Society of India (CSI) / ESC guidance. Serial testing at 0 & 1/3 hours recommended in suspected Acute Coronary Syndrome.',
    parameters: [
      { id: 'trop-val', name: 'High-Sensitive Troponin-I (hs-TnI)', unit: 'ng/L', refRangeMale: '< 34.2', refRangeFemale: '< 15.6', lowNormal: 0, highNormal: 34.2, lowNormalFemale: 0, highNormalFemale: 15.6, method: 'CLIA' },
    ],
  },
  'LAB-BCS': {
    specimenContainer: 'BACTEC Aerobic & Anaerobic Bottles',
    interpretationNote:
      'Final negative report issued after 5 days (120 hrs) of automated incubation with no bacterial or fungal growth.',
    parameters: [
      { id: 'bcs-gram', name: 'Gram Stain (Direct)', unit: '—', refRangeMale: 'No organisms seen', refRangeFemale: 'No organisms seen', method: 'Microscopy' },
      { id: 'bcs-res', name: 'Culture Result (72 hrs)', unit: '—', refRangeMale: 'No growth', refRangeFemale: 'No growth', method: 'BacT/ALERT Automated' },
      { id: 'bcs-org', name: 'Organism Isolated', unit: '—', refRangeMale: 'None', refRangeFemale: 'None', method: 'Biochemical / VITEK' },
      { id: 'bcs-abx', name: 'Antibiotic Sensitivity Pattern', unit: '—', refRangeMale: 'Not applicable', refRangeFemale: 'Not applicable', method: 'CLSI / Kirby-Bauer' },
    ],
  },
  'LAB-VITD': {
    specimenContainer: 'Plain / SST Gel Tube (Amber / Yellow Top)',
    interpretationNote:
      'ICMR / Endocrine Society of India classification: Deficient < 20 ng/mL · Insufficient 20–29.9 ng/mL · Sufficient 30–100 ng/mL · Potential Toxicity > 150 ng/mL.',
    parameters: [
      { id: 'vitd-val', name: '25-Hydroxy Vitamin D (Total)', unit: 'ng/mL', refRangeMale: '30.0 – 100.0', refRangeFemale: '30.0 – 100.0', lowNormal: 30, highNormal: 100, method: 'CLIA' },
    ],
  },
  'LAB-B12': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote:
      'Deficiency (< 200 pg/mL) is common in vegetarian Indian populations. Borderline values (150–200 pg/mL) may correlate with macrocytic anemia or neuropathy.',
    parameters: [
      { id: 'b12-val', name: 'Vitamin B12 (Cyanocobalamin)', unit: 'pg/mL', refRangeMale: '200 – 900', refRangeFemale: '200 – 900', lowNormal: 200, highNormal: 900, method: 'CLIA' },
    ],
  },
  'LAB-URI': {
    specimenContainer: 'Sterile Wide-Mouth Urine Container',
    interpretationNote:
      'Mid-stream early morning clean-catch urine specimen recommended for routine chemical & microscopic examination.',
    parameters: [
      { id: 'uri-col', name: 'Colour', unit: '—', refRangeMale: 'Pale Yellow', refRangeFemale: 'Pale Yellow', method: 'Visual' },
      { id: 'uri-app', name: 'Appearance', unit: '—', refRangeMale: 'Clear', refRangeFemale: 'Clear', method: 'Visual' },
      { id: 'uri-sg', name: 'Specific Gravity', unit: '—', refRangeMale: '1.005 – 1.030', refRangeFemale: '1.005 – 1.030', lowNormal: 1.005, highNormal: 1.03, method: 'Reflectance Strip' },
      { id: 'uri-ph', name: 'Reaction (pH)', unit: '—', refRangeMale: '5.0 – 8.0', refRangeFemale: '5.0 – 8.0', lowNormal: 5.0, highNormal: 8.0, method: 'Reflectance Strip' },
      { id: 'uri-pro', name: 'Protein (Albumin)', unit: '—', refRangeMale: 'Nil / Absent', refRangeFemale: 'Nil / Absent', method: 'Dipstick' },
      { id: 'uri-glu', name: 'Glucose (Sugar)', unit: '—', refRangeMale: 'Nil / Absent', refRangeFemale: 'Nil / Absent', method: 'Dipstick' },
      { id: 'uri-ket', name: 'Ketone Bodies', unit: '—', refRangeMale: 'Absent', refRangeFemale: 'Absent', method: 'Dipstick' },
      { id: 'uri-pus', name: 'Pus Cells (WBC)', unit: '/hpf', refRangeMale: '0 – 4', refRangeFemale: '0 – 5', lowNormal: 0, highNormal: 4, lowNormalFemale: 0, highNormalFemale: 5, method: 'Microscopy' },
      { id: 'uri-rbc', name: 'Red Blood Cells (RBC)', unit: '/hpf', refRangeMale: '0 – 2', refRangeFemale: '0 – 2', lowNormal: 0, highNormal: 2, method: 'Microscopy' },
      { id: 'uri-epi', name: 'Epithelial Cells', unit: '/hpf', refRangeMale: '0 – 2', refRangeFemale: '0 – 5', method: 'Microscopy' },
      { id: 'uri-cast', name: 'Casts & Crystals', unit: '—', refRangeMale: 'Nil', refRangeFemale: 'Nil', method: 'Microscopy' },
    ],
  },
  'LAB-FBS': {
    specimenContainer: 'Sodium Fluoride Vacutainer (Grey Top)',
    interpretationNote:
      'ICMR / RSSDI Diagnostic Criteria: Fasting ≥ 126 mg/dL or 2-hr PP ≥ 200 mg/dL confirms Diabetes Mellitus (repeat on a separate day if asymptomatic).',
    parameters: [
      { id: 'fbs-val', name: 'Fasting Plasma Glucose (FPG)', unit: 'mg/dL', refRangeMale: '70 – 99', refRangeFemale: '70 – 99', lowNormal: 70, highNormal: 99, method: 'GOD-POD / Hexokinase' },
      { id: 'ppbs-val', name: 'Post-Prandial Glucose (2-hr PPG)', unit: 'mg/dL', refRangeMale: '70 – 139', refRangeFemale: '70 – 139', lowNormal: 70, highNormal: 139, method: 'GOD-POD / Hexokinase' },
    ],
  },
  'LAB-DDIM': {
    specimenContainer: 'Sodium Citrate Vacutainer (Light Blue Top)',
    interpretationNote:
      'Values < 500 ng/mL FEU have a high negative predictive value for ruling out DVT / Pulmonary Embolism in low-to-intermediate clinical probability patients.',
    parameters: [
      { id: 'ddim-val', name: 'D-Dimer (Quantitative FEU)', unit: 'ng/mL FEU', refRangeMale: '< 500', refRangeFemale: '< 500', lowNormal: 0, highNormal: 500, method: 'Latex Immunoturbidimetry' },
    ],
  },
  ...ICMR_EXTRA_TEMPLATES,
};

export function attachDefaultIndianTemplate(test: LabTestMaster): LabTestMaster {
  const tpl = INDIAN_LAB_TEMPLATES[test.code];
  if (!tpl) {
    return {
      ...test,
      specimenContainer: test.specimenContainer ?? 'Standard Diagnostic Container',
      parameters: test.parameters?.length ? test.parameters : [],
      interpretationNote: test.interpretationNote ?? '',
    };
  }
  return {
    ...test,
    specimenContainer: test.specimenContainer ?? tpl.specimenContainer,
    parameters: test.parameters?.length ? test.parameters : tpl.parameters,
    interpretationNote: test.interpretationNote ?? tpl.interpretationNote,
  };
}

export function evaluateResultFlag(
  rawValue: string,
  low?: number,
  high?: number
): ResultFlag {
  const trimmed = rawValue.trim();
  if (!trimmed) return 'Pending';
  const num = Number(trimmed);
  if (Number.isFinite(num) && (low !== undefined || high !== undefined)) {
    if (low !== undefined && num < low) return 'Low';
    if (high !== undefined && num > high) return 'High';
    return 'Normal';
  }
  const lower = trimmed.toLowerCase();
  if (['nil', 'absent', 'negative', 'no growth', 'none', 'normal', 'clear', 'pale yellow', 'no organisms seen'].some((w) => lower.includes(w))) {
    return 'Normal';
  }
  if (['positive', 'reactive', 'present', 'detected', 'trace', '+', 'cloudy', 'turbid'].some((w) => lower.includes(w))) {
    return 'Abnormal';
  }
  return 'Normal';
}

export function buildResultsForTest(
  test: LabTestMaster,
  sex: 'Male' | 'Female' | 'Other',
  presetValues?: Record<string, string>
): LabReportResultItem[] {
  const enriched = attachDefaultIndianTemplate(test);
  const params = enriched.parameters?.length
    ? enriched.parameters
    : [
        {
          id: `${test.code.toLowerCase()}-res`,
          name: `${test.name} Result`,
          unit: '—',
          refRangeMale: 'See report note',
          refRangeFemale: 'See report note',
          method: 'Standard Assay',
        },
      ];

  return params.map((p) => {
    const isFemale = sex === 'Female';
    const refRange = isFemale ? p.refRangeFemale : p.refRangeMale;
    const low = isFemale && p.lowNormalFemale !== undefined ? p.lowNormalFemale : p.lowNormal;
    const high = isFemale && p.highNormalFemale !== undefined ? p.highNormalFemale : p.highNormal;
    const value = presetValues?.[p.id] ?? '';
    return {
      paramId: p.id,
      name: p.name,
      value,
      unit: p.unit,
      refRange,
      lowNormal: low,
      highNormal: high,
      flag: evaluateResultFlag(value, low, high),
      method: p.method,
    };
  });
}

export function createInitialLabReports(tests: LabTestMaster[]): LabReport[] {
  const byCode = (code: string) => tests.find((t) => t.code === code);
  const makeSection = (code: string, values: Record<string, string>, sex: 'Male' | 'Female' | 'Other') => {
    const master = byCode(code);
    if (!master) return null;
    const enriched = attachDefaultIndianTemplate(master);
    return {
      testCode: master.code,
      testName: master.name,
      section: master.section,
      sampleType: master.sampleType,
      results: buildResultsForTest(enriched, sex, values),
      interpretationNote: enriched.interpretationNote,
    };
  };

  return [
    {
      id: 'rpt-1',
      reportNo: 'RPT-26143',
      billId: 'bill-1',
      billNo: 'GMH-LB-26143',
      sampleId: 'SMP-26143',
      uhid: 'UHID-10483',
      patientName: 'Sundararajan Perumal',
      age: 58,
      sex: 'Male',
      phone: '98427 44120',
      referredDoctor: 'Dr. K. Raghavan',
      referredDept: 'Cardiology',
      sampleCollectedAt: '28 Dec 2026, 04:30 PM',
      reportedAt: '28 Dec 2026, 07:15 PM',
      status: 'Verified',
      verifiedBy: 'Dr. S. Padmavathi, MD (Pathology)',
      remarks: 'Borderline elevated LDL-C and HbA1c consistent with pre-existing diabetes risk. Suggest cardiology review.',
      tests: [
        makeSection('LAB-CBC', {
          'cbc-hb': '13.8',
          'cbc-rbc': '4.82',
          'cbc-pcv': '42.4',
          'cbc-mcv': '88.0',
          'cbc-mch': '28.6',
          'cbc-mchc': '32.5',
          'cbc-tlc': '7400',
          'cbc-neut': '62',
          'cbc-lymp': '29',
          'cbc-eosi': '3',
          'cbc-mono': '5',
          'cbc-baso': '1',
          'cbc-plt': '2.45',
          'cbc-esr': '12',
        }, 'Male'),
        makeSection('LAB-LIP', {
          'lip-tc': '218',
          'lip-tg': '164',
          'lip-hdl': '38',
          'lip-ldl': '147',
          'lip-vldl': '33',
          'lip-nonhdl': '180',
          'lip-ratio': '5.7',
        }, 'Male'),
        makeSection('LAB-HBA1C', {
          'hba1c-val': '6.8',
          'hba1c-eag': '148',
        }, 'Male'),
        makeSection('LAB-TFT', {
          'tft-tsh': '2.42',
          'tft-t3': '1.28',
          'tft-t4': '8.90',
          'tft-ft3': '3.10',
          'tft-ft4': '1.24',
        }, 'Male'),
      ].filter(Boolean) as LabReport['tests'],
    },
    {
      id: 'rpt-2',
      reportNo: 'RPT-9038',
      billId: 'bill-6',
      billNo: 'GMH-LB-9038',
      sampleId: 'SMP-9038',
      uhid: 'UHID-10474',
      patientName: 'Karthikeyan N.',
      age: 41,
      sex: 'Male',
      phone: '94420 55821',
      referredDoctor: 'Dr. A. Venkatesh',
      referredDept: 'Gastroenterology',
      sampleCollectedAt: '27 Dec 2026, 11:15 AM',
      reportedAt: '27 Dec 2026, 02:40 PM',
      status: 'Verified',
      verifiedBy: 'Dr. A. Venkatesh, MD (Biochemistry)',
      remarks: 'Mildly raised transaminases (SGOT/SGPT). Repeat LFT in 4 weeks with lifestyle correlation.',
      tests: [
        makeSection('LAB-LFT', {
          'lft-tbil': '0.9',
          'lft-dbil': '0.2',
          'lft-ibil': '0.7',
          'lft-sgot': '56',
          'lft-sgpt': '68',
          'lft-alp': '92',
          'lft-tp': '7.2',
          'lft-alb': '4.3',
          'lft-glob': '2.9',
          'lft-ag': '1.5',
        }, 'Male'),
        makeSection('LAB-RFT', {
          'rft-urea': '28',
          'rft-creat': '0.94',
          'rft-egfr': '98',
          'rft-ua': '5.8',
          'rft-na': '140',
          'rft-k': '4.2',
          'rft-cl': '102',
          'rft-ca': '9.4',
        }, 'Male'),
      ].filter(Boolean) as LabReport['tests'],
    },
    {
      id: 'rpt-3',
      reportNo: 'RPT-9037',
      billId: 'bill-7',
      billNo: 'GMH-LB-9037',
      sampleId: 'SMP-9037',
      uhid: 'UHID-10468',
      patientName: 'Priyadharshini K.',
      age: 32,
      sex: 'Female',
      phone: '98431 71209',
      referredDoctor: 'Dr. P. Nandini',
      referredDept: 'Obstetrics & Gynecology',
      sampleCollectedAt: '26 Dec 2026, 09:50 AM',
      reportedAt: '26 Dec 2026, 04:10 PM',
      status: 'Verified',
      verifiedBy: 'Dr. P. Nandini, MD (Microbiology/Serology)',
      remarks: 'Vitamin D deficiency (< 20 ng/mL) and low-normal Vitamin B12 noted. Recommend physician consultation.',
      tests: [
        makeSection('LAB-VITD', { 'vitd-val': '14.2' }, 'Female'),
        makeSection('LAB-B12', { 'b12-val': '186' }, 'Female'),
      ].filter(Boolean) as LabReport['tests'],
    },
  ];
}
