import type { QCRunEntry, QCSettings, QCStatus } from '../types/lab';

export const initialQCSettings: QCSettings = {
  overdueThresholdDays: 1, // Alert if analyzer QC has not been performed for > 1 day (24h)
  criticalThresholdDays: 3, // Escalate to Critical after 3+ days
};

export interface QCAnalytePreset {
  department: string;
  analyzer: string;
  analyte: string;
  unit: string;
  lotNo: string;
  meanL1: number;
  sdL1: number;
  meanL2: number;
  sdL2: number;
  meanL3: number;
  sdL3: number;
}

export const QC_ANALYTE_PRESETS: QCAnalytePreset[] = [
  { department: 'Biochemistry', analyzer: 'Roche Cobas c311', analyte: 'Glucose (Fasting)', unit: 'mg/dL', lotNo: 'BIO-QC-2612A', meanL1: 92, sdL1: 2.5, meanL2: 185, sdL2: 4.5, meanL3: 295, sdL3: 6.5 },
  { department: 'Biochemistry', analyzer: 'Roche Cobas c311', analyte: 'Total Cholesterol', unit: 'mg/dL', lotNo: 'BIO-QC-2612B', meanL1: 145, sdL1: 4.0, meanL2: 242, sdL2: 6.0, meanL3: 312, sdL3: 8.0 },
  { department: 'Biochemistry', analyzer: 'Roche Cobas c311', analyte: 'Serum Creatinine', unit: 'mg/dL', lotNo: 'BIO-QC-2612C', meanL1: 1.02, sdL1: 0.05, meanL2: 3.8, sdL2: 0.12, meanL3: 6.4, sdL3: 0.2 },
  { department: 'Biochemistry', analyzer: 'Roche Cobas c311', analyte: 'HbA1c', unit: '%', lotNo: 'HBA-QC-2608', meanL1: 5.4, sdL1: 0.15, meanL2: 9.8, sdL2: 0.25, meanL3: 12.1, sdL3: 0.3 },
  { department: 'Hematology', analyzer: 'Sysmex XN-550', analyte: 'Hemoglobin (Hb)', unit: 'g/dL', lotNo: 'HEM-XN-904', meanL1: 6.4, sdL1: 0.2, meanL2: 12.8, sdL2: 0.3, meanL3: 16.5, sdL3: 0.35 },
  { department: 'Hematology', analyzer: 'Sysmex XN-550', analyte: 'Platelet Count', unit: '×10³/µL', lotNo: 'HEM-XN-904', meanL1: 68, sdL1: 5.0, meanL2: 235, sdL2: 11.0, meanL3: 480, sdL3: 18.0 },
  { department: 'Serology', analyzer: 'Abbott Architect i1000', analyte: 'TSH Ultra', unit: 'µIU/mL', lotNo: 'SER-ARC-512', meanL1: 0.45, sdL1: 0.04, meanL2: 4.8, sdL2: 0.22, meanL3: 24.5, sdL3: 1.1 },
  { department: 'Serology', analyzer: 'Abbott Architect i1000', analyte: 'CRP Quantitative', unit: 'mg/L', lotNo: 'SER-ARC-518', meanL1: 2.1, sdL1: 0.15, meanL2: 18.4, sdL2: 0.9, meanL3: 62.0, sdL3: 2.5 },
  { department: 'Clinical Pathology', analyzer: 'Urisys 1100', analyte: 'Urine Control Strip (pH/Protein)', unit: 'Index', lotNo: 'CP-UR-202', meanL1: 1.0, sdL1: 0.1, meanL2: 2.5, sdL2: 0.2, meanL3: 4.0, sdL3: 0.25 },
  { department: 'Microbiology', analyzer: 'BacT/ALERT 3D', analyte: 'ATCC Strain Growth Check', unit: 'hrs', lotNo: 'MIC-ATCC-11', meanL1: 14.0, sdL1: 1.2, meanL2: 18.0, sdL2: 1.5, meanL3: 24.0, sdL3: 2.0 },
  { department: 'Molecular Diagnostics', analyzer: 'Bio-Rad CFX96', analyte: 'PCR Internal Control (Ct)', unit: 'Ct', lotNo: 'MOL-IC-331', meanL1: 24.5, sdL1: 0.6, meanL2: 29.0, sdL2: 0.7, meanL3: 33.5, sdL3: 0.8 },
];

export function evaluateQCStatus(observed: number, mean: number, sd: number): { zScore: number; status: QCStatus; rule: string } {
  const safeSd = sd > 0 ? sd : 1;
  const z = (observed - mean) / safeSd;
  const absZ = Math.abs(z);
  if (absZ >= 3) {
    return { zScore: Number(z.toFixed(2)), status: 'Out of Control', rule: '1-3s Rejection' };
  }
  if (absZ >= 2) {
    return { zScore: Number(z.toFixed(2)), status: 'Warning', rule: '1-2s Warning' };
  }
  return { zScore: Number(z.toFixed(2)), status: 'In Control', rule: 'Within ±2SD' };
}

function daysAgoIso(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export function createInitialQCEntries(): QCRunEntry[] {
  return [
    {
      id: 'qc-1',
      date: daysAgoIso(0),
      time: '07:45 AM',
      department: 'Biochemistry',
      analyzer: 'Roche Cobas c311',
      analyte: 'Glucose (Fasting)',
      unit: 'mg/dL',
      controlLevel: 'L1',
      lotNo: 'BIO-QC-2612A',
      expectedMean: 92,
      sd: 2.5,
      observedValue: 93.4,
      zScore: 0.56,
      rule: 'Within ±2SD',
      status: 'In Control',
      performedBy: 'anitha.tech',
      remarks: 'Morning routine run passed before patient batch.',
    },
    {
      id: 'qc-2',
      date: daysAgoIso(0),
      time: '07:52 AM',
      department: 'Biochemistry',
      analyzer: 'Roche Cobas c311',
      analyte: 'Total Cholesterol',
      unit: 'mg/dL',
      controlLevel: 'L2',
      lotNo: 'BIO-QC-2612B',
      expectedMean: 242,
      sd: 6.0,
      observedValue: 256.5,
      zScore: 2.42,
      rule: '1-2s Warning',
      status: 'Warning',
      performedBy: 'anitha.tech',
      remarks: 'Slight positive drift observed on L2 vial.',
      correction: {
        correctedDate: daysAgoIso(0),
        rootCause: 'Sample probe partial fibrin buildup causing mild over-aspiration.',
        actionTaken: 'Ran alkaline wash cycle, replaced reagent wedge cap, and repeated L2 control (243.8 mg/dL, +0.30 SD).',
        correctedBy: 'Dr. A. Venkatesh',
        verified: true,
      },
    },
    {
      id: 'qc-3',
      date: daysAgoIso(0),
      time: '08:10 AM',
      department: 'Hematology',
      analyzer: 'Sysmex XN-550',
      analyte: 'Hemoglobin (Hb)',
      unit: 'g/dL',
      controlLevel: 'L2',
      lotNo: 'HEM-XN-904',
      expectedMean: 12.8,
      sd: 0.3,
      observedValue: 12.9,
      zScore: 0.33,
      rule: 'Within ±2SD',
      status: 'In Control',
      performedBy: 'karthik.qc',
      remarks: 'Normal optical & impedance background verified.',
    },
    {
      id: 'qc-4',
      date: daysAgoIso(1),
      time: '08:02 AM',
      department: 'Biochemistry',
      analyzer: 'Roche Cobas c311',
      analyte: 'Serum Creatinine',
      unit: 'mg/dL',
      controlLevel: 'L2',
      lotNo: 'BIO-QC-2612C',
      expectedMean: 3.8,
      sd: 0.12,
      observedValue: 4.24,
      zScore: 3.67,
      rule: '1-3s Rejection',
      status: 'Out of Control',
      performedBy: 'anitha.tech',
      remarks: 'Patient runs held immediately pending recalibration.',
      correction: {
        correctedDate: daysAgoIso(1),
        rootCause: 'Expired working calibrator aliquot left on bench overnight.',
        actionTaken: 'Discarded old vial, reconstituted fresh Jaffe calibrator, recalibrated Cobas c311, repeat L2 = 3.84 mg/dL (+0.33 SD).',
        correctedBy: 'Dr. A. Venkatesh',
        verified: true,
      },
    },
    {
      id: 'qc-5',
      date: daysAgoIso(1),
      time: '08:20 AM',
      department: 'Hematology',
      analyzer: 'Sysmex XN-550',
      analyte: 'Platelet Count',
      unit: '×10³/µL',
      controlLevel: 'L1',
      lotNo: 'HEM-XN-904',
      expectedMean: 68,
      sd: 5.0,
      observedValue: 65.5,
      zScore: -0.5,
      rule: 'Within ±2SD',
      status: 'In Control',
      performedBy: 'karthik.qc',
      remarks: 'Low-level control accepted.',
    },
    {
      id: 'qc-6',
      date: daysAgoIso(2),
      time: '09:00 AM',
      department: 'Clinical Pathology',
      analyzer: 'Urisys 1100',
      analyte: 'Urine Control Strip (pH/Protein)',
      unit: 'Index',
      controlLevel: 'L2',
      lotNo: 'CP-UR-202',
      expectedMean: 2.5,
      sd: 0.2,
      observedValue: 2.48,
      zScore: -0.1,
      rule: 'Within ±2SD',
      status: 'In Control',
      performedBy: 'deepa.lab',
      remarks: 'Strip reflectance calibration check OK.',
    },
    {
      id: 'qc-7',
      date: daysAgoIso(3),
      time: '08:15 AM',
      department: 'Biochemistry',
      analyzer: 'Roche Cobas c311',
      analyte: 'Glucose (Fasting)',
      unit: 'mg/dL',
      controlLevel: 'L1',
      lotNo: 'BIO-QC-2612A',
      expectedMean: 92,
      sd: 2.5,
      observedValue: 89.2,
      zScore: -1.12,
      rule: 'Within ±2SD',
      status: 'In Control',
      performedBy: 'anitha.tech',
      remarks: 'Passed within ±2SD.',
    },
    {
      id: 'qc-8',
      date: daysAgoIso(5),
      time: '10:30 AM',
      department: 'Serology',
      analyzer: 'Abbott Architect i1000',
      analyte: 'TSH Ultra',
      unit: 'µIU/mL',
      controlLevel: 'L2',
      lotNo: 'SER-ARC-512',
      expectedMean: 4.8,
      sd: 0.22,
      observedValue: 5.52,
      zScore: 3.27,
      rule: '1-3s Rejection',
      status: 'Out of Control',
      performedBy: 'deepa.lab',
      remarks: 'Pending corrective action & repeat run before resuming thyroid batch.',
    },
    {
      id: 'qc-9',
      date: daysAgoIso(9),
      time: '11:15 AM',
      department: 'Microbiology',
      analyzer: 'BacT/ALERT 3D',
      analyte: 'ATCC Strain Growth Check',
      unit: 'hrs',
      controlLevel: 'L1',
      lotNo: 'MIC-ATCC-11',
      expectedMean: 14.0,
      sd: 1.2,
      observedValue: 14.6,
      zScore: 0.5,
      rule: 'Within ±2SD',
      status: 'In Control',
      performedBy: 'meena.micro',
      remarks: 'Weekly ATCC reference strain check passed.',
    },
    {
      id: 'qc-10',
      date: daysAgoIso(14),
      time: '02:00 PM',
      department: 'Molecular Diagnostics',
      analyzer: 'Bio-Rad CFX96',
      analyte: 'PCR Internal Control (Ct)',
      unit: 'Ct',
      controlLevel: 'L1',
      lotNo: 'MOL-IC-331',
      expectedMean: 24.5,
      sd: 0.6,
      observedValue: 24.9,
      zScore: 0.67,
      rule: 'Within ±2SD',
      status: 'In Control',
      performedBy: 'karthik.qc',
      remarks: 'Amplification curve symmetric; no contamination.',
    },
  ];
}

export function daysSinceIso(isoDate: string): number {
  const target = new Date(`${isoDate}T00:00:00`);
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.floor((todayMidnight.getTime() - target.getTime()) / (1000 * 60 * 60 * 24)));
}
