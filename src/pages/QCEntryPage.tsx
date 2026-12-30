import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BellRing,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  Printer,
  Search,
  Settings,
  ShieldAlert,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { useLabSuite } from '../context/LabSuiteContext';
import { evaluateQCStatus, QC_ANALYTE_PRESETS } from '../data/qcSeedData';
import type { QCRunEntry } from '../types/lab';
import { exportToCSV } from '../utils/format';
import {
  evaluateImportRow,
  parseQCFileContent,
  type ImportedQCRow,
} from '../utils/qcFileParser';
import { KpiCard, Modal, PageTabs, StatusLabel } from '../components/ui/CommonUI';

const TABS = [
  'QC Entry & Runs',
  'Import & Compare',
  'Date-Wise Summary',
  'Corrections Log',
  'Notification Centre',
];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export const QCEntryPage: React.FC = () => {
  const {
    qcEntries,
    qcSettings,
    overdueQCAlerts,
    departments,
    currentUser,
    activeTabHint,
    qcPrefill,
    clearQcPrefill,
    saveQCEntry,
    bulkSaveQCEntries,
    recordQCCorrection,
    deleteQCEntry,
    updateQCSettings,
    showToast,
  } = useLabSuite();

  const resolveTab = (hint: string | null) => {
    if (!hint) return TABS[0];
    if (hint === 'import' || hint === 'Import & Compare') return 'Import & Compare';
    if (hint === 'notifications' || hint === 'Notification Centre') return 'Notification Centre';
    if (hint === 'summary' || hint === 'Date-Wise Summary') return 'Date-Wise Summary';
    if (hint === 'corrections' || hint === 'Corrections Log') return 'Corrections Log';
    if (TABS.includes(hint)) return hint;
    return TABS[0];
  };

  const [activeTab, setActiveTab] = useState<string>(() => resolveTab(activeTabHint));

  // QC Entry Form state
  const [fDate, setFDate] = useState(todayIso());
  const [fDept, setFDept] = useState(departments[0]?.name ?? 'Biochemistry');
  const [fAnalyzer, setFAnalyzer] = useState(departments[0]?.analyzer ?? 'Roche Cobas c311');
  const [fAnalyte, setFAnalyte] = useState(QC_ANALYTE_PRESETS[0].analyte);
  const [fUnit, setFUnit] = useState(QC_ANALYTE_PRESETS[0].unit);
  const [fLevel, setFLevel] = useState<'L1' | 'L2' | 'L3'>('L1');
  const [fLot, setFLot] = useState(QC_ANALYTE_PRESETS[0].lotNo);
  const [fMean, setFMean] = useState(String(QC_ANALYTE_PRESETS[0].meanL1));
  const [fSd, setFSd] = useState(String(QC_ANALYTE_PRESETS[0].sdL1));
  const [fObserved, setFObserved] = useState('');
  const [fRemarks, setFRemarks] = useState('');

  // Filters & UI state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'In Control' | 'Warning' | 'Out of Control'>('All');
  const [corrFilter, setCorrFilter] = useState<'All' | 'Verified' | 'Pending'>('All');
  const [expandedDate, setExpandedDate] = useState<string | null>(todayIso());
  const [chartAnalyte, setChartAnalyte] = useState<string>('Glucose (Fasting)');

  // Correction Modal
  const [corrTarget, setCorrTarget] = useState<QCRunEntry | null>(null);
  const [cDate, setCDate] = useState(todayIso());
  const [cRootCause, setCRootCause] = useState('');
  const [cAction, setCAction] = useState('');
  const [cBy, setCBy] = useState(currentUser);
  const [cVerified, setCVerified] = useState(true);

  // Settings drafts
  const [overdueDaysDraft, setOverdueDaysDraft] = useState(String(qcSettings.overdueThresholdDays));
  const [criticalDaysDraft, setCriticalDaysDraft] = useState(String(qcSettings.criticalThresholdDays));

  // File Import & Real-Time Standard vs Actual Comparison state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importRows, setImportRows] = useState<ImportedQCRow[]>([]);
  const [importFileName, setImportFileName] = useState<string>('');
  const [importError, setImportError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (activeTabHint) {
      setActiveTab(resolveTab(activeTabHint));
    }
  }, [activeTabHint]);

  useEffect(() => {
    if (qcPrefill) {
      setFDept(qcPrefill.department);
      setFAnalyzer(qcPrefill.analyzer);
      const preset = QC_ANALYTE_PRESETS.find((p) => p.department === qcPrefill.department);
      if (preset) {
        setFAnalyte(preset.analyte);
        setFUnit(preset.unit);
        setFLot(preset.lotNo);
        setFMean(String(preset.meanL1));
        setFSd(String(preset.sdL1));
        setFLevel('L1');
      }
      setActiveTab('QC Entry & Runs');
      clearQcPrefill();
    }
  }, [qcPrefill, clearQcPrefill]);

  useEffect(() => {
    setOverdueDaysDraft(String(qcSettings.overdueThresholdDays));
    setCriticalDaysDraft(String(qcSettings.criticalThresholdDays));
  }, [qcSettings]);

  const applyPreset = (analyteName: string, level: 'L1' | 'L2' | 'L3' = fLevel) => {
    const p = QC_ANALYTE_PRESETS.find((x) => x.analyte === analyteName);
    setFAnalyte(analyteName);
    if (!p) return;
    setFDept(p.department);
    setFAnalyzer(p.analyzer);
    setFUnit(p.unit);
    setFLot(p.lotNo);
    const mean = level === 'L1' ? p.meanL1 : level === 'L2' ? p.meanL2 : p.meanL3;
    const sd = level === 'L1' ? p.sdL1 : level === 'L2' ? p.sdL2 : p.sdL3;
    setFMean(String(mean));
    setFSd(String(sd));
  };

  const liveEval = useMemo(() => {
    const obs = Number(fObserved);
    const mean = Number(fMean);
    const sd = Number(fSd);
    if (fObserved.trim() === '' || !Number.isFinite(obs) || !Number.isFinite(mean) || !Number.isFinite(sd) || sd <= 0) {
      return null;
    }
    return evaluateQCStatus(obs, mean, sd);
  }, [fObserved, fMean, fSd]);

  const handleSaveQC = (e: React.FormEvent) => {
    e.preventDefault();
    const obs = Number(fObserved);
    const mean = Number(fMean);
    const sd = Number(fSd);
    if (!fAnalyte.trim() || !Number.isFinite(obs) || !Number.isFinite(mean) || !Number.isFinite(sd) || sd <= 0) {
      showToast('Enter valid analyte, expected mean, SD (> 0), and observed value.', 'error');
      return;
    }
    const d = new Date();
    const hh = d.getHours();
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ampm = hh >= 12 ? 'PM' : 'AM';
    const h12 = hh % 12 === 0 ? 12 : hh % 12;
    saveQCEntry({
      date: fDate || todayIso(),
      time: `${String(h12).padStart(2, '0')}:${mm} ${ampm}`,
      department: fDept,
      analyzer: fAnalyzer,
      analyte: fAnalyte.trim(),
      unit: fUnit.trim() || 'Unit',
      controlLevel: fLevel,
      lotNo: fLot.trim() || 'QC-LOT',
      expectedMean: mean,
      sd,
      observedValue: obs,
      performedBy: currentUser,
      remarks: fRemarks.trim(),
    });
    setChartAnalyte(fAnalyte.trim());
    setFObserved('');
    setFRemarks('');
  };

  const openCorrectionModal = (entry: QCRunEntry) => {
    setCorrTarget(entry);
    setCDate(entry.correction?.correctedDate ?? todayIso());
    setCRootCause(entry.correction?.rootCause ?? '');
    setCAction(entry.correction?.actionTaken ?? '');
    setCBy(entry.correction?.correctedBy ?? currentUser);
    setCVerified(entry.correction?.verified ?? true);
  };

  const handleSaveCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!corrTarget || !cRootCause.trim() || !cAction.trim()) {
      showToast('Please enter root cause and corrective action taken.', 'error');
      return;
    }
    recordQCCorrection(corrTarget.id, {
      correctedDate: cDate || todayIso(),
      rootCause: cRootCause.trim(),
      actionTaken: cAction.trim(),
      correctedBy: cBy.trim() || currentUser,
      verified: cVerified,
    });
    setCorrTarget(null);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const overdue = Math.max(1, Number(overdueDaysDraft) || 1);
    const critical = Math.max(overdue, Number(criticalDaysDraft) || overdue + 2);
    updateQCSettings({ overdueThresholdDays: overdue, criticalThresholdDays: critical });
  };

  // Summary metrics
  const totalRuns = qcEntries.length;
  const inControlCount = qcEntries.filter((e) => e.status === 'In Control').length;
  const inControlRate = totalRuns > 0 ? Math.round((inControlCount / totalRuns) * 100) : 0;
  const correctionsDoneCount = qcEntries.filter((e) => Boolean(e.correction?.verified)).length;
  const pendingCorrectionsCount = qcEntries.filter((e) => e.status !== 'In Control' && !e.correction?.verified).length;
  const overdueAnalyzersCount = overdueQCAlerts.filter((a) => a.type === 'overdue').length;

  const filteredRuns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return qcEntries.filter((e) => {
      const matchStatus = statusFilter === 'All' || e.status === statusFilter;
      const matchQ =
        !q ||
        e.analyte.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        e.analyzer.toLowerCase().includes(q) ||
        e.lotNo.toLowerCase().includes(q) ||
        e.date.includes(q);
      return matchStatus && matchQ;
    });
  }, [qcEntries, search, statusFilter]);

  // Date-wise grouped summary
  const dateWiseSummary = useMemo(() => {
    const map = new Map<string, QCRunEntry[]>();
    qcEntries.forEach((entry) => {
      const list = map.get(entry.date) ?? [];
      list.push(entry);
      map.set(entry.date, list);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, entries]) => ({
        date,
        entries,
        total: entries.length,
        inControl: entries.filter((e) => e.status === 'In Control').length,
        warning: entries.filter((e) => e.status === 'Warning').length,
        outOfControl: entries.filter((e) => e.status === 'Out of Control').length,
        corrected: entries.filter((e) => Boolean(e.correction?.verified)).length,
        pendingFix: entries.filter((e) => e.status !== 'In Control' && !e.correction?.verified).length,
      }));
  }, [qcEntries]);

  const correctionEntries = useMemo(() => {
    return qcEntries
      .filter((e) => e.status !== 'In Control' || Boolean(e.correction))
      .filter((e) => {
        if (corrFilter === 'Verified') return Boolean(e.correction?.verified);
        if (corrFilter === 'Pending') return !e.correction?.verified;
        return true;
      })
      .sort((a, b) =>
        (b.correction?.correctedDate ?? b.date).localeCompare(a.correction?.correctedDate ?? a.date)
      );
  }, [qcEntries, corrFilter]);

  const uniqueAnalytes = useMemo(
    () => Array.from(new Set(qcEntries.map((e) => e.analyte))),
    [qcEntries]
  );

  const chartPoints = useMemo(() => {
    return qcEntries
      .filter((e) => e.analyte === chartAnalyte)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-12);
  }, [qcEntries, chartAnalyte]);

  const handleExportDateWiseCSV = () => {
    exportToCSV(
      'gmh-qc-date-wise-summary.csv',
      ['Date', 'Total Runs', 'In Control', 'Warning (1-2s)', 'Out of Control (1-3s)', 'Corrections Done', 'Pending Corrections'],
      dateWiseSummary.map((r) => [r.date, r.total, r.inControl, r.warning, r.outOfControl, r.corrected, r.pendingFix])
    );
    showToast('Date-wise QC summary exported to CSV.');
  };

  const evaluatedImports = useMemo(
    () => importRows.map(evaluateImportRow),
    [importRows]
  );

  const importSummary = useMemo(() => {
    const selected = evaluatedImports.filter((r) => r.selected);
    return {
      total: evaluatedImports.length,
      selectedCount: selected.length,
      inControl: evaluatedImports.filter((r) => r.status === 'In Control').length,
      warning: evaluatedImports.filter((r) => r.status === 'Warning').length,
      outOfControl: evaluatedImports.filter((r) => r.status === 'Out of Control').length,
    };
  }, [evaluatedImports]);

  const processImportedFile = async (file: File) => {
    setImportError(null);
    if (file.size > 5 * 1024 * 1024) {
      setImportError('File is larger than 5 MB. Please upload a smaller CSV, TSV, TXT, or JSON export.');
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseQCFileContent(file.name, text);
      setImportRows(parsed);
      setImportFileName(file.name);
      setActiveTab('Import & Compare');
      showToast(`Loaded ${parsed.length} QC rows from ${file.name} for real-time comparison.`);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Unable to parse the selected QC file.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processImportedFile(file);
    e.target.value = '';
  };

  const handleDropFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processImportedFile(file);
  };

  const updateImportRow = (rowId: string, patch: Partial<ImportedQCRow>) => {
    setImportRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)));
  };

  const handleSaveImportedRows = () => {
    const selected = evaluatedImports.filter((r) => r.selected);
    if (selected.length === 0) {
      showToast('Select at least one row to import into the QC log.', 'error');
      return;
    }
    bulkSaveQCEntries(
      selected.map((r) => ({
        date: r.date,
        time: r.time,
        department: r.department,
        analyzer: r.analyzer,
        analyte: r.analyte,
        unit: r.unit,
        controlLevel: r.controlLevel,
        lotNo: r.lotNo,
        expectedMean: r.expectedMean,
        sd: r.sd,
        observedValue: r.observedValue,
        performedBy: currentUser,
        remarks: r.remarks,
      })),
      importFileName || 'Imported QC File'
    );
    setImportRows([]);
    setImportFileName('');
    setActiveTab('QC Entry & Runs');
  };

  const handleDownloadSampleCSV = () => {
    const today = todayIso();
    exportToCSV(
      'gmh-qc-import-template.csv',
      ['Date', 'Department', 'Analyzer', 'Analyte', 'Level', 'Lot No', 'Unit', 'Standard Mean', 'SD', 'Actual Value', 'Remarks'],
      [
        [today, 'Biochemistry', 'Roche Cobas c311', 'Glucose (Fasting)', 'L1', 'BIO-QC-2612A', 'mg/dL', 92, 2.5, 93.1, 'Routine morning QC'],
        [today, 'Biochemistry', 'Roche Cobas c311', 'Total Cholesterol', 'L2', 'BIO-QC-2612B', 'mg/dL', 242, 6.0, 255.8, 'Check mild upward drift'],
        [today, 'Biochemistry', 'Roche Cobas c311', 'Serum Creatinine', 'L2', 'BIO-QC-2612C', 'mg/dL', 3.8, 0.12, 4.21, 'Flagged 1-3s sample'],
        [today, 'Hematology', 'Sysmex XN-550', 'Hemoglobin (Hb)', 'L2', 'HEM-XN-904', 'g/dL', 12.8, 0.3, 12.7, 'Passed'],
        [today, 'Serology', 'Abbott Architect i1000', 'TSH Ultra', 'L2', 'SER-ARC-512', 'µIU/mL', 4.8, 0.22, 4.95, 'Repeat QC'],
      ]
    );
    showToast('Sample QC import template downloaded.');
  };

  const qcStatusBadge = (status: QCRunEntry['status']) => {
    if (status === 'In Control') return <StatusLabel status="In Control" variant="success" />;
    if (status === 'Warning') return <StatusLabel status="Warning (1-2s)" variant="warning" />;
    return <StatusLabel status="Out of Control" variant="error" />;
  };

  return (
    <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      <section className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#1E293B] tracking-tight">Internal Quality Control (QC Entry)</h1>
          <p className="text-[14px] text-[#475569]">
            Daily IQC entry, Westgard evaluation, date-wise correction summary & overdue analyzer alerts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.tsv,.txt,.json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => {
              setActiveTab('Import & Compare');
              fileInputRef.current?.click();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] clinical-shadow cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>Import QC File</span>
          </button>
          <button
            type="button"
            onClick={handleExportDateWiseCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#1E293B] text-[13px] font-semibold hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Export Summary CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Print QC Report</span>
          </button>
        </div>
      </section>

      <div className="no-print">
        <PageTabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />
      </div>

      {/* KPI Strip */}
      <section className="no-print grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <KpiCard
          title="Total IQC Runs"
          value={`${totalRuns}`}
          badgeText={`${inControlCount} Passed`}
          badgeVariant="primary"
          subtitle="Across all active analyzers"
          icon={<Activity className="w-4 h-4" />}
          iconBg="bg-[#E0F2FE]"
          iconColor="text-[#0C4A6E]"
        />
        <KpiCard
          title="In-Control Rate"
          value={`${inControlRate}%`}
          badgeText={inControlRate >= 85 ? 'Healthy' : 'Needs Review'}
          badgeVariant={inControlRate >= 85 ? 'success' : 'warning'}
          subtitle="Within ±2SD target limits"
          icon={<CheckCircle2 className="w-4 h-4" />}
          iconBg="bg-[#CCFBF1]"
          iconColor="text-[#115E59]"
        />
        <KpiCard
          title="Corrections Completed"
          value={`${correctionsDoneCount}`}
          badgeText={pendingCorrectionsCount > 0 ? `${pendingCorrectionsCount} Pending` : 'All Closed'}
          badgeVariant={pendingCorrectionsCount > 0 ? 'warning' : 'success'}
          subtitle="Documented root-cause logs"
          icon={<Wrench className="w-4 h-4" />}
          iconBg="bg-[#ECFDF5]"
          iconColor="text-[#065F46]"
        />
        <KpiCard
          title="Overdue QC Alerts"
          value={`${overdueAnalyzersCount}`}
          badgeText={overdueQCAlerts.length > 0 ? `${overdueQCAlerts.length} Active` : 'Up to date'}
          badgeVariant={overdueAnalyzersCount > 0 ? 'error' : 'success'}
          subtitle={`Alert threshold: > ${qcSettings.overdueThresholdDays} day${qcSettings.overdueThresholdDays === 1 ? '' : 's'}`}
          icon={<BellRing className="w-4 h-4" />}
          iconBg="bg-[#FFF1F2]"
          iconColor="text-[#9F1239]"
        />
      </section>

      {/* TAB 1: QC ENTRY & RUNS */}
      {activeTab === 'QC Entry & Runs' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Entry Form */}
          <form
            onSubmit={handleSaveQC}
            className="no-print xl:col-span-5 bg-white border border-[#E2E8F0] rounded-[10px] p-5 clinical-shadow space-y-3.5"
          >
            <div className="border-b border-[#E2E8F0] pb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-semibold text-[#1E293B]">Log Daily QC Run</h2>
                <p className="text-[12px] text-[#627188]">Auto-evaluates Z-score & Westgard 1-2s / 1-3s rules</p>
              </div>
              <Plus className="w-4 h-4 text-[#0F766E]" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">QC Date *</label>
                <input
                  type="date"
                  value={fDate}
                  onChange={(e) => setFDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Control Level</label>
                <select
                  value={fLevel}
                  onChange={(e) => {
                    const lvl = e.target.value as 'L1' | 'L2' | 'L3';
                    setFLevel(lvl);
                    applyPreset(fAnalyte, lvl);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white"
                >
                  <option value="L1">Level 1 (Low)</option>
                  <option value="L2">Level 2 (Normal)</option>
                  <option value="L3">Level 3 (High)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Analyte Preset</label>
              <select
                value={QC_ANALYTE_PRESETS.some((p) => p.analyte === fAnalyte) ? fAnalyte : ''}
                onChange={(e) => {
                  if (e.target.value) applyPreset(e.target.value, fLevel);
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white"
              >
                <option value="">— Custom Analyte —</option>
                {QC_ANALYTE_PRESETS.map((p) => (
                  <option key={p.analyte} value={p.analyte}>
                    {p.analyte} ({p.department})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Department</label>
                <select
                  value={fDept}
                  onChange={(e) => {
                    setFDept(e.target.value);
                    const d = departments.find((x) => x.name === e.target.value);
                    if (d) setFAnalyzer(d.analyzer);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Analyzer</label>
                <input
                  value={fAnalyzer}
                  onChange={(e) => setFAnalyzer(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Analyte / Parameter *</label>
                <input
                  value={fAnalyte}
                  onChange={(e) => setFAnalyte(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
                  required
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Unit</label>
                <input
                  value={fUnit}
                  onChange={(e) => setFUnit(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Expected Mean</label>
                <input
                  type="number"
                  step="any"
                  value={fMean}
                  onChange={(e) => setFMean(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">SD</label>
                <input
                  type="number"
                  step="any"
                  min={0.001}
                  value={fSd}
                  onChange={(e) => setFSd(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Lot No</label>
                <input
                  value={fLot}
                  onChange={(e) => setFLot(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Observed QC Value *</label>
              <input
                type="number"
                step="any"
                value={fObserved}
                onChange={(e) => setFObserved(e.target.value)}
                placeholder="Enter analyzer reading..."
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[14px] font-mono font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                required
              />
            </div>

            {liveEval && (
              <div
                className={`p-3 rounded-lg border flex items-center justify-between gap-2 text-[12px] ${
                  liveEval.status === 'In Control'
                    ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                    : liveEval.status === 'Warning'
                      ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                      : 'bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]'
                }`}
              >
                <div>
                  <span className="font-semibold">Live Evaluation: {liveEval.status}</span>
                  <span className="block opacity-90">Rule: {liveEval.rule}</span>
                </div>
                <span className="font-mono font-bold tabular-nums">
                  Z = {liveEval.zScore > 0 ? `+${liveEval.zScore}` : liveEval.zScore} SD
                </span>
              </div>
            )}

            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Remarks</label>
              <textarea
                rows={2}
                value={fRemarks}
                onChange={(e) => setFRemarks(e.target.value)}
                placeholder="Analyzer conditions, calibration status, reagent lot notes..."
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] clinical-shadow cursor-pointer"
            >
              Save QC Entry
            </button>
          </form>

          {/* Right: Levey-Jennings Chart + Runs Table */}
          <div className="xl:col-span-7 flex flex-col gap-6 min-w-0">
            {/* Levey-Jennings SVG Chart */}
            <section className="bg-white border border-[#E2E8F0] rounded-[10px] p-5 clinical-shadow">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div>
                  <h2 className="text-[16px] font-semibold text-[#1E293B]">Levey-Jennings Control Chart</h2>
                  <p className="text-[12px] text-[#627188]">Plots Z-score deviations across ±1SD, ±2SD, and ±3SD bands</p>
                </div>
                <select
                  value={chartAnalyte}
                  onChange={(e) => setChartAnalyte(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px] bg-white"
                >
                  {uniqueAnalytes.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
              <LeveyJenningsChart points={chartPoints} />
            </section>

            {/* Runs Table */}
            <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
              <div className="p-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[15px] font-semibold text-[#1E293B]">QC Run Log</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px] bg-white"
                  >
                    <option value="All">All Statuses</option>
                    <option value="In Control">In Control</option>
                    <option value="Warning">Warning (1-2s)</option>
                    <option value="Out of Control">Out of Control</option>
                  </select>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#627188] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search analyte, date..."
                      className="pl-8 pr-3 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px] w-44"
                    />
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Date</th>
                      <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569]">Analyte / Analyzer</th>
                      <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569] text-right whitespace-nowrap">Obs / Mean</th>
                      <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569] text-right whitespace-nowrap">Z-Score</th>
                      <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Status</th>
                      <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569] text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {filteredRuns.map((entry) => (
                      <tr key={entry.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[#475569] whitespace-nowrap tabular-nums">
                          {entry.date}
                          <span className="block text-[#627188]">{entry.time}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="text-[12px] font-semibold text-[#1E293B]">
                            {entry.analyte} <span className="font-mono text-[11px] text-[#0C4A6E]">({entry.controlLevel})</span>
                          </p>
                          <p className="text-[11px] text-[#627188]">{entry.department} · {entry.analyzer}</p>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-[12px] tabular-nums whitespace-nowrap">
                          <span className="font-semibold text-[#1E293B]">{entry.observedValue}</span>
                          <span className="text-[#627188]"> / {entry.expectedMean}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-[12px] tabular-nums whitespace-nowrap">
                          {entry.zScore > 0 ? `+${entry.zScore}` : entry.zScore}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {qcStatusBadge(entry.status)}
                          {entry.correction?.verified && (
                            <span className="block text-[10px] font-semibold text-[#047857] mt-0.5">
                              Corrected {entry.correction.correctedDate}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {entry.status !== 'In Control' && (
                              <button
                                type="button"
                                onClick={() => openCorrectionModal(entry)}
                                title={entry.correction ? 'Edit Corrective Action' : 'Log Correction Done'}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-[#92400E] bg-[#FFFBEB] hover:bg-[#FEF3C7] cursor-pointer"
                              >
                                <Wrench className="w-3 h-3" />
                                <span>{entry.correction ? 'Edit Fix' : 'Fix'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => deleteQCEntry(entry.id)}
                              title="Delete QC Run"
                              className="p-1.5 rounded-lg text-[#627188] hover:text-[#9F1239] hover:bg-[#FFF1F2] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB: IMPORT & COMPARE (REAL-TIME STANDARD VS ACTUAL) */}
      {activeTab === 'Import & Compare' && (
        <section className="space-y-5">
          {/* Upload Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDropFile}
            className={`bg-white border-2 border-dashed rounded-[12px] p-7 text-center transition-colors clinical-shadow ${
              isDragging ? 'border-[#0D9488] bg-[#F0FDFA]' : 'border-[#CBD5E1]'
            }`}
          >
            <div className="w-11 h-11 rounded-xl bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center mx-auto mb-3">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <h2 className="text-[16px] font-semibold text-[#1E293B]">
              Import Analyzer QC File &amp; Compare in Real Time
            </h2>
            <p className="text-[13px] text-[#475569] mt-1 max-w-xl mx-auto">
              Drop a <strong>CSV, TSV, TXT, or JSON</strong> file exported from your lab analyzer. Standard QC targets (Mean ± SD) are matched automatically against presets when omitted, and every row is compared instantly against the actual value.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Choose File</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSampleCSV}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#0C4A6E] text-[13px] font-semibold hover:bg-[#E0F2FE] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Sample CSV</span>
              </button>
            </div>
            {importFileName && (
              <p className="text-[12px] text-[#047857] font-mono mt-3">
                Loaded file: {importFileName} ({importSummary.total} rows)
              </p>
            )}
          </div>

          {importError && (
            <div className="p-3.5 rounded-lg bg-[#FFF1F2] border border-[#FECDD3] text-[13px] text-[#9F1239] flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {importError}
              </span>
              <button type="button" onClick={() => setImportError(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Real-Time Comparison Table */}
          {evaluatedImports.length > 0 && (
            <div className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
              <div className="p-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="font-semibold text-[#1E293B] mr-1">Real-Time Comparison:</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#475569] font-semibold tabular-nums">
                    {importSummary.total} Total
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] font-semibold tabular-nums">
                    {importSummary.inControl} In Control
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FFFBEB] text-[#92400E] font-semibold tabular-nums">
                    {importSummary.warning} Warning (1-2s)
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FFF1F2] text-[#9F1239] font-semibold tabular-nums">
                    {importSummary.outOfControl} Out of Control
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setImportRows([]);
                      setImportFileName('');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px] font-semibold text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveImportedRows}
                    disabled={importSummary.selectedCount === 0}
                    className="px-4 py-1.5 rounded-lg bg-[#0F766E] text-white text-[12px] font-semibold hover:bg-[#0C4A6E] disabled:opacity-50 cursor-pointer"
                  >
                    Save Selected ({importSummary.selectedCount}) to QC Log
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[980px]">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-2.5 px-3 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={importRows.length > 0 && importRows.every((r) => r.selected)}
                          onChange={(e) =>
                            setImportRows((prev) => prev.map((r) => ({ ...r, selected: e.target.checked })))
                          }
                          aria-label="Select all imported QC rows"
                          className="w-4 h-4 accent-[#0F766E] cursor-pointer"
                        />
                      </th>
                      <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569]">Date &amp; Analyte</th>
                      <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569]">Standard QC (Mean)</th>
                      <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569] w-24">SD</th>
                      <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569]">Actual QC Value</th>
                      <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569] text-right">Variance</th>
                      <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569] w-40">Live Deviation (-3/+3SD)</th>
                      <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569]">Westgard Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {evaluatedImports.map((r) => {
                      const low2 = Number((r.expectedMean - 2 * r.sd).toFixed(2));
                      const high2 = Number((r.expectedMean + 2 * r.sd).toFixed(2));
                      const clampedPct = Math.max(0, Math.min(100, ((r.zScore + 3.5) / 7) * 100));
                      const barColor =
                        r.status === 'In Control'
                          ? 'bg-[#059669]'
                          : r.status === 'Warning'
                            ? 'bg-[#D97706]'
                            : 'bg-[#BE123C]';
                      return (
                        <tr key={r.rowId} className={r.selected ? 'bg-white' : 'bg-[#F8FAFC] opacity-60'}>
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={r.selected}
                              onChange={(e) => updateImportRow(r.rowId, { selected: e.target.checked })}
                              className="w-4 h-4 accent-[#0F766E] cursor-pointer"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <p className="text-[13px] font-semibold text-[#1E293B]">
                              {r.analyte} <span className="font-mono text-[11px] text-[#0C4A6E]">({r.controlLevel})</span>
                            </p>
                            <p className="text-[11px] text-[#627188] font-mono">
                              {r.date} · {r.analyzer} · {r.unit}
                              {!r.standardMatched && (
                                <span className="ml-1 text-[#92400E] font-sans font-semibold">(Est. Std)</span>
                              )}
                            </p>
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="number"
                              step="any"
                              value={r.expectedMean}
                              onChange={(e) =>
                                updateImportRow(r.rowId, { expectedMean: Number(e.target.value) || 0 })
                              }
                              className="w-24 px-2 py-1 rounded border border-[#CBD5E1] text-[12px] font-mono tabular-nums"
                            />
                            <span className="block text-[10px] text-[#627188] tabular-nums mt-0.5">
                              ±2SD: {low2}–{high2}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="number"
                              step="any"
                              min={0.001}
                              value={r.sd}
                              onChange={(e) =>
                                updateImportRow(r.rowId, { sd: Math.max(0.001, Number(e.target.value) || 0.001) })
                              }
                              className="w-20 px-2 py-1 rounded border border-[#CBD5E1] text-[12px] font-mono tabular-nums"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="number"
                              step="any"
                              value={r.observedValue}
                              onChange={(e) =>
                                updateImportRow(r.rowId, { observedValue: Number(e.target.value) || 0 })
                              }
                              className="w-24 px-2 py-1 rounded border border-[#0D9488] bg-[#F0FDFA] text-[12px] font-mono font-semibold tabular-nums"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-[12px] tabular-nums whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                r.status === 'In Control'
                                  ? 'text-[#065F46]'
                                  : r.status === 'Warning'
                                    ? 'text-[#92400E]'
                                    : 'text-[#9F1239]'
                              }`}
                            >
                              {r.variance > 0 ? `+${r.variance}` : r.variance} {r.unit}
                            </span>
                            <span className="block text-[10px] text-[#627188]">
                              {r.percentDiff > 0 ? `+${r.percentDiff}%` : `${r.percentDiff}%`}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="relative h-2.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                              <div className="absolute inset-y-0 left-[21.4%] right-[21.4%] bg-[#A7F3D0]/70" />
                              <div className="absolute inset-y-0 left-1/2 w-[1px] bg-[#0F766E]" />
                              <div
                                className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full border border-white ${barColor}`}
                                style={{ left: `${clampedPct}%` }}
                              />
                            </div>
                            <span className="block text-center font-mono text-[10px] text-[#475569] tabular-nums mt-0.5">
                              Z = {r.zScore > 0 ? `+${r.zScore}` : r.zScore} SD
                            </span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {qcStatusBadge(r.status)}
                            <span className="block text-[10px] text-[#627188] mt-0.5">{r.rule}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: DATE-WISE REPORT SUMMARY */}
      {activeTab === 'Date-Wise Summary' && (
        <section className="print-sheet bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1E293B]">Date-Wise QC Report Summary & Corrections Done</h2>
              <p className="text-[12px] text-[#627188]">Click any date row to inspect analyte runs and documented corrective actions</p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-[12px] font-medium text-[#475569]">
              <Calendar className="w-3.5 h-3.5" />
              <span>{dateWiseSummary.length} recorded dates</span>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">QC Date</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Total Runs</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">In Control</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Warning (1-2s)</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Out of Control</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Corrections Done</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Daily Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {dateWiseSummary.map((row) => {
                  const isOpen = expandedDate === row.date;
                  return (
                    <React.Fragment key={row.date}>
                      <tr
                        onClick={() => setExpandedDate(isOpen ? null : row.date)}
                        className="hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        <td className="py-3 px-4 font-mono text-[13px] font-semibold text-[#0C4A6E] whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                            {row.date}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right text-[13px] font-semibold tabular-nums">{row.total}</td>
                        <td className="py-3 px-4 text-right text-[13px] font-semibold text-[#065F46] tabular-nums">{row.inControl}</td>
                        <td className="py-3 px-4 text-right text-[13px] text-[#92400E] tabular-nums">{row.warning}</td>
                        <td className="py-3 px-4 text-right text-[13px] font-semibold text-[#9F1239] tabular-nums">{row.outOfControl}</td>
                        <td className="py-3 px-4 text-right text-[13px] tabular-nums">
                          <span className="font-semibold text-[#047857]">{row.corrected}</span>
                          {row.pendingFix > 0 && (
                            <span className="ml-1.5 text-[11px] font-semibold text-[#9F1239]">({row.pendingFix} pending)</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {row.pendingFix > 0 ? (
                            <StatusLabel status="Action Pending" variant="error" />
                          ) : row.corrected > 0 ? (
                            <StatusLabel status="Corrected & Closed" variant="primary" />
                          ) : (
                            <StatusLabel status="All In Control" variant="success" />
                          )}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-[#F8FAFC]">
                          <td colSpan={7} className="px-6 py-4">
                            <div className="space-y-2.5">
                              {row.entries.map((e) => (
                                <div
                                  key={e.id}
                                  className="p-3 rounded-lg bg-white border border-[#E2E8F0] flex flex-wrap items-start justify-between gap-3"
                                >
                                  <div className="space-y-0.5 max-w-2xl">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-[13px] font-semibold text-[#1E293B]">
                                        {e.analyte} ({e.controlLevel})
                                      </span>
                                      <span className="font-mono text-[11px] text-[#627188]">
                                        {e.department} · {e.analyzer} · {e.observedValue} {e.unit} (Mean {e.expectedMean}, Z={e.zScore})
                                      </span>
                                      {qcStatusBadge(e.status)}
                                    </div>
                                    {e.remarks && <p className="text-[12px] text-[#475569]">Note: {e.remarks}</p>}
                                    {e.correction ? (
                                      <div className="mt-1.5 p-2.5 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[12px] text-[#065F46] space-y-0.5">
                                        <p className="font-semibold">
                                          Correction Done on {e.correction.correctedDate} · By {e.correction.correctedBy} ({e.correction.verified ? 'Verified' : 'Pending Review'})
                                        </p>
                                        <p>Root Cause: {e.correction.rootCause}</p>
                                        <p>Action Taken: {e.correction.actionTaken}</p>
                                      </div>
                                    ) : e.status !== 'In Control' ? (
                                      <p className="text-[12px] font-medium text-[#9F1239] mt-1">
                                        Corrective action not yet documented for this flagged run.
                                      </p>
                                    ) : null}
                                  </div>
                                  {e.status !== 'In Control' && (
                                    <button
                                      type="button"
                                      onClick={() => openCorrectionModal(e)}
                                      className="no-print inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[12px] font-semibold text-[#0C4A6E] hover:bg-[#E0F2FE] cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                      <span>{e.correction ? 'Update Correction' : 'Log Correction'}</span>
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: CORRECTIONS LOG */}
      {activeTab === 'Corrections Log' && (
        <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1E293B]">Date-Wise Corrective Actions Log</h2>
              <p className="text-[12px] text-[#627188]">NABL CAPA audit trail for all Warning (1-2s) & Out-of-Control (1-3s) QC events</p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F1F5F9]">
              {(['All', 'Verified', 'Pending'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setCorrFilter(tab)}
                  className={`px-3 py-1 rounded-[6px] text-[12px] font-medium cursor-pointer ${
                    corrFilter === tab ? 'bg-white text-[#0C4A6E] font-semibold shadow-sm' : 'text-[#475569]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">QC Date</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Correction Date</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Analyte & Rule</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Root Cause</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Corrective Action Taken</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Status</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {correctionEntries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[13px] text-[#627188]">
                      No corrective action records match this filter.
                    </td>
                  </tr>
                ) : (
                  correctionEntries.map((e) => (
                    <tr key={e.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4 font-mono text-[12px] text-[#475569] whitespace-nowrap">{e.date}</td>
                      <td className="py-3 px-4 font-mono text-[12px] font-semibold text-[#047857] whitespace-nowrap">
                        {e.correction?.correctedDate ?? '—'}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-[13px] font-semibold text-[#1E293B]">
                          {e.analyte} ({e.controlLevel})
                        </p>
                        <p className="text-[11px] text-[#627188]">
                          {e.analyzer} · {e.rule} (Z={e.zScore})
                        </p>
                      </td>
                      <td className="py-3 px-4 text-[12px] text-[#475569] max-w-[220px]">
                        {e.correction?.rootCause ?? <span className="text-[#9F1239] italic">Awaiting investigation</span>}
                      </td>
                      <td className="py-3 px-4 text-[12px] text-[#475569] max-w-[260px]">
                        {e.correction?.actionTaken ?? <span className="text-[#9F1239] italic">Pending action entry</span>}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {e.correction?.verified ? (
                          <StatusLabel status="Verified" variant="success" />
                        ) : (
                          <StatusLabel status="Pending Fix" variant="error" />
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openCorrectionModal(e)}
                          className="px-2.5 py-1 rounded-lg border border-[#CBD5E1] text-[12px] font-semibold text-[#0C4A6E] hover:bg-[#E0F2FE] cursor-pointer"
                        >
                          {e.correction ? 'Edit' : 'Log Fix'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 4: NOTIFICATION CENTRE */}
      {activeTab === 'Notification Centre' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <section className="xl:col-span-8 space-y-3">
            <div className="bg-white border border-[#E2E8F0] rounded-[10px] p-5 clinical-shadow flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#FFF1F2] text-[#9F1239] flex items-center justify-center">
                  <BellRing className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-[16px] font-semibold text-[#1E293B]">QC Notification Centre</h2>
                  <p className="text-[12px] text-[#627188]">
                    Alerts triggered automatically when analyzer QC is overdue or flagged runs remain uncorrected
                  </p>
                </div>
              </div>
              <StatusLabel
                status={`${overdueQCAlerts.length} Active Alert${overdueQCAlerts.length === 1 ? '' : 's'}`}
                variant={overdueQCAlerts.length > 0 ? 'error' : 'success'}
              />
            </div>

            {overdueQCAlerts.length === 0 ? (
              <div className="bg-white border border-[#E2E8F0] rounded-[10px] p-10 text-center clinical-shadow">
                <CheckCircle2 className="w-10 h-10 text-[#059669] mx-auto mb-2" />
                <p className="text-[15px] font-semibold text-[#1E293B]">All Analyzers Up to Date</p>
                <p className="text-[13px] text-[#627188] mt-1">
                  Every active analyzer has passed QC within the {qcSettings.overdueThresholdDays}-day threshold with no pending corrections.
                </p>
              </div>
            ) : (
              overdueQCAlerts.map((alert) => {
                const isCrit = alert.severity === 'critical';
                const isHigh = alert.severity === 'high';
                return (
                  <article
                    key={alert.id}
                    className={`bg-white border rounded-[10px] p-4 clinical-shadow flex flex-wrap items-center justify-between gap-4 ${
                      isCrit ? 'border-[#FDA4AF]' : isHigh ? 'border-[#FCD34D]' : 'border-[#E2E8F0]'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                          isCrit
                            ? 'bg-[#FFF1F2] text-[#9F1239]'
                            : 'bg-[#FFFBEB] text-[#92400E]'
                        }`}
                      >
                        {alert.type === 'overdue' ? (
                          <ShieldAlert className="w-5 h-5" />
                        ) : (
                          <AlertTriangle className="w-5 h-5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[14px] font-semibold text-[#1E293B]">{alert.title}</h3>
                          <StatusLabel
                            status={isCrit ? 'Critical' : isHigh ? 'High' : 'Overdue'}
                            variant={isCrit ? 'error' : 'warning'}
                          />
                        </div>
                        <p className="text-[13px] text-[#475569] mt-0.5">{alert.message}</p>
                        <p className="font-mono text-[11px] text-[#627188] mt-1">
                          Last run: {alert.lastDate} · {alert.department} · {alert.analyzer}
                        </p>
                      </div>
                    </div>

                    {alert.type === 'overdue' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setFDept(alert.department);
                          setFAnalyzer(alert.analyzer);
                          const preset = QC_ANALYTE_PRESETS.find((p) => p.department === alert.department);
                          if (preset) applyPreset(preset.analyte, 'L1');
                          setActiveTab('QC Entry & Runs');
                        }}
                        className="px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-[12px] font-semibold hover:bg-[#0C4A6E] cursor-pointer whitespace-nowrap"
                      >
                        Run QC Now
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const target = qcEntries.find((e) => e.id === alert.qcEntryId);
                          if (target) openCorrectionModal(target);
                        }}
                        className="px-3.5 py-2 rounded-lg bg-[#92400E] text-white text-[12px] font-semibold hover:bg-[#78350F] cursor-pointer whitespace-nowrap"
                      >
                        Log Correction
                      </button>
                    )}
                  </article>
                );
              })
            )}
          </section>

          <aside className="xl:col-span-4 bg-white border border-[#E2E8F0] rounded-[10px] p-5 clinical-shadow space-y-4">
            <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
              <Settings className="w-4 h-4 text-[#0C4A6E]" />
              <h2 className="text-[15px] font-semibold text-[#1E293B]">Alert Threshold Settings</h2>
            </div>
            <form onSubmit={handleSaveSettings} className="space-y-3">
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">
                  Notify if QC overdue after (days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={overdueDaysDraft}
                  onChange={(e) => setOverdueDaysDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono tabular-nums"
                />
                <p className="text-[11px] text-[#627188] mt-1">Default: 1 day (daily IQC requirement per NABL).</p>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">
                  Escalate to Critical after (days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={criticalDaysDraft}
                  onChange={(e) => setCriticalDaysDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] cursor-pointer"
              >
                Save Alert Rules
              </button>
            </form>
          </aside>
        </div>
      )}

      {/* Correction Modal */}
      <Modal
        open={Boolean(corrTarget)}
        onClose={() => setCorrTarget(null)}
        title="Log Corrective Action (CAPA)"
        subtitle={
          corrTarget
            ? `${corrTarget.analyte} (${corrTarget.controlLevel}) · ${corrTarget.date} · Z = ${corrTarget.zScore} (${corrTarget.rule})`
            : undefined
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveCorrection} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Correction Date *</label>
              <input
                type="date"
                value={cDate}
                onChange={(e) => setCDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Corrected / Reviewed By</label>
              <input
                value={cBy}
                onChange={(e) => setCBy(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
              />
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Root Cause Identified *</label>
            <textarea
              rows={2}
              value={cRootCause}
              onChange={(e) => setCRootCause(e.target.value)}
              placeholder="e.g., Reagent drift, expired calibrator aliquot, probe clot..."
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
              required
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Corrective Action Taken *</label>
            <textarea
              rows={3}
              value={cAction}
              onChange={(e) => setCAction(e.target.value)}
              placeholder="e.g., Recalibrated analyzer, ran fresh control vial, repeat value passed within ±1SD..."
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
              required
            />
          </div>
          <label className="inline-flex items-center gap-2 text-[13px] font-medium text-[#1E293B] cursor-pointer">
            <input
              type="checkbox"
              checked={cVerified}
              onChange={(e) => setCVerified(e.target.checked)}
              className="w-4 h-4 accent-[#0F766E]"
            />
            <span>Mark Correction Verified & Closed</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCorrTarget(null)}
              className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer"
            >
              Save Correction
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
};

const LeveyJenningsChart: React.FC<{ points: QCRunEntry[] }> = ({ points }) => {
  if (points.length === 0) {
    return (
      <div className="py-10 text-center text-[13px] text-[#627188]">
        No QC runs logged for this analyte yet.
      </div>
    );
  }
  const W = 680;
  const H = 200;
  const padL = 44;
  const padR = 20;
  const padT = 16;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const zToY = (z: number) => {
    const clamped = Math.max(-4, Math.min(4, z));
    return padT + ((4 - clamped) / 8) * plotH;
  };
  const stepX = points.length > 1 ? plotW / (points.length - 1) : 0;
  const coords = points.map((p, idx) => ({
    ...p,
    x: points.length === 1 ? padL + plotW / 2 : padL + idx * stepX,
    y: zToY(p.zScore),
  }));
  const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[460px] h-48">
        {/* Band fills */}
        <rect x={padL} y={zToY(2)} width={plotW} height={zToY(-2) - zToY(2)} fill="#ECFDF5" opacity="0.65" />
        {/* Reference lines */}
        {[3, 2, 1, 0, -1, -2, -3].map((z) => (
          <g key={z}>
            <line
              x1={padL}
              y1={zToY(z)}
              x2={padL + plotW}
              y2={zToY(z)}
              stroke={z === 0 ? '#0F766E' : Math.abs(z) === 3 ? '#BE123C' : Math.abs(z) === 2 ? '#D97706' : '#CBD5E1'}
              strokeWidth={z === 0 ? 1.5 : 1}
              strokeDasharray={z === 0 ? undefined : '4 3'}
            />
            <text
              x={padL - 8}
              y={zToY(z) + 4}
              textAnchor="end"
              fontSize="10"
              fill="#627188"
            >
              {z > 0 ? `+${z}SD` : z === 0 ? 'Mean' : `${z}SD`}
            </text>
          </g>
        ))}

        {/* Trend line */}
        {coords.length > 1 && (
          <path d={pathD} fill="none" stroke="#0C4A6E" strokeWidth="2" />
        )}

        {/* Dots */}
        {coords.map((c) => {
          const dotColor =
            c.status === 'In Control' ? '#059669' : c.status === 'Warning' ? '#D97706' : '#BE123C';
          return (
            <g key={c.id}>
              <circle cx={c.x} cy={c.y} r="5" fill={dotColor} stroke="#FFFFFF" strokeWidth="1.5">
                <title>{`${c.date}: ${c.observedValue} ${c.unit} (Z=${c.zScore}, ${c.status})`}</title>
              </circle>
              <text
                x={c.x}
                y={H - 8}
                textAnchor="middle"
                fontSize="10"
                fill="#627188"
              >
                {c.date.slice(5)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
