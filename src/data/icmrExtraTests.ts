import type { LabTestMaster } from '../types/lab';
import type { IndianTestTemplate } from './indianLabTemplates';

/**
 * Extended ICMR / NABL / Indian Society consensus diagnostic test catalog.
 * Merged seamlessly with the core 14 tests in seedData.ts and indianLabTemplates.ts.
 */
export const ICMR_EXTRA_TESTS: LabTestMaster[] = [
  // Hematology & Coagulation
  { id: 't-15', code: 'LAB-ESR', name: 'ESR (Westergren)', section: 'Hematology', sampleType: 'Whole Blood (EDTA / Citrate)', tat: '1.5 hrs', opRate: 150, ipRate: 180, gstPercent: 0, active: true },
  { id: 't-16', code: 'LAB-BG', name: 'Blood Group & Rh Typing', section: 'Hematology', sampleType: 'Whole Blood (EDTA)', tat: '1 hr', opRate: 200, ipRate: 240, gstPercent: 0, active: true },
  { id: 't-17', code: 'LAB-PS', name: 'Peripheral Blood Smear (PBS)', section: 'Hematology', sampleType: 'Whole Blood (EDTA)', tat: '3 hrs', opRate: 300, ipRate: 350, gstPercent: 0, active: true },
  { id: 't-18', code: 'LAB-RETIC', name: 'Reticulocyte Count', section: 'Hematology', sampleType: 'Whole Blood (EDTA)', tat: '2 hrs', opRate: 250, ipRate: 300, gstPercent: 0, active: true },
  { id: 't-19', code: 'LAB-PT', name: 'Prothrombin Time (PT / INR)', section: 'Hematology', sampleType: 'Citrated Plasma', tat: '1.5 hrs', opRate: 320, ipRate: 380, gstPercent: 0, active: true },
  { id: 't-20', code: 'LAB-APTT', name: 'APTT (Activated Partial Thromboplastin Time)', section: 'Hematology', sampleType: 'Citrated Plasma', tat: '1.5 hrs', opRate: 380, ipRate: 440, gstPercent: 0, active: true },
  { id: 't-21', code: 'LAB-BTCT', name: 'Bleeding Time & Clotting Time (BT / CT)', section: 'Hematology', sampleType: 'Capillary Blood', tat: '45 mins', opRate: 160, ipRate: 200, gstPercent: 0, active: true },

  // Biochemistry, Diabetes & Metabolic
  { id: 't-22', code: 'LAB-RBS', name: 'Random Blood Sugar (RBS)', section: 'Biochemistry', sampleType: 'Fluoride Plasma', tat: '45 mins', opRate: 120, ipRate: 150, gstPercent: 0, active: true },
  { id: 't-23', code: 'LAB-OGTT', name: 'Oral Glucose Tolerance Test (75g OGTT)', section: 'Biochemistry', sampleType: 'Fluoride Plasma', tat: '3 hrs', opRate: 420, ipRate: 480, gstPercent: 0, active: true },
  { id: 't-24', code: 'LAB-ELEC', name: 'Serum Electrolytes (Na, K, Cl)', section: 'Biochemistry', sampleType: 'Serum', tat: '1.5 hrs', opRate: 480, ipRate: 560, gstPercent: 0, active: true },
  { id: 't-25', code: 'LAB-UA', name: 'Serum Uric Acid', section: 'Biochemistry', sampleType: 'Serum', tat: '2 hrs', opRate: 260, ipRate: 300, gstPercent: 0, active: true },
  { id: 't-26', code: 'LAB-CA', name: 'Serum Calcium (Total & Ionized)', section: 'Biochemistry', sampleType: 'Serum', tat: '2 hrs', opRate: 350, ipRate: 420, gstPercent: 0, active: true },
  { id: 't-27', code: 'LAB-MG', name: 'Serum Magnesium & Phosphorus', section: 'Biochemistry', sampleType: 'Serum', tat: '2 hrs', opRate: 480, ipRate: 550, gstPercent: 0, active: true },
  { id: 't-28', code: 'LAB-AMY', name: 'Serum Amylase & Lipase', section: 'Biochemistry', sampleType: 'Serum', tat: '2 hrs', opRate: 850, ipRate: 980, gstPercent: 0, active: true },
  { id: 't-29', code: 'LAB-IRON', name: 'Iron Studies (Iron, TIBC, Ferritin)', section: 'Biochemistry', sampleType: 'Serum', tat: '4 hrs', opRate: 1100, ipRate: 1280, gstPercent: 0, active: true },
  { id: 't-30', code: 'LAB-GGT', name: 'Gamma-Glutamyl Transferase (GGT)', section: 'Biochemistry', sampleType: 'Serum', tat: '2 hrs', opRate: 320, ipRate: 380, gstPercent: 0, active: true },
  { id: 't-31', code: 'LAB-LDH', name: 'Lactate Dehydrogenase (LDH)', section: 'Biochemistry', sampleType: 'Serum', tat: '2 hrs', opRate: 420, ipRate: 490, gstPercent: 0, active: true },
  { id: 't-32', code: 'LAB-ALBCR', name: 'Urine Microalbumin / ACR', section: 'Biochemistry', sampleType: 'Random Urine', tat: '3 hrs', opRate: 550, ipRate: 640, gstPercent: 0, active: true },

  // Cardiac Markers
  { id: 't-33', code: 'LAB-CKMB', name: 'CK-MB & Total CPK', section: 'Biochemistry', sampleType: 'Serum', tat: '1.5 hrs', opRate: 680, ipRate: 780, gstPercent: 0, active: true },
  { id: 't-34', code: 'LAB-BNP', name: 'NT-proBNP (Cardiac Failure Marker)', section: 'Biochemistry', sampleType: 'EDTA Plasma / Serum', tat: '3 hrs', opRate: 2200, ipRate: 2500, gstPercent: 0, active: true },
  { id: 't-35', code: 'LAB-HSCRP', name: 'hs-CRP (High Sensitivity Cardiac)', section: 'Serology', sampleType: 'Serum', tat: '3 hrs', opRate: 650, ipRate: 750, gstPercent: 0, active: true },

  // Immunology & Autoimmune Serology
  { id: 't-36', code: 'LAB-RA', name: 'Rheumatoid Factor (RF / RA Quantitative)', section: 'Serology', sampleType: 'Serum', tat: '2 hrs', opRate: 450, ipRate: 520, gstPercent: 0, active: true },
  { id: 't-37', code: 'LAB-ASO', name: 'ASO Titre (Anti-Streptolysin O)', section: 'Serology', sampleType: 'Serum', tat: '2 hrs', opRate: 420, ipRate: 490, gstPercent: 0, active: true },
  { id: 't-38', code: 'LAB-ANA', name: 'ANA Screen (Antinuclear Antibody)', section: 'Serology', sampleType: 'Serum', tat: '12 hrs', opRate: 1200, ipRate: 1400, gstPercent: 0, active: true },
  { id: 't-39', code: 'LAB-ANTI-CCP', name: 'Anti-CCP Antibody', section: 'Serology', sampleType: 'Serum', tat: '12 hrs', opRate: 1450, ipRate: 1650, gstPercent: 0, active: true },
  { id: 't-40', code: 'LAB-IGE', name: 'Total IgE', section: 'Serology', sampleType: 'Serum', tat: '6 hrs', opRate: 780, ipRate: 880, gstPercent: 0, active: true },

  // Infectious Diseases (ICMR Fever / Screening Panel)
  { id: 't-41', code: 'LAB-DENG', name: 'Dengue Panel (NS1 Ag, IgM, IgG)', section: 'Serology', sampleType: 'Serum', tat: '2 hrs', opRate: 950, ipRate: 1100, gstPercent: 0, active: true },
  { id: 't-42', code: 'LAB-MAL', name: 'Malaria Parasite (Smear & Rapid Antigen)', section: 'Clinical Pathology', sampleType: 'Whole Blood (EDTA)', tat: '1 hr', opRate: 350, ipRate: 420, gstPercent: 0, active: true },
  { id: 't-43', code: 'LAB-WIDAL', name: 'Widal Test & Typhi Dot IgM', section: 'Serology', sampleType: 'Serum', tat: '2 hrs', opRate: 380, ipRate: 450, gstPercent: 0, active: true },
  { id: 't-44', code: 'LAB-HIV', name: 'HIV I & II Screening (4th Gen)', section: 'Serology', sampleType: 'Serum', tat: '2 hrs', opRate: 450, ipRate: 520, gstPercent: 0, active: true },
  { id: 't-45', code: 'LAB-HBSAG', name: 'HBsAg (Hepatitis B Surface Antigen)', section: 'Serology', sampleType: 'Serum', tat: '2 hrs', opRate: 380, ipRate: 450, gstPercent: 0, active: true },
  { id: 't-46', code: 'LAB-HCV', name: 'Anti-HCV (Hepatitis C Antibody)', section: 'Serology', sampleType: 'Serum', tat: '2 hrs', opRate: 620, ipRate: 720, gstPercent: 0, active: true },
  { id: 't-47', code: 'LAB-VDRL', name: 'VDRL / RPR (Syphilis Screen)', section: 'Serology', sampleType: 'Serum', tat: '2 hrs', opRate: 280, ipRate: 340, gstPercent: 0, active: true },
  { id: 't-48', code: 'LAB-UCULT', name: 'Urine Culture & Sensitivity', section: 'Microbiology', sampleType: 'Mid-Stream Sterile Urine', tat: '48 hrs', opRate: 650, ipRate: 780, gstPercent: 0, active: true },
  { id: 't-49', code: 'LAB-SPUTUM', name: 'Sputum AFB (Ziehl-Neelsen) & Routine', section: 'Microbiology', sampleType: 'Sputum', tat: '24 hrs', opRate: 350, ipRate: 420, gstPercent: 0, active: true },

  // Hormones, Fertility & Tumor Markers
  { id: 't-50', code: 'LAB-BHCG', name: 'Beta-hCG (Quantitative)', section: 'Serology', sampleType: 'Serum', tat: '3 hrs', opRate: 680, ipRate: 780, gstPercent: 0, active: true },
  { id: 't-51', code: 'LAB-PRL', name: 'Serum Prolactin', section: 'Serology', sampleType: 'Serum', tat: '4 hrs', opRate: 580, ipRate: 680, gstPercent: 0, active: true },
  { id: 't-52', code: 'LAB-FSHLH', name: 'FSH & LH Panel', section: 'Serology', sampleType: 'Serum', tat: '4 hrs', opRate: 920, ipRate: 1080, gstPercent: 0, active: true },
  { id: 't-53', code: 'LAB-PSA', name: 'PSA (Prostate Specific Antigen - Total)', section: 'Serology', sampleType: 'Serum', tat: '4 hrs', opRate: 780, ipRate: 900, gstPercent: 0, active: true },
  { id: 't-54', code: 'LAB-FOLATE', name: 'Serum Folate (Folic Acid)', section: 'Serology', sampleType: 'Serum', tat: '6 hrs', opRate: 850, ipRate: 980, gstPercent: 0, active: true },
  { id: 't-55', code: 'LAB-STOOL', name: 'Stool Routine & Microscopy', section: 'Clinical Pathology', sampleType: 'Fresh Stool', tat: '2 hrs', opRate: 220, ipRate: 260, gstPercent: 0, active: true },
  { id: 't-56', code: 'LAB-SEMEN', name: 'Semen Analysis (WHO 6th Ed / ICMR)', section: 'Clinical Pathology', sampleType: 'Semen (Lab Collection)', tat: '2 hrs', opRate: 550, ipRate: 640, gstPercent: 0, active: true },
];

export const ICMR_EXTRA_TEMPLATES: Record<string, IndianTestTemplate> = {
  'LAB-ESR': {
    specimenContainer: 'Black-Top Sodium Citrate / EDTA Tube',
    interpretationNote: 'Westergren method per ICMR hematology guidance. Non-specific marker of inflammation; interpret alongside CBC and CRP.',
    parameters: [
      { id: 'esr-1hr', name: 'ESR (1st Hour)', unit: 'mm/hr', refRangeMale: '0 – 15', refRangeFemale: '0 – 20', lowNormal: 0, highNormal: 15, lowNormalFemale: 0, highNormalFemale: 20, method: 'Westergren' },
    ],
  },
  'LAB-BG': {
    specimenContainer: 'EDTA Vacutainer (Purple Top)',
    interpretationNote: 'Forward and reverse grouping performed by gel card / tube agglutination method per NBTC / ICMR blood banking norms.',
    parameters: [
      { id: 'bg-abo', name: 'ABO Blood Group', unit: '—', refRangeMale: 'A / B / AB / O', refRangeFemale: 'A / B / AB / O', method: 'Gel Card / Agglutination' },
      { id: 'bg-rh', name: 'Rh (D) Factor', unit: '—', refRangeMale: 'Positive / Negative', refRangeFemale: 'Positive / Negative', method: 'Anti-D Antisera' },
    ],
  },
  'LAB-PS': {
    specimenContainer: 'EDTA Vacutainer (Purple Top) + Fresh Slides',
    interpretationNote: 'Manual stained smear review (Leishman / Giemsa) by Pathologist per NABL / ICMR guidelines.',
    parameters: [
      { id: 'ps-rbc', name: 'RBC Morphology', unit: '—', refRangeMale: 'Normocytic Normochromic', refRangeFemale: 'Normocytic Normochromic', method: 'Microscopy' },
      { id: 'ps-wbc', name: 'WBC Morphology', unit: '—', refRangeMale: 'Normal count & distribution', refRangeFemale: 'Normal count & distribution', method: 'Microscopy' },
      { id: 'ps-plt', name: 'Platelets on Smear', unit: '—', refRangeMale: 'Adequate', refRangeFemale: 'Adequate', method: 'Microscopy' },
      { id: 'ps-para', name: 'Hemoparasites', unit: '—', refRangeMale: 'None seen', refRangeFemale: 'None seen', method: 'Microscopy' },
    ],
  },
  'LAB-RETIC': {
    specimenContainer: 'EDTA Vacutainer (Purple Top)',
    interpretationNote: 'Assesses bone marrow erythropoietic response in anemia workup.',
    parameters: [
      { id: 'retic-pct', name: 'Reticulocyte Count', unit: '%', refRangeMale: '0.5 – 2.5', refRangeFemale: '0.5 – 2.5', lowNormal: 0.5, highNormal: 2.5, method: 'Supravital Stain / Auto' },
    ],
  },
  'LAB-PT': {
    specimenContainer: 'Sodium Citrate Vacutainer (Light Blue Top, 1:9)',
    interpretationNote: 'Target INR for most oral anticoagulant indications (Warfarin) is 2.0 – 3.0 (2.5 – 3.5 for mechanical heart valves).',
    parameters: [
      { id: 'pt-test', name: 'Prothrombin Time (Test)', unit: 'sec', refRangeMale: '11.0 – 13.5', refRangeFemale: '11.0 – 13.5', lowNormal: 11, highNormal: 13.5, method: 'Optical Clot Detection' },
      { id: 'pt-ctrl', name: 'Prothrombin Time (Control)', unit: 'sec', refRangeMale: '12.0', refRangeFemale: '12.0', method: 'Reference Plasma' },
      { id: 'pt-inr', name: 'INR (International Normalized Ratio)', unit: 'Ratio', refRangeMale: '0.80 – 1.20', refRangeFemale: '0.80 – 1.20', lowNormal: 0.8, highNormal: 1.2, method: 'Calculated' },
    ],
  },
  'LAB-APTT': {
    specimenContainer: 'Sodium Citrate Vacutainer (Light Blue Top)',
    interpretationNote: 'Prolonged APTT warrants mixing study or factor assay evaluation if patient is not on heparin therapy.',
    parameters: [
      { id: 'aptt-val', name: 'APTT (Test)', unit: 'sec', refRangeMale: '26.0 – 38.0', refRangeFemale: '26.0 – 38.0', lowNormal: 26, highNormal: 38, method: 'Optical Clot Detection' },
      { id: 'aptt-ctrl', name: 'APTT (Control)', unit: 'sec', refRangeMale: '30.0', refRangeFemale: '30.0', method: 'Reference Plasma' },
    ],
  },
  'LAB-BTCT': {
    specimenContainer: 'Capillary Puncture (Bedside / Collection Desk)',
    interpretationNote: 'Screening test for primary hemostasis; abnormal results require platelet count and PT/APTT confirmation.',
    parameters: [
      { id: 'bt-val', name: 'Bleeding Time (Duke)', unit: 'min', refRangeMale: '2.0 – 7.0', refRangeFemale: '2.0 – 7.0', lowNormal: 2, highNormal: 7, method: 'Duke Method' },
      { id: 'ct-val', name: 'Clotting Time (Lee & White)', unit: 'min', refRangeMale: '4.0 – 11.0', refRangeFemale: '4.0 – 11.0', lowNormal: 4, highNormal: 11, method: 'Lee & White' },
    ],
  },
  'LAB-RBS': {
    specimenContainer: 'Sodium Fluoride Vacutainer (Grey Top)',
    interpretationNote: 'ICMR / RSSDI: Random plasma glucose ≥ 200 mg/dL with classic symptoms confirms Diabetes Mellitus.',
    parameters: [
      { id: 'rbs-val', name: 'Random Plasma Glucose', unit: 'mg/dL', refRangeMale: '70 – 140', refRangeFemale: '70 – 140', lowNormal: 70, highNormal: 140, method: 'GOD-POD / Hexokinase' },
    ],
  },
  'LAB-OGTT': {
    specimenContainer: 'Sodium Fluoride Vacutainers (Grey Top, 3 Draws)',
    interpretationNote: 'ICMR / DIPSI pregnancy screening (2-hr ≥ 140 mg/dL indicates GDM); non-pregnant adult 2-hr ≥ 200 mg/dL indicates Diabetes.',
    parameters: [
      { id: 'ogtt-0', name: 'Fasting Glucose (0 min)', unit: 'mg/dL', refRangeMale: '70 – 99', refRangeFemale: '70 – 99', lowNormal: 70, highNormal: 99, method: 'Hexokinase' },
      { id: 'ogtt-60', name: '1-Hour Glucose (75g Load)', unit: 'mg/dL', refRangeMale: '< 180', refRangeFemale: '< 180', lowNormal: 70, highNormal: 180, method: 'Hexokinase' },
      { id: 'ogtt-120', name: '2-Hour Glucose (75g Load)', unit: 'mg/dL', refRangeMale: '< 140', refRangeFemale: '< 140', lowNormal: 70, highNormal: 140, method: 'Hexokinase' },
    ],
  },
  'LAB-ELEC': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Hemolyzed samples may falsely elevate serum potassium (K+). Correlate clinically.',
    parameters: [
      { id: 'el-na', name: 'Sodium (Na+)', unit: 'mEq/L', refRangeMale: '136 – 145', refRangeFemale: '136 – 145', lowNormal: 136, highNormal: 145, method: 'ISE Direct' },
      { id: 'el-k', name: 'Potassium (K+)', unit: 'mEq/L', refRangeMale: '3.5 – 5.1', refRangeFemale: '3.5 – 5.1', lowNormal: 3.5, highNormal: 5.1, method: 'ISE Direct' },
      { id: 'el-cl', name: 'Chloride (Cl-)', unit: 'mEq/L', refRangeMale: '98 – 107', refRangeFemale: '98 – 107', lowNormal: 98, highNormal: 107, method: 'ISE Direct' },
    ],
  },
  'LAB-UA': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Persistent hyperuricemia warrants assessment for gout, renal function, and metabolic syndrome.',
    parameters: [
      { id: 'ua-val', name: 'Serum Uric Acid', unit: 'mg/dL', refRangeMale: '3.5 – 7.2', refRangeFemale: '2.6 – 6.0', lowNormal: 3.5, highNormal: 7.2, lowNormalFemale: 2.6, highNormalFemale: 6.0, method: 'Uricase POD' },
    ],
  },
  'LAB-CA': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Correct total calcium for serum albumin when albumin < 4.0 g/dL: Corrected Ca = Total Ca + 0.8 × (4.0 − Albumin).',
    parameters: [
      { id: 'ca-tot', name: 'Total Serum Calcium', unit: 'mg/dL', refRangeMale: '8.6 – 10.2', refRangeFemale: '8.6 – 10.2', lowNormal: 8.6, highNormal: 10.2, method: 'Arsenazo III' },
      { id: 'ca-ion', name: 'Ionized Calcium', unit: 'mmol/L', refRangeMale: '1.12 – 1.32', refRangeFemale: '1.12 – 1.32', lowNormal: 1.12, highNormal: 1.32, method: 'ISE' },
    ],
  },
  'LAB-MG': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Avoid prolonged tourniquet use to prevent false elevation.',
    parameters: [
      { id: 'mg-val', name: 'Serum Magnesium', unit: 'mg/dL', refRangeMale: '1.7 – 2.4', refRangeFemale: '1.7 – 2.4', lowNormal: 1.7, highNormal: 2.4, method: 'Xylidyl Blue' },
      { id: 'phos-val', name: 'Serum Phosphorus (Inorganic)', unit: 'mg/dL', refRangeMale: '2.5 – 4.5', refRangeFemale: '2.5 – 4.5', lowNormal: 2.5, highNormal: 4.5, method: 'Molybdate UV' },
    ],
  },
  'LAB-AMY': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Elevation > 3× ULN of Lipase and/or Amylase supports diagnosis of acute pancreatitis with typical clinical findings.',
    parameters: [
      { id: 'amy-val', name: 'Serum Amylase', unit: 'U/L', refRangeMale: '28 – 100', refRangeFemale: '28 – 100', lowNormal: 28, highNormal: 100, method: 'EPS Enzymatic' },
      { id: 'lip-val', name: 'Serum Lipase', unit: 'U/L', refRangeMale: '13 – 60', refRangeFemale: '13 – 60', lowNormal: 13, highNormal: 60, method: 'Colorimetric Kinetic' },
    ],
  },
  'LAB-IRON': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top, Morning Fasting)',
    interpretationNote: 'Per ICMR anemia evaluation guidelines: Low ferritin (< 30 ng/mL) and Transferrin Saturation (< 20%) indicate iron deficiency.',
    parameters: [
      { id: 'fe-iron', name: 'Serum Iron', unit: 'µg/dL', refRangeMale: '65 – 175', refRangeFemale: '50 – 170', lowNormal: 65, highNormal: 175, lowNormalFemale: 50, highNormalFemale: 170, method: 'Ferrozine' },
      { id: 'fe-tibc', name: 'TIBC', unit: 'µg/dL', refRangeMale: '250 – 450', refRangeFemale: '250 – 450', lowNormal: 250, highNormal: 450, method: 'Direct / Calculated' },
      { id: 'fe-tsat', name: 'Transferrin Saturation', unit: '%', refRangeMale: '20 – 50', refRangeFemale: '15 – 50', lowNormal: 20, highNormal: 50, lowNormalFemale: 15, highNormalFemale: 50, method: 'Calculated' },
      { id: 'fe-ferr', name: 'Serum Ferritin', unit: 'ng/mL', refRangeMale: '30 – 400', refRangeFemale: '15 – 150', lowNormal: 30, highNormal: 400, lowNormalFemale: 15, highNormalFemale: 150, method: 'CLIA' },
    ],
  },
  'LAB-GGT': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Useful marker for hepatobiliary cholestasis and confirming hepatic origin of elevated ALP.',
    parameters: [
      { id: 'ggt-val', name: 'Gamma-GT (GGT)', unit: 'U/L', refRangeMale: '10 – 71', refRangeFemale: '6 – 42', lowNormal: 10, highNormal: 71, lowNormalFemale: 6, highNormalFemale: 42, method: 'IFCC Kinetic' },
    ],
  },
  'LAB-LDH': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Non-specific tissue turnover/hemolysis marker. Avoid hemolyzed specimens.',
    parameters: [
      { id: 'ldh-val', name: 'LDH (Total)', unit: 'U/L', refRangeMale: '135 – 225', refRangeFemale: '135 – 214', lowNormal: 135, highNormal: 225, lowNormalFemale: 135, highNormalFemale: 214, method: 'IFCC UV' },
    ],
  },
  'LAB-ALBCR': {
    specimenContainer: 'Random Spot Urine Container',
    interpretationNote: 'ICMR / KDIGO Albuminuria categories: A1 Normal < 30 mg/g · A2 Moderately Increased 30–300 mg/g · A3 Severely Increased > 300 mg/g.',
    parameters: [
      { id: 'uacr-alb', name: 'Urine Microalbumin', unit: 'mg/L', refRangeMale: '< 20', refRangeFemale: '< 20', lowNormal: 0, highNormal: 20, method: 'Immunoturbidimetry' },
      { id: 'uacr-rat', name: 'Albumin / Creatinine Ratio (ACR)', unit: 'mg/g', refRangeMale: '< 30', refRangeFemale: '< 30', lowNormal: 0, highNormal: 30, method: 'Calculated' },
    ],
  },
  'LAB-CKMB': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'CK-MB > 25 U/L with rising trend supports myocardial injury alongside hs-Troponin.',
    parameters: [
      { id: 'cpk-tot', name: 'Total CPK (CK)', unit: 'U/L', refRangeMale: '39 – 308', refRangeFemale: '26 – 192', lowNormal: 39, highNormal: 308, lowNormalFemale: 26, highNormalFemale: 192, method: 'IFCC Kinetic' },
      { id: 'ckmb-val', name: 'CK-MB', unit: 'U/L', refRangeMale: '< 25', refRangeFemale: '< 25', lowNormal: 0, highNormal: 25, method: 'Immunoinhibition' },
    ],
  },
  'LAB-BNP': {
    specimenContainer: 'EDTA Vacutainer / SST Gel Tube',
    interpretationNote: 'CSI / ESC Heart Failure rule-out cutoff: < 125 pg/mL (non-acute) / < 300 pg/mL (acute dyspnea).',
    parameters: [
      { id: 'bnp-val', name: 'NT-proBNP', unit: 'pg/mL', refRangeMale: '< 125', refRangeFemale: '< 125', lowNormal: 0, highNormal: 125, method: 'ECLIA / CLIA' },
    ],
  },
  'LAB-HSCRP': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Cardiovascular risk stratification (LAI/AHA): Low < 1.0 mg/L · Average 1.0–3.0 mg/L · High > 3.0 mg/L.',
    parameters: [
      { id: 'hscrp-val', name: 'hs-CRP', unit: 'mg/L', refRangeMale: '< 1.0 (Low Risk)', refRangeFemale: '< 1.0 (Low Risk)', lowNormal: 0, highNormal: 3.0, method: 'Immunoturbidimetry' },
    ],
  },
  'LAB-RA': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'RF < 14 IU/mL is considered non-reactive. Interpret alongside clinical synovitis and Anti-CCP.',
    parameters: [
      { id: 'ra-val', name: 'Rheumatoid Factor (RF)', unit: 'IU/mL', refRangeMale: '< 14.0', refRangeFemale: '< 14.0', lowNormal: 0, highNormal: 14, method: 'Nephelometry / Turbidimetry' },
    ],
  },
  'LAB-ASO': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Values < 200 IU/mL are normal in Indian adults. Elevated titre supports recent Group A Streptococcal infection.',
    parameters: [
      { id: 'aso-val', name: 'ASO Titre', unit: 'IU/mL', refRangeMale: '< 200', refRangeFemale: '< 200', lowNormal: 0, highNormal: 200, method: 'Latex Turbidimetry' },
    ],
  },
  'LAB-ANA': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Positive ANA screen should be followed by reflex Hep-2 IFA pattern/titre or ENA profile per clinical indication.',
    parameters: [
      { id: 'ana-val', name: 'ANA Screen (ELISA / IFA)', unit: 'Index', refRangeMale: 'Negative (< 1.0)', refRangeFemale: 'Negative (< 1.0)', lowNormal: 0, highNormal: 0.99, method: 'CLIA / IFA Hep-2' },
    ],
  },
  'LAB-ANTI-CCP': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Highly specific marker for Rheumatoid Arthritis; < 20 U/mL is negative.',
    parameters: [
      { id: 'ccp-val', name: 'Anti-CCP Antibody', unit: 'U/mL', refRangeMale: '< 20.0 (Negative)', refRangeFemale: '< 20.0 (Negative)', lowNormal: 0, highNormal: 20, method: 'CLIA / ELISA' },
    ],
  },
  'LAB-IGE': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Elevated Total IgE may reflect allergic/atopic conditions or parasitic infestations common in India.',
    parameters: [
      { id: 'ige-val', name: 'Total IgE', unit: 'IU/mL', refRangeMale: '< 100', refRangeFemale: '< 100', lowNormal: 0, highNormal: 100, method: 'CLIA' },
    ],
  },
  'LAB-DENG': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'ICMR / NVBDCP guidelines: NS1 Ag detects acute dengue (days 1–5); IgM appears from day 4–5 onwards.',
    parameters: [
      { id: 'deng-ns1', name: 'Dengue NS1 Antigen', unit: '—', refRangeMale: 'Negative', refRangeFemale: 'Negative', method: 'ELISA / Rapid ICT' },
      { id: 'deng-igm', name: 'Dengue IgM Antibody', unit: '—', refRangeMale: 'Negative', refRangeFemale: 'Negative', method: 'MAC-ELISA / Rapid ICT' },
      { id: 'deng-igg', name: 'Dengue IgG Antibody', unit: '—', refRangeMale: 'Negative', refRangeFemale: 'Negative', method: 'ELISA / Rapid ICT' },
    ],
  },
  'LAB-MAL': {
    specimenContainer: 'EDTA Vacutainer (Purple Top)',
    interpretationNote: 'ICMR / NVBDCP: Thick & thin blood smear examination remains the gold standard alongside Pf/Pv rapid antigen testing.',
    parameters: [
      { id: 'mal-smear', name: 'Peripheral Smear for MP', unit: '—', refRangeMale: 'Not Seen', refRangeFemale: 'Not Seen', method: 'Giemsa Microscopy' },
      { id: 'mal-pf', name: 'P. falciparum Antigen', unit: '—', refRangeMale: 'Negative', refRangeFemale: 'Negative', method: 'Rapid ICT' },
      { id: 'mal-pv', name: 'P. vivax Antigen', unit: '—', refRangeMale: 'Negative', refRangeFemale: 'Negative', method: 'Rapid ICT' },
    ],
  },
  'LAB-WIDAL': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'ICMR recommends Blood Culture as gold standard for Enteric Fever; rising Widal titre (≥ 1:160) in paired sera is suggestive.',
    parameters: [
      { id: 'wid-o', name: 'S. typhi "O" Titre', unit: 'Titre', refRangeMale: '< 1:80', refRangeFemale: '< 1:80', method: 'Slide / Tube Agglutination' },
      { id: 'wid-h', name: 'S. typhi "H" Titre', unit: 'Titre', refRangeMale: '< 1:80', refRangeFemale: '< 1:80', method: 'Slide / Tube Agglutination' },
      { id: 'wid-ah', name: 'S. paratyphi "AH" Titre', unit: 'Titre', refRangeMale: '< 1:80', refRangeFemale: '< 1:80', method: 'Slide / Tube Agglutination' },
      { id: 'wid-tdot', name: 'Typhi Dot IgM', unit: '—', refRangeMale: 'Negative', refRangeFemale: 'Negative', method: 'Rapid ICT' },
    ],
  },
  'LAB-HIV': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Per NACO / ICMR screening protocol: A reactive screening test requires confirmation by 2 additional different-principle assays.',
    parameters: [
      { id: 'hiv-res', name: 'HIV 1 & 2 Ag/Ab Combo', unit: '—', refRangeMale: 'Non-Reactive', refRangeFemale: 'Non-Reactive', method: '4th Gen CLIA / ELISA' },
    ],
  },
  'LAB-HBSAG': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Screening assay for Hepatitis B infection; reactive results should be confirmed and correlated with LFT and HBV DNA.',
    parameters: [
      { id: 'hbsag-res', name: 'HBsAg', unit: '—', refRangeMale: 'Non-Reactive', refRangeFemale: 'Non-Reactive', method: 'CLIA / ELISA' },
    ],
  },
  'LAB-HCV': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Reactive Anti-HCV warrants HCV RNA PCR confirmation for active infection.',
    parameters: [
      { id: 'hcv-res', name: 'Anti-HCV Antibody', unit: '—', refRangeMale: 'Non-Reactive', refRangeFemale: 'Non-Reactive', method: 'CLIA / ELISA' },
    ],
  },
  'LAB-VDRL': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Non-treponemal screen; reactive results require confirmation by treponemal test (TPHA).',
    parameters: [
      { id: 'vdrl-res', name: 'VDRL / RPR', unit: '—', refRangeMale: 'Non-Reactive', refRangeFemale: 'Non-Reactive', method: 'Flocculation' },
    ],
  },
  'LAB-UCULT': {
    specimenContainer: 'Sterile Wide-Mouth Container',
    interpretationNote: 'Significant bacteriuria defined as ≥ 10^5 CFU/mL in mid-stream urine sample.',
    parameters: [
      { id: 'uc-res', name: 'Culture Result (48 hrs)', unit: '—', refRangeMale: 'No significant growth', refRangeFemale: 'No significant growth', method: 'CLED / MacConkey Agar' },
      { id: 'uc-org', name: 'Organism & Colony Count', unit: 'CFU/mL', refRangeMale: 'None', refRangeFemale: 'None', method: 'VITEK / Biochemical' },
      { id: 'uc-abx', name: 'Antimicrobial Sensitivity', unit: '—', refRangeMale: 'Not applicable', refRangeFemale: 'Not applicable', method: 'CLSI / Kirby-Bauer' },
    ],
  },
  'LAB-SPUTUM': {
    specimenContainer: 'Sterile Leak-Proof Sputum Cup',
    interpretationNote: 'NTEP / ICMR guideline: Negative smear does not exclude Pulmonary TB; consider CBNAAT (GeneXpert) if clinically suspected.',
    parameters: [
      { id: 'sp-afb', name: 'AFB Smear (ZN Stain)', unit: '—', refRangeMale: 'Negative (No AFB seen)', refRangeFemale: 'Negative (No AFB seen)', method: 'Ziehl-Neelsen Microscopy' },
      { id: 'sp-gram', name: 'Gram Stain', unit: '—', refRangeMale: 'Normal respiratory flora', refRangeFemale: 'Normal respiratory flora', method: 'Microscopy' },
    ],
  },
  'LAB-BHCG': {
    specimenContainer: 'Plain / SST Gel Tube (Yellow Top)',
    interpretationNote: 'Non-pregnant adult reference < 5.0 mIU/mL. Interpret gestational ranges carefully by LMP.',
    parameters: [
      { id: 'bhcg-val', name: 'Beta-hCG (Total)', unit: 'mIU/mL', refRangeMale: '< 2.0', refRangeFemale: '< 5.0 (Non-pregnant)', lowNormal: 0, highNormal: 2, lowNormalFemale: 0, highNormalFemale: 5, method: 'CLIA' },
    ],
  },
  'LAB-PRL': {
    specimenContainer: 'Plain / SST Gel Tube (Morning Resting)',
    interpretationNote: 'Fasting morning sample 2–3 hours after waking recommended to avoid physiological diurnal spikes.',
    parameters: [
      { id: 'prl-val', name: 'Serum Prolactin', unit: 'ng/mL', refRangeMale: '4.0 – 15.2', refRangeFemale: '4.8 – 23.3 (Non-pregnant)', lowNormal: 4, highNormal: 15.2, lowNormalFemale: 4.8, highNormalFemale: 23.3, method: 'CLIA' },
    ],
  },
  'LAB-FSHLH': {
    specimenContainer: 'Plain / SST Gel Tube (Day 2–3 Cycle preferred)',
    interpretationNote: 'Female ranges reflect follicular phase; interpret with cycle phase and clinical history.',
    parameters: [
      { id: 'fsh-val', name: 'FSH', unit: 'mIU/mL', refRangeMale: '1.5 – 12.4', refRangeFemale: '3.5 – 12.5 (Follicular)', lowNormal: 1.5, highNormal: 12.4, lowNormalFemale: 3.5, highNormalFemale: 12.5, method: 'CLIA' },
      { id: 'lh-val', name: 'LH', unit: 'mIU/mL', refRangeMale: '1.7 – 8.6', refRangeFemale: '2.4 – 12.6 (Follicular)', lowNormal: 1.7, highNormal: 8.6, lowNormalFemale: 2.4, highNormalFemale: 12.6, method: 'CLIA' },
    ],
  },
  'LAB-PSA': {
    specimenContainer: 'Plain / SST Gel Tube (Before DRE)',
    interpretationNote: 'Values < 4.0 ng/mL are normal for most adult men. Collect before digital rectal examination or biopsy.',
    parameters: [
      { id: 'psa-val', name: 'Total PSA', unit: 'ng/mL', refRangeMale: '< 4.0', refRangeFemale: 'N/A', lowNormal: 0, highNormal: 4.0, method: 'CLIA' },
    ],
  },
  'LAB-FOLATE': {
    specimenContainer: 'Plain / SST Gel Tube (Amber / Protected from Light)',
    interpretationNote: 'Evaluate alongside Vitamin B12 in macrocytic anemia and antenatal screening.',
    parameters: [
      { id: 'fol-val', name: 'Serum Folate', unit: 'ng/mL', refRangeMale: '4.6 – 18.7', refRangeFemale: '4.6 – 18.7', lowNormal: 4.6, highNormal: 18.7, method: 'CLIA' },
    ],
  },
  'LAB-STOOL': {
    specimenContainer: 'Clean Dry Wide-Mouth Container',
    interpretationNote: 'Fresh specimen examined within 1 hour of collection for trophozoites and occult blood.',
    parameters: [
      { id: 'st-col', name: 'Colour & Consistency', unit: '—', refRangeMale: 'Brown, Formed', refRangeFemale: 'Brown, Formed', method: 'Visual' },
      { id: 'st-ob', name: 'Occult Blood', unit: '—', refRangeMale: 'Negative', refRangeFemale: 'Negative', method: 'Immunochemical' },
      { id: 'st-ova', name: 'Ova / Cysts / Parasites', unit: '—', refRangeMale: 'Not Seen', refRangeFemale: 'Not Seen', method: 'Saline/Iodine Mount' },
      { id: 'st-pus', name: 'Pus Cells / RBCs', unit: '/hpf', refRangeMale: 'Absent / Rare', refRangeFemale: 'Absent / Rare', method: 'Microscopy' },
    ],
  },
  'LAB-SEMEN': {
    specimenContainer: 'Sterile Non-Toxic Wide-Mouth Container',
    interpretationNote: 'Lower reference limits as per WHO 6th Edition / ICMR reproductive guidelines (3–5 days abstinence).',
    parameters: [
      { id: 'sem-vol', name: 'Volume', unit: 'mL', refRangeMale: '≥ 1.4', refRangeFemale: 'N/A', lowNormal: 1.4, highNormal: 6.0, method: 'Graduated Tube' },
      { id: 'sem-conc', name: 'Sperm Concentration', unit: 'million/mL', refRangeMale: '≥ 16', refRangeFemale: 'N/A', lowNormal: 16, highNormal: 250, method: 'Neubauer / CASA' },
      { id: 'sem-mot', name: 'Total Motility (PR + NP)', unit: '%', refRangeMale: '≥ 42', refRangeFemale: 'N/A', lowNormal: 42, highNormal: 100, method: 'Microscopy' },
      { id: 'sem-morph', name: 'Normal Morphology', unit: '%', refRangeMale: '≥ 4', refRangeFemale: 'N/A', lowNormal: 4, highNormal: 100, method: 'Diff-Quik Stain' },
    ],
  },
};
