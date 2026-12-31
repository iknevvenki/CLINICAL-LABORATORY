/**
 * Authoritative clinical disclaimers & limitations compiled per
 * ICMR, NCVBDC (NVBDCP), RSSDI, Lipid Association of India (LAI),
 * ISN/KDIGO, NACO, NTEP, CSI, and NABL reporting guidelines.
 *
 * Displayed inside the Lab Report Editor and printed cleanly on NABL reports.
 */

export interface IcmrTestDisclaimer {
  source: string;
  disclaimer: string;
}

export const ICMR_TEST_DISCLAIMERS: Record<string, IcmrTestDisclaimer> = {
  'LAB-HBA1C': {
    source: 'ICMR / RSSDI Guidelines',
    disclaimer:
      'HbA1c reflects average blood glucose over ~2–3 months (NGSP-standardized). Results may be falsely elevated in iron/B12 deficiency anemia or falsely lowered in hemolytic anemia, recent blood transfusion, chronic kidney disease, or pregnancy. India has a high prevalence of hemoglobinopathies (HbS, HbE, HbC, thalassemia trait) that can interfere with HPLC/immunoassay readings. Correlate with FPG, 2-hr OGTT, or SMBG logs; do not rely solely on HbA1c when anemia or RBC disorders are suspected.',
  },
  'LAB-DENG': {
    source: 'ICMR / NCVBDC (NVBDCP) Guidelines',
    disclaimer:
      'Dengue NS1 Antigen detects acute infection optimally during Days 1–5 of fever onset; IgM typically appears from Day 4–5 onwards and IgG rises in secondary infection. Rapid diagnostic test (RDT) kits are screening aids only — a positive RDT indicates a probable case and does not replace ELISA/MAC-ELISA confirmation (mandatory for surveillance/outbreak reporting). A negative NS1/IgM outside the optimal window does not rule out Dengue. Monitor platelet count, hematocrit, and clinical warning signs closely.',
  },
  'LAB-LIP': {
    source: 'LAI / ICMR Consensus',
    disclaimer:
      'A 12-hour fasting sample is recommended for accurate Triglyceride and Friedewald LDL estimation. When Triglycerides ≥ 400 mg/dL, Friedewald LDL calculation is invalid and Direct LDL assay is required. Risk-stratified LDL-C targets per Lipid Association of India: <100 mg/dL (general), <70 mg/dL (high ASCVD/diabetes risk), <50 mg/dL (very high risk). Interpret alongside family history, diabetes, blood pressure, and Non-HDL cholesterol.',
  },
  'LAB-RFT': {
    source: 'ISN / KDIGO / ICMR',
    disclaimer:
      'eGFR is calculated using the race-free CKD-EPI 2021 creatinine equation for adults (≥18 years) only. It is NOT reliable in acute kidney injury (rapidly changing creatinine), pregnancy, amputees, severe malnutrition, extreme muscle mass, or children (<18 years — use pediatric Schwartz equation). Per KDIGO criteria, chronic kidney disease (CKD) requires eGFR <60 mL/min/1.73m² persisting for ≥3 months or markers of kidney damage.',
  },
  'LAB-CBC': {
    source: 'ICMR / NABL Hematology Standards',
    disclaimer:
      'Automated cell counts should be correlated clinically and confirmed by peripheral blood smear examination whenever flags, blasts, unexplained cytopenias, or markedly abnormal platelet counts occur (to rule out EDTA-induced pseudothrombocytopenia/clumping). Reference intervals vary with age, sex, pregnancy, and high altitude.',
  },
  'LAB-FBS': {
    source: 'ICMR / RSSDI Criteria',
    disclaimer:
      'Plasma glucose collected in sodium fluoride/oxalate tube should be separated promptly to prevent ex-vivo glycolysis. For asymptomatic individuals, a diagnostic elevation (Fasting ≥126 mg/dL or 2-hr PP ≥200 mg/dL) must be confirmed by repeat testing on a separate day before establishing a Diabetes Mellitus diagnosis.',
  },
  'LAB-RBS': {
    source: 'ICMR / RSSDI Criteria',
    disclaimer:
      'Random plasma glucose ≥200 mg/dL confirms Diabetes Mellitus only when accompanied by classic hyperglycemic symptoms (polyuria, polydipsia, unexplained weight loss). Otherwise confirm with Fasting Plasma Glucose, 75g OGTT, or standardized HbA1c.',
  },
  'LAB-OGTT': {
    source: 'ICMR / DIPSI Guidelines',
    disclaimer:
      'Patient should consume a standard carbohydrate diet for 3 days prior and remain seated/fasting during the 75g glucose load test. In pregnancy (DIPSI protocol), a 2-hr plasma glucose ≥140 mg/dL suggests Gestational Diabetes Mellitus (GDM). Non-pregnant adults: 2-hr ≥200 mg/dL indicates Diabetes.',
  },
  'LAB-TFT': {
    source: 'Indian Thyroid Society / ICMR',
    disclaimer:
      'TSH and free thyroid hormones can be affected by acute non-thyroidal illness, medications (steroids, amiodarone, dopamine), and high-dose biotin supplements (discontinue biotin 48–72 hrs prior to testing). Trimester-specific TSH intervals apply during pregnancy. Do not interpret single borderline TSH results in isolation.',
  },
  'LAB-LFT': {
    source: 'ICMR / ISG Clinical Guidance',
    disclaimer:
      'Mildly elevated transaminases may result from fatty liver (MASLD), alcohol, herbal/prescription drugs, strenuous exercise, or viral hepatitis. Hemolyzed samples may falsely elevate AST (SGOT) and bilirubin. Persistent elevation (>2× upper limit of normal) warrants comprehensive clinical and imaging evaluation.',
  },
  'LAB-TROP': {
    source: 'CSI / ESC ACS Guidelines',
    disclaimer:
      'Single troponin result cannot rule out Acute Coronary Syndrome (ACS) in early presenters; serial testing (0 and 1/3 hours) with ECG and clinical assessment is required. Elevated hs-TnI also occurs in non-ACS myocardial injury (heart failure, sepsis, CKD, pulmonary embolism, myocarditis).',
  },
  'LAB-BNP': {
    source: 'CSI / ESC Heart Failure Guidance',
    disclaimer:
      'NT-proBNP rises with advancing age, renal dysfunction, atrial fibrillation, and sepsis, and may be lower in obesity. Use age- and acuity-specific cutoffs to interpret heart failure probability alongside echocardiography.',
  },
  'LAB-DDIM': {
    source: 'ICMR / CSI Guidance',
    disclaimer:
      'D-Dimer has high sensitivity for excluding DVT/PE only in low-to-intermediate pretest clinical probability. Elevated D-Dimer is non-specific and occurs in infection, malignancy, pregnancy, recent surgery/trauma, and older age (>50 yrs). Never diagnose VTE from D-Dimer alone.',
  },
  'LAB-HIV': {
    source: 'NACO / ICMR National Protocol',
    disclaimer:
      'This is a screening immunoassay only. Per NACO/ICMR guidelines, NO single reactive result establishes HIV diagnosis — confirmatory testing using two additional assays of different antigenic principles/formats at an ICTC/reference lab is mandatory, accompanied by strict confidentiality and pre-/post-test counseling. A non-reactive test does not exclude early window-period infection.',
  },
  'LAB-HBSAG': {
    source: 'ICMR / NVHCP Guidelines',
    disclaimer:
      'A reactive HBsAg screening test should be confirmed and further evaluated with LFT, HBeAg/anti-HBe, and HBV DNA viral load before treatment decisions. A non-reactive result does not exclude occult Hepatitis B or early window-period infection.',
  },
  'LAB-HCV': {
    source: 'ICMR / NVHCP Guidelines',
    disclaimer:
      'Anti-HCV detects exposure/antibodies and cannot differentiate past resolved infection from active viremia. All reactive Anti-HCV results require confirmatory HCV RNA PCR testing per National Viral Hepatitis Control Program guidelines.',
  },
  'LAB-WIDAL': {
    source: 'ICMR Enteric Fever Guidance',
    disclaimer:
      'Widal agglutination has limited sensitivity and specificity in typhoid-endemic regions of India. A single positive titre is NOT diagnostic due to prior exposure, vaccination, or cross-reacting febrile illnesses (malaria, dengue, brucellosis). Blood culture (Days 1–7) is the gold standard; Widal requires a 4-fold rise in paired acute/convalescent sera taken 10–14 days apart.',
  },
  'LAB-MAL': {
    source: 'ICMR / NCVBDC Guidelines',
    disclaimer:
      'Microscopic examination of thick and thin blood smears remains the gold standard for diagnosing and quantifying malaria parasitemia. Rapid PfHRP2 antigen tests can remain positive for weeks after successful antimalarial therapy and cannot monitor treatment response.',
  },
  'LAB-SPUTUM': {
    source: 'NTEP / ICMR TB Guidelines',
    disclaimer:
      'A negative Ziehl-Neelsen (ZN) AFB smear does NOT rule out Pulmonary Tuberculosis, especially in paucibacillary or HIV-associated disease. Rapid molecular testing (CBNAAT / Truenat) is recommended by NTEP for suspected TB and rifampicin resistance screening.',
  },
  'LAB-VDRL': {
    source: 'ICMR / NACO STI Guidance',
    disclaimer:
      'VDRL/RPR is a non-treponemal screening test; biological false positives can occur in pregnancy, autoimmune disease, malaria, and viral infections. Reactive results must be confirmed with a specific treponemal assay (TPHA / TPPA).',
  },
  'LAB-VITD': {
    source: 'ICMR / Endocrine Society of India',
    disclaimer:
      'Seasonal variation, sunscreen use, skin pigmentation, and assay method influence 25(OH)D levels. Potential toxicity generally occurs above 150 ng/mL; avoid empiric mega-dose supplementation without physician oversight.',
  },
  'LAB-B12': {
    source: 'ICMR / Hematology Guidance',
    disclaimer:
      'Serum B12 deficiency (<200 pg/mL) is prevalent in Indian vegetarian populations. In borderline results (150–250 pg/mL) with neuropathy or macrocytic anemia, correlate with homocysteine, methylmalonic acid, or peripheral smear.',
  },
  'LAB-PSA': {
    source: 'ICMR / Urological Society Guidance',
    disclaimer:
      'Total PSA is NOT a standalone test for prostate cancer. Benign prostatic hyperplasia (BPH), prostatitis, urinary retention, recent ejaculation, catheterization, or digital rectal examination (DRE) can elevate PSA. Interpret with age-specific thresholds, free-to-total PSA ratio, and urology review.',
  },
  'LAB-BHCG': {
    source: 'ICMR / FOGSI Guidance',
    disclaimer:
      'Interpret quantitative Beta-hCG strictly alongside LMP, serial doubling (48 hrs), and transvaginal/pelvic ultrasound to differentiate viable intrauterine pregnancy, ectopic pregnancy, miscarriage, or trophoblastic disease.',
  },
  'LAB-PT': {
    source: 'ICMR / NABL Coagulation Standards',
    disclaimer:
      'Accuracy depends strictly on exact 1:9 blood-to-citrate fill ratio and prompt centrifugation. Avoid prolonged tourniquet application. INR target depends on clinical indication (typically 2.0–3.0 for VTE/AF; 2.5–3.5 for mechanical heart valves).',
  },
  'LAB-ALBCR': {
    source: 'KDIGO / ICMR',
    disclaimer:
      'Transient albuminuria may occur with fever, urinary tract infection, vigorous exercise, or uncontrolled hyperglycemia. Diagnosis of persistent albuminuria (A2/A3) requires 2 out of 3 abnormal morning spot urine ACR samples over 3–6 months.',
  },
  'LAB-IRON': {
    source: 'ICMR Anemia Mukt Bharat Guidance',
    disclaimer:
      'Serum ferritin is an acute-phase reactant and may appear falsely normal or elevated during infection, liver disease, or chronic inflammation even when iron deficiency coexists — interpret alongside CRP and Transferrin Saturation (TSAT).',
  },
};

export const GLOBAL_ICMR_REPORT_FOOTER_DISCLAIMER =
  'Clinical Disclaimer (ICMR / NABL): Test results must be interpreted by a qualified physician in the context of clinical history, examination, and serial/confirmatory investigations where indicated. Reference intervals reflect Indian adult populations and may vary by age, pregnancy, altitude, and assay methodology. Partial reproduction of this report is not valid.';

export function getIcmrDisclaimerForTest(testCode: string): IcmrTestDisclaimer | null {
  if (!testCode) return null;
  const code = testCode.toUpperCase().trim();
  if (ICMR_TEST_DISCLAIMERS[code]) return ICMR_TEST_DISCLAIMERS[code];
  // Match partial code aliases (e.g. custom NS1 or HbA1c test codes created in builder)
  if (code.includes('HBA1C') || code.includes('A1C')) return ICMR_TEST_DISCLAIMERS['LAB-HBA1C'];
  if (code.includes('NS1') || code.includes('DENG')) return ICMR_TEST_DISCLAIMERS['LAB-DENG'];
  if (code.includes('LIP')) return ICMR_TEST_DISCLAIMERS['LAB-LIP'];
  if (code.includes('EGFR') || code.includes('RFT') || code.includes('KFT') || code.includes('CREAT')) {
    return ICMR_TEST_DISCLAIMERS['LAB-RFT'];
  }
  if (code.includes('CBC')) return ICMR_TEST_DISCLAIMERS['LAB-CBC'];
  if (code.includes('HIV')) return ICMR_TEST_DISCLAIMERS['LAB-HIV'];
  if (code.includes('HBS')) return ICMR_TEST_DISCLAIMERS['LAB-HBSAG'];
  if (code.includes('HCV')) return ICMR_TEST_DISCLAIMERS['LAB-HCV'];
  if (code.includes('WIDAL') || code.includes('TYPH')) return ICMR_TEST_DISCLAIMERS['LAB-WIDAL'];
  if (code.includes('MAL')) return ICMR_TEST_DISCLAIMERS['LAB-MAL'];
  if (code.includes('PSA')) return ICMR_TEST_DISCLAIMERS['LAB-PSA'];
  if (code.includes('TFT') || code.includes('TSH')) return ICMR_TEST_DISCLAIMERS['LAB-TFT'];
  return null;
}
