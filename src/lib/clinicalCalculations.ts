import type { LabReport, LabReportTestSection } from '../types/lab';
import { evaluateResultFlag } from '../data/indianLabTemplates';

export interface AutoCalcMeta {
  /** paramId -> short formula badge label */
  formulas: Record<string, string>;
  /** sectionIndex -> live warnings or derived summaries (e.g. TG >= 400 warning, DLC sum, eGFR stage) */
  notes: Record<number, { type: 'info' | 'warning' | 'success'; text: string }[]>;
}

function parsePositiveNum(raw?: string): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function roundTo(val: number, decimals: number): string {
  if (!Number.isFinite(val)) return '';
  const factor = 10 ** decimals;
  return String(Math.round(val * factor) / factor);
}

/**
 * 2021 CKD-EPI Race-Free Creatinine eGFR formula (mL/min/1.73m²).
 * Reference: Inker LA et al., N Engl J Med 2021; KDIGO 2024 / Indian Society of Nephrology.
 */
export function calculateCkdEpi2021Egfr(
  creatinineMgDl: number,
  ageYears: number,
  sex: 'Male' | 'Female' | 'Other'
): number | null {
  if (!(creatinineMgDl > 0) || !(ageYears >= 18) || ageYears > 120) return null;
  const isFemale = sex === 'Female';
  const kappa = isFemale ? 0.7 : 0.9;
  const alpha = isFemale ? -0.241 : -0.302;
  const sexFactor = isFemale ? 1.012 : 1.0;

  const ratio = creatinineMgDl / kappa;
  const minPart = Math.min(ratio, 1) ** alpha;
  const maxPart = Math.max(ratio, 1) ** -1.2;
  const egfr = 142 * minPart * maxPart * 0.9938 ** ageYears * sexFactor;
  return Math.round(egfr * 10) / 10;
}

export function getCkdStageLabel(egfr: number): string {
  if (egfr >= 90) return 'G1 (Normal / High: ≥90)';
  if (egfr >= 60) return 'G2 (Mildly Decreased: 60–89)';
  if (egfr >= 45) return 'G3a (Mild–Moderate Decrease: 45–59)';
  if (egfr >= 30) return 'G3b (Moderate–Severe Decrease: 30–44)';
  if (egfr >= 15) return 'G4 (Severely Decreased: 15–29)';
  return 'G5 (Kidney Failure: <15)';
}

/**
 * Static map of formula hints for parameter IDs so the editor can mark calculated rows immediately.
 */
export const CALCULATED_PARAM_FORMULAS: Record<string, string> = {
  // Lipid Profile
  'lip-vldl': 'TG ÷ 5',
  'lip-ldl': 'TC − HDL − TG/5',
  'lip-nonhdl': 'TC − HDL',
  'lip-ratio': 'TC ÷ HDL',
  // RFT
  'rft-egfr': 'CKD-EPI 2021',
  // HbA1c
  'hba1c-eag': '(28.7 × HbA1c) − 46.7',
  // LFT
  'lft-ibil': 'Total − Direct Bilirubin',
  'lft-glob': 'Total Protein − Albumin',
  'lft-ag': 'Albumin ÷ Globulin',
  // CBC indices
  'cbc-mcv': '(PCV ÷ RBC) × 10',
  'cbc-mch': '(Hb ÷ RBC) × 10',
  'cbc-mchc': '(Hb ÷ PCV) × 100',
  // Iron studies
  'fe-tsat': '(Iron ÷ TIBC) × 100',
  // PT / INR
  'pt-inr': '(Test ÷ Control)^ISI',
};

function setCalculatedParam(
  sec: LabReportTestSection,
  paramId: string,
  newValue: string
) {
  const target = sec.results.find((r) => r.paramId === paramId);
  if (!target) return;
  target.value = newValue;
  target.flag = evaluateResultFlag(newValue, target.lowNormal, target.highNormal);
}

function getParamVal(sec: LabReportTestSection, paramId: string): number | null {
  const target = sec.results.find((r) => r.paramId === paramId);
  return parsePositiveNum(target?.value);
}

/**
 * Applies automatic clinical calculations on a cloned LabReport draft.
 * Pass `editedParamId` when a user edits a specific field so manual overrides
 * on derived fields (like Direct LDL or analyzer-measured MCV) stay respected.
 */
export function applyReportAutoCalculations(
  report: LabReport,
  editedParamId?: string
): { report: LabReport; calculatedIds: string[] } {
  const calculatedIds: string[] = [];

  for (const sec of report.tests) {
    const code = sec.testCode.toUpperCase();

    // 1. LIPID PROFILE (Friedewald & Non-HDL / TC:HDL Ratio)
    if (code === 'LAB-LIP') {
      const tc = getParamVal(sec, 'lip-tc');
      const tg = getParamVal(sec, 'lip-tg');
      const hdl = getParamVal(sec, 'lip-hdl');

      if (tc !== null && hdl !== null && hdl >= 0 && editedParamId !== 'lip-nonhdl') {
        const nonHdl = tc - hdl;
        if (nonHdl >= 0) {
          setCalculatedParam(sec, 'lip-nonhdl', roundTo(nonHdl, 0));
          calculatedIds.push('lip-nonhdl');
        }
      }

      if (tc !== null && hdl !== null && hdl > 0 && editedParamId !== 'lip-ratio') {
        setCalculatedParam(sec, 'lip-ratio', roundTo(tc / hdl, 2));
        calculatedIds.push('lip-ratio');
      }

      if (tg !== null && tg >= 0 && tg < 400) {
        const vldl = tg / 5;
        if (editedParamId !== 'lip-vldl') {
          setCalculatedParam(sec, 'lip-vldl', roundTo(vldl, 1));
          calculatedIds.push('lip-vldl');
        }
        if (tc !== null && hdl !== null && editedParamId !== 'lip-ldl') {
          const ldl = tc - hdl - vldl;
          if (ldl >= 0) {
            setCalculatedParam(sec, 'lip-ldl', roundTo(ldl, 0));
            calculatedIds.push('lip-ldl');
          }
        }
      } else if (tg !== null && tg >= 400 && (editedParamId === 'lip-tg' || editedParamId === 'lip-tc' || editedParamId === 'lip-hdl')) {
        // Friedewald equation invalid at TG >= 400 mg/dL — clear calculated LDL/VLDL so lab enters Direct LDL
        setCalculatedParam(sec, 'lip-vldl', '');
        setCalculatedParam(sec, 'lip-ldl', '');
      }
    }

    // 2. RENAL FUNCTION TEST (eGFR via CKD-EPI 2021 Race-Free Equation)
    if (code === 'LAB-RFT' && editedParamId !== 'rft-egfr') {
      const creat = getParamVal(sec, 'rft-creat');
      if (creat !== null && creat > 0) {
        const egfr = calculateCkdEpi2021Egfr(creat, report.age, report.sex);
        if (egfr !== null) {
          setCalculatedParam(sec, 'rft-egfr', roundTo(egfr, 0));
          calculatedIds.push('rft-egfr');
        }
      } else if (editedParamId === 'rft-creat') {
        setCalculatedParam(sec, 'rft-egfr', '');
      }
    }

    // 3. HbA1c -> Estimated Average Glucose (eAG, ADAG formula)
    if (code === 'LAB-HBA1C' && editedParamId !== 'hba1c-eag') {
      const hba1c = getParamVal(sec, 'hba1c-val');
      if (hba1c !== null && hba1c >= 3 && hba1c <= 22) {
        const eag = 28.7 * hba1c - 46.7;
        setCalculatedParam(sec, 'hba1c-eag', roundTo(Math.max(0, eag), 0));
        calculatedIds.push('hba1c-eag');
      } else if (editedParamId === 'hba1c-val') {
        setCalculatedParam(sec, 'hba1c-eag', '');
      }
    }

    // 4. LIVER FUNCTION TEST (Indirect Bilirubin, Globulin, A/G Ratio)
    if (code === 'LAB-LFT') {
      const tbil = getParamVal(sec, 'lft-tbil');
      const dbil = getParamVal(sec, 'lft-dbil');
      if (tbil !== null && dbil !== null && editedParamId !== 'lft-ibil') {
        const ibil = Math.max(0, tbil - dbil);
        setCalculatedParam(sec, 'lft-ibil', roundTo(ibil, 2));
        calculatedIds.push('lft-ibil');
      }

      const tp = getParamVal(sec, 'lft-tp');
      const alb = getParamVal(sec, 'lft-alb');
      if (tp !== null && alb !== null && tp >= alb) {
        const glob = tp - alb;
        if (editedParamId !== 'lft-glob') {
          setCalculatedParam(sec, 'lft-glob', roundTo(glob, 2));
          calculatedIds.push('lft-glob');
        }
        if (glob > 0 && editedParamId !== 'lft-ag') {
          setCalculatedParam(sec, 'lft-ag', roundTo(alb / glob, 2));
          calculatedIds.push('lft-ag');
        }
      }
    }

    // 5. CBC RED CELL INDICES (MCV, MCH, MCHC) — only recompute when Hb/RBC/PCV edited (or blank)
    if (code === 'LAB-CBC') {
      const hb = getParamVal(sec, 'cbc-hb');
      const rbc = getParamVal(sec, 'cbc-rbc');
      const pcv = getParamVal(sec, 'cbc-pcv');
      const triggerIndices =
        !editedParamId || editedParamId === 'cbc-hb' || editedParamId === 'cbc-rbc' || editedParamId === 'cbc-pcv';

      if (triggerIndices) {
        if (pcv !== null && rbc !== null && rbc > 0) {
          setCalculatedParam(sec, 'cbc-mcv', roundTo((pcv / rbc) * 10, 1));
          calculatedIds.push('cbc-mcv');
        }
        if (hb !== null && rbc !== null && rbc > 0) {
          setCalculatedParam(sec, 'cbc-mch', roundTo((hb / rbc) * 10, 1));
          calculatedIds.push('cbc-mch');
        }
        if (hb !== null && pcv !== null && pcv > 0) {
          setCalculatedParam(sec, 'cbc-mchc', roundTo((hb / pcv) * 100, 1));
          calculatedIds.push('cbc-mchc');
        }
      }
    }

    // 6. IRON STUDIES (Transferrin Saturation %)
    if (code === 'LAB-IRON' && editedParamId !== 'fe-tsat') {
      const iron = getParamVal(sec, 'fe-iron');
      const tibc = getParamVal(sec, 'fe-tibc');
      if (iron !== null && tibc !== null && tibc > 0) {
        setCalculatedParam(sec, 'fe-tsat', roundTo((iron / tibc) * 100, 1));
        calculatedIds.push('fe-tsat');
      }
    }

    // 7. PROTHROMBIN TIME -> INR (assuming standard ISI = 1.0 unless overridden)
    if (code === 'LAB-PT' && editedParamId !== 'pt-inr') {
      const ptTest = getParamVal(sec, 'pt-test');
      const ptCtrl = getParamVal(sec, 'pt-ctrl');
      if (ptTest !== null && ptCtrl !== null && ptCtrl > 0) {
        setCalculatedParam(sec, 'pt-inr', roundTo(ptTest / ptCtrl, 2));
        calculatedIds.push('pt-inr');
      }
    }
  }

  return { report, calculatedIds: Array.from(new Set(calculatedIds)) };
}

/**
 * Computes live clinical helper notes / warnings for a lab report draft
 * (e.g., Friedewald TG >= 400 alert, CKD stage, DLC total %, HbA1c status, Corrected Calcium).
 */
export function getReportCalculationNotes(report: LabReport): AutoCalcMeta {
  const notes: AutoCalcMeta['notes'] = {};

  // Look up serum albumin across panels (e.g. for Corrected Calcium)
  let sharedAlbumin: number | null = null;
  for (const s of report.tests) {
    const alb = getParamVal(s, 'lft-alb');
    if (alb !== null) {
      sharedAlbumin = alb;
      break;
    }
  }

  report.tests.forEach((sec, idx) => {
    const list: { type: 'info' | 'warning' | 'success'; text: string }[] = [];
    const code = sec.testCode.toUpperCase();

    if (code === 'LAB-LIP') {
      const tg = getParamVal(sec, 'lip-tg');
      if (tg !== null && tg >= 400) {
        list.push({
          type: 'warning',
          text: `Triglycerides ≥ 400 mg/dL (${tg}): Friedewald LDL/VLDL calculation is invalid. Please measure and enter Direct LDL Cholesterol.`,
        });
      } else {
        list.push({
          type: 'info',
          text: 'Auto-calculated: VLDL (TG÷5), LDL (Friedewald), Non-HDL (TC−HDL), and TC/HDL Ratio.',
        });
      }
    }

    if (code === 'LAB-RFT') {
      const egfr = getParamVal(sec, 'rft-egfr');
      if (report.age < 18) {
        list.push({
          type: 'warning',
          text: 'CKD-EPI 2021 is validated for adults (≥ 18 years). Use pediatric Schwartz formula for patients under 18.',
        });
      } else if (egfr !== null) {
        list.push({
          type: egfr < 60 ? 'warning' : 'success',
          text: `Auto-calculated eGFR (CKD-EPI 2021 race-free, ${report.age}Y/${report.sex}): ${egfr} mL/min/1.73m² — ${getCkdStageLabel(egfr)}.`,
        });
      } else {
        list.push({
          type: 'info',
          text: 'Enter Serum Creatinine to auto-calculate eGFR using the CKD-EPI 2021 race-free equation (uses patient Age & Sex).',
        });
      }
      const urea = getParamVal(sec, 'rft-urea');
      if (urea !== null && urea > 0) {
        list.push({
          type: 'info',
          text: `Derived BUN ≈ ${roundTo(urea / 2.14, 1)} mg/dL (Blood Urea ÷ 2.14).`,
        });
      }
    }

    if (code === 'LAB-HBA1C') {
      const hba1c = getParamVal(sec, 'hba1c-val');
      if (hba1c !== null) {
        const cat =
          hba1c >= 6.5 ? 'Diabetes Mellitus range (≥ 6.5%)' : hba1c >= 5.7 ? 'Pre-Diabetes range (5.7–6.4%)' : 'Normal range (< 5.7%)';
        list.push({
          type: hba1c >= 6.5 ? 'warning' : hba1c >= 5.7 ? 'info' : 'success',
          text: `ICMR / RSSDI Category: ${cat}. eAG auto-calculated via ADAG equation.`,
        });
      }
    }

    if (code === 'LAB-LFT') {
      const sgot = getParamVal(sec, 'lft-sgot');
      const sgpt = getParamVal(sec, 'lft-sgpt');
      if (sgot !== null && sgpt !== null && sgpt > 0) {
        list.push({
          type: 'info',
          text: `De Ritis Ratio (AST/ALT): ${roundTo(sgot / sgpt, 2)}. Indirect Bilirubin, Globulin, and A/G Ratio auto-calculate.`,
        });
      }
    }

    if (code === 'LAB-CBC') {
      const dlcIds = ['cbc-neut', 'cbc-lymp', 'cbc-eosi', 'cbc-mono', 'cbc-baso'];
      const vals = dlcIds.map((id) => getParamVal(sec, id));
      if (vals.some((v) => v !== null)) {
        const sum = vals.reduce<number>((acc, v) => acc + (v ?? 0), 0);
        const rounded = Math.round(sum * 10) / 10;
        list.push({
          type: Math.abs(rounded - 100) <= 0.5 ? 'success' : 'warning',
          text: `Differential Count (DLC) Total: ${rounded}%${Math.abs(rounded - 100) > 0.5 ? ' (should equal 100%)' : ' ✓'}`,
        });
      }
      const hb = getParamVal(sec, 'cbc-hb');
      const pcv = getParamVal(sec, 'cbc-pcv');
      if (hb !== null && pcv !== null && Math.abs(pcv - hb * 3) > 4.5) {
        list.push({
          type: 'warning',
          text: `Rule of 3 check: PCV (${pcv}%) differs from 3×Hb (${roundTo(hb * 3, 1)}%). Verify RBC indices/analyzer calibration.`,
        });
      }
    }

    if (code === 'LAB-CA') {
      const ca = getParamVal(sec, 'ca-tot');
      if (ca !== null && sharedAlbumin !== null && sharedAlbumin < 4.0) {
        const correctedCa = ca + 0.8 * (4.0 - sharedAlbumin);
        list.push({
          type: 'info',
          text: `Albumin-Corrected Calcium (Payne formula, Alb ${sharedAlbumin} g/dL): ${roundTo(correctedCa, 2)} mg/dL.`,
        });
      }
    }

    if (list.length > 0) notes[idx] = list;
  });

  return { formulas: CALCULATED_PARAM_FORMULAS, notes };
}
