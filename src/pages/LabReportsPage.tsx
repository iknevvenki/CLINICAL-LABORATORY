import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calculator,
  CheckCircle2,
  Clock,
  Edit3,
  FilePlus2,
  FileText,
  FlaskConical,
  Plus,
  Printer,
  Save,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useLabSuite } from '../context/LabSuiteContext';
import type { LabReport, LabTestMaster, LabTestParameter, ResultFlag } from '../types/lab';
import {
  attachDefaultIndianTemplate,
  buildResultsForTest,
  evaluateResultFlag,
  INDIAN_LAB_TEMPLATES,
} from '../data/indianLabTemplates';
import {
  applyReportAutoCalculations,
  CALCULATED_PARAM_FORMULAS,
  getReportCalculationNotes,
} from '../lib/clinicalCalculations';
import {
  getIcmrDisclaimerForTest,
  GLOBAL_ICMR_REPORT_FOOTER_DISCLAIMER,
} from '../data/icmrDisclaimers';
import { formatINR, nowTimestamp } from '../utils/format';
import { KpiCard, Modal, PageTabs, StatusLabel } from '../components/ui/CommonUI';
import { OfflineAutocorrectButton, VoiceAssistantButton } from '../components/ui/VoiceAssistantButton';

const MAIN_TABS = [
  'Lab Report Register',
  'Basic Test Templates',
  'New / Edit Report Page',
  'Report Editor & Print',
];

const emptyParam = (): LabTestParameter => ({
  id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  name: '',
  unit: '',
  refRangeMale: '',
  refRangeFemale: '',
  method: 'Automated Analyzer',
});

export const LabReportsPage: React.FC = () => {
  const {
    labReports,
    bills,
    tests,
    doctors,
    departments,
    hospitalProfile,
    selectedReportId,
    activeTabHint,
    saveLabReport,
    deleteLabReport,
    saveTest,
    deleteTest,
    createReportFromBill,
    createReportForTests,
    openLabReport,
    showToast,
  } = useLabSuite();

  const resolveMainTab = (hint: string | null) => {
    if (hint === 'editor') return 'Report Editor & Print';
    if (hint === 'templates') return 'Basic Test Templates';
    if (hint === 'builder') return 'New / Edit Report Page';
    return 'Lab Report Register';
  };

  const [mainTab, setMainTab] = useState<string>(() => resolveMainTab(activeTabHint));
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Verified' | 'Draft' | 'Pending'>('All');
  const [templateSearch, setTemplateSearch] = useState('');

  // Editor state
  const [editorMode, setEditorMode] = useState<'edit' | 'preview'>('edit');
  const [draft, setDraft] = useState<LabReport | null>(() => {
    const found = labReports.find((r) => r.id === selectedReportId) ?? labReports[0] ?? null;
    return found ? JSON.parse(JSON.stringify(found)) : null;
  });
  const [isDirty, setIsDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string>('');
  const [addPanelTestId, setAddPanelTestId] = useState(tests[0]?.id ?? '');

  // New / Edit Report Page Template Builder state
  const [bEditingId, setBEditingId] = useState<string | undefined>(undefined);
  const [bCode, setBCode] = useState(() => `LAB-${Math.floor(100 + Math.random() * 899)}`);
  const [bName, setBName] = useState('');
  const [bSection, setBSection] = useState(departments[0]?.name ?? 'Biochemistry');
  const [bSampleType, setBSampleType] = useState('Serum');
  const [bContainer, setBContainer] = useState('SST / Plain Red-Top Tube (3 mL)');
  const [bTat, setBTat] = useState('3 hrs');
  const [bOpRate, setBOpRate] = useState('500');
  const [bIpRate, setBIpRate] = useState('600');
  const [bGst, setBGst] = useState('0');
  const [bActive, setBActive] = useState(true);
  const [bInterpretation, setBInterpretation] = useState(
    'Correlate clinically with patient history and Indian NABL/ICMR reference intervals.'
  );
  const [bParams, setBParams] = useState<LabTestParameter[]>([emptyParam()]);

  // Generate report modal
  const [genOpen, setGenOpen] = useState(false);
  const [genMode, setGenMode] = useState<'tests' | 'bill'>('tests');
  const [genPatient, setGenPatient] = useState('');
  const [genUhid, setGenUhid] = useState('');
  const [genAge, setGenAge] = useState('38');
  const [genSex, setGenSex] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [genDoctor, setGenDoctor] = useState(doctors[0]?.name ?? 'Dr. K. Raghavan');
  const [genTestIds, setGenTestIds] = useState<string[]>(tests[0] ? [tests[0].id] : []);
  const [genTestQuery, setGenTestQuery] = useState('');
  const [genBillId, setGenBillId] = useState(bills[0]?.id ?? '');

  useEffect(() => {
    if (activeTabHint) {
      setMainTab(resolveMainTab(activeTabHint));
    }
  }, [activeTabHint]);

  useEffect(() => {
    const found = labReports.find((r) => r.id === selectedReportId);
    if (found) {
      setDraft(JSON.parse(JSON.stringify(found)));
      setIsDirty(false);
      setLastSavedAt(found.reportedAt);
      setEditorMode(found.status === 'Verified' ? 'preview' : 'edit');
    }
    // Intentionally keyed only on selectedReportId so typing results isn't overwritten.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedReportId]);

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    return labReports.filter((r) => {
      const matchSt = statusFilter === 'All' || r.status === statusFilter;
      const matchQ =
        !q ||
        r.reportNo.toLowerCase().includes(q) ||
        r.billNo.toLowerCase().includes(q) ||
        r.uhid.toLowerCase().includes(q) ||
        r.patientName.toLowerCase().includes(q) ||
        r.tests.some((t) => t.testName.toLowerCase().includes(q) || t.testCode.toLowerCase().includes(q));
      return matchSt && matchQ;
    });
  }, [labReports, search, statusFilter]);

  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    return tests
      .map(attachDefaultIndianTemplate)
      .filter(
        (t) =>
          !q ||
          t.name.toLowerCase().includes(q) ||
          t.code.toLowerCase().includes(q) ||
          t.section.toLowerCase().includes(q)
      );
  }, [tests, templateSearch]);

  const verifiedCount = labReports.filter((r) => r.status === 'Verified').length;
  const pendingCount = labReports.filter((r) => r.status !== 'Verified').length;
  const templatesReadyCount = tests.filter((t) => (attachDefaultIndianTemplate(t).parameters?.length ?? 0) > 0).length;

  const loadTemplateIntoBuilder = (test?: LabTestMaster) => {
    if (!test) {
      setBEditingId(undefined);
      setBCode(`LAB-${Math.floor(100 + Math.random() * 899)}`);
      setBName('');
      setBSection(departments[0]?.name ?? 'Biochemistry');
      setBSampleType('Serum');
      setBContainer('SST / Plain Red-Top Tube (3 mL)');
      setBTat('3 hrs');
      setBOpRate('500');
      setBIpRate('600');
      setBGst('0');
      setBActive(true);
      setBInterpretation('Correlate clinically with patient history and Indian NABL/ICMR reference intervals.');
      setBParams([emptyParam()]);
      setMainTab('New / Edit Report Page');
      return;
    }
    const enriched = attachDefaultIndianTemplate(test);
    setBEditingId(test.id);
    setBCode(test.code);
    setBName(test.name);
    setBSection(test.section);
    setBSampleType(test.sampleType);
    setBContainer(enriched.specimenContainer ?? '');
    setBTat(test.tat);
    setBOpRate(String(test.opRate));
    setBIpRate(String(test.ipRate));
    setBGst(String(test.gstPercent ?? 0));
    setBActive(test.active);
    setBInterpretation(enriched.interpretationNote ?? '');
    setBParams((enriched.parameters ?? []).length > 0 ? enriched.parameters!.map((p) => ({ ...p })) : [emptyParam()]);
    setMainTab('New / Edit Report Page');
  };

  const applyIndianPresetInBuilder = () => {
    const key = bCode.trim().toUpperCase();
    const matched = INDIAN_LAB_TEMPLATES[key];
    if (matched) {
      setBContainer(matched.specimenContainer ?? bContainer);
      setBInterpretation(matched.interpretationNote ?? bInterpretation);
      setBParams(matched.parameters.map((p) => ({ ...p })));
      showToast(`Loaded Indian guideline preset for ${key}.`);
      return;
    }
    const fallback = attachDefaultIndianTemplate({
      id: 'tmp',
      code: key || 'LAB-NEW',
      name: bName || 'New Investigation',
      section: bSection,
      sampleType: bSampleType,
      tat: bTat,
      opRate: Number(bOpRate) || 0,
      ipRate: Number(bIpRate) || 0,
      gstPercent: Number(bGst) || 0,
      active: true,
    });
    setBContainer(fallback.specimenContainer ?? bContainer);
    setBInterpretation(fallback.interpretationNote ?? bInterpretation);
    setBParams((fallback.parameters ?? [emptyParam()]).map((p) => ({ ...p })));
    showToast(`Applied standard Indian template structure for ${bSection}.`, 'info');
  };

  const updateBuilderParam = (id: string, patch: Partial<LabTestParameter>) => {
    setBParams((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const handleSaveTemplatePage = (generateSampleAfter: boolean) => {
    if (!bCode.trim() || !bName.trim()) {
      showToast('Please enter Test Code and Test Name.', 'error');
      return;
    }
    const cleanedParams = bParams
      .filter((p) => p.name.trim().length > 0)
      .map((p) => ({
        ...p,
        name: p.name.trim(),
        unit: p.unit.trim() || '—',
        refRangeMale: p.refRangeMale.trim() || '—',
        refRangeFemale: p.refRangeFemale.trim() || p.refRangeMale.trim() || '—',
        method: p.method?.trim() || 'Automated Analyzer',
      }));
    if (cleanedParams.length === 0) {
      showToast('Add at least one report parameter before saving.', 'error');
      return;
    }
    const saved = saveTest({
      id: bEditingId,
      code: bCode.trim().toUpperCase(),
      name: bName.trim(),
      section: bSection,
      sampleType: bSampleType.trim() || 'Serum',
      specimenContainer: bContainer.trim() || undefined,
      tat: bTat.trim() || '3 hrs',
      opRate: Math.max(0, Number(bOpRate) || 0),
      ipRate: Math.max(0, Number(bIpRate) || 0),
      gstPercent: Math.max(0, Number(bGst) || 0),
      active: bActive,
      parameters: cleanedParams,
      interpretationNote: bInterpretation.trim() || undefined,
    });
    setBEditingId(saved.id);
    if (generateSampleAfter) {
      const report = createReportForTests({
        patientName: 'Sample Patient (New Template)',
        age: 35,
        sex: 'Male',
        referredDoctor: doctors[0]?.name ?? 'Dr. K. Raghavan',
        referredDept: doctors[0]?.department ?? 'General Medicine',
        testIds: [saved.id],
      });
      setDraft(JSON.parse(JSON.stringify(report)));
      setIsDirty(false);
      setLastSavedAt(report.reportedAt);
      setEditorMode('edit');
      setMainTab('Report Editor & Print');
    }
  };

  const updateDraftField = (patch: Partial<LabReport>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next: LabReport = JSON.parse(JSON.stringify({ ...prev, ...patch }));
      if (patch.age !== undefined || patch.sex !== undefined) {
        applyReportAutoCalculations(next);
      }
      return next;
    });
    setIsDirty(true);
  };

  const updateParamValue = (sectionIdx: number, paramIdx: number, value: string) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next: LabReport = JSON.parse(JSON.stringify(prev));
      const item = next.tests[sectionIdx].results[paramIdx];
      item.value = value;
      item.flag = evaluateResultFlag(value, item.lowNormal, item.highNormal);
      applyReportAutoCalculations(next, item.paramId);
      return next;
    });
    setIsDirty(true);
  };

  const handleRecalculateAll = () => {
    if (!draft) return;
    const cloned: LabReport = JSON.parse(JSON.stringify(draft));
    const { report, calculatedIds } = applyReportAutoCalculations(cloned);
    setDraft(report);
    setIsDirty(true);
    showToast(
      calculatedIds.length > 0
        ? `Auto-calculated ${calculatedIds.length} derived parameter(s) (Lipid, eGFR, HbA1c eAG, LFT, CBC, Iron/PT).`
        : 'Enter base values (e.g., TC/TG/HDL, Creatinine, HbA1c, Bilirubin) to auto-calculate.',
      calculatedIds.length > 0 ? 'success' : 'info'
    );
  };

  const calcMeta = useMemo(
    () => (draft ? getReportCalculationNotes(draft) : { formulas: CALCULATED_PARAM_FORMULAS, notes: {} }),
    [draft]
  );

  const updateParamMeta = (
    sectionIdx: number,
    paramIdx: number,
    patch: Partial<LabReport['tests'][number]['results'][number]>
  ) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next: LabReport = JSON.parse(JSON.stringify(prev));
      Object.assign(next.tests[sectionIdx].results[paramIdx], patch);
      return next;
    });
    setIsDirty(true);
  };

  const updateParamFlag = (sectionIdx: number, paramIdx: number, flag: ResultFlag) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next: LabReport = JSON.parse(JSON.stringify(prev));
      next.tests[sectionIdx].results[paramIdx].flag = flag;
      return next;
    });
    setIsDirty(true);
  };

  const addCustomResultParam = (sectionIdx: number) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next: LabReport = JSON.parse(JSON.stringify(prev));
      next.tests[sectionIdx].results.push({
        paramId: `cp-${Date.now()}`,
        name: 'New Parameter',
        value: '',
        unit: '—',
        refRange: '—',
        flag: 'Pending',
        method: 'Automated',
      });
      return next;
    });
    setIsDirty(true);
  };

  const removeResultParam = (sectionIdx: number, paramIdx: number) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next: LabReport = JSON.parse(JSON.stringify(prev));
      next.tests[sectionIdx].results = next.tests[sectionIdx].results.filter((_, i) => i !== paramIdx);
      return next;
    });
    setIsDirty(true);
  };

  const handleAddPanelToDraft = () => {
    if (!draft || !addPanelTestId) return;
    const master = tests.find((t) => t.id === addPanelTestId);
    if (!master) return;
    if (draft.tests.some((t) => t.testCode === master.code)) {
      showToast(`${master.code} is already included in this report.`, 'info');
      return;
    }
    const enriched = attachDefaultIndianTemplate(master);
    setDraft({
      ...draft,
      tests: [
        ...draft.tests,
        {
          testCode: enriched.code,
          testName: enriched.name,
          section: enriched.section,
          sampleType: enriched.sampleType,
          results: buildResultsForTest(enriched, draft.sex),
          interpretationNote: enriched.interpretationNote,
        },
      ],
    });
    setIsDirty(true);
    showToast(`Added ${enriched.name} to report.`);
  };

  const handleRemovePanel = (sectionIdx: number) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tests: prev.tests.filter((_, i) => i !== sectionIdx),
      };
    });
    setIsDirty(true);
  };

  const extraVocab = useMemo(
    () => [
      ...tests.map((t) => t.name),
      ...(draft?.tests.flatMap((sec) => sec.results.map((r) => r.name)) ?? []),
    ],
    [tests, draft]
  );

  const reportVoiceContext = useMemo(
    () => ({
      patientName: draft?.patientName ?? '',
      parameters:
        draft?.tests.flatMap((sec) =>
          sec.results.map((r) => ({
            testCode: sec.testCode,
            paramName: r.name,
            unit: r.unit,
            refRange: r.refRange,
          }))
        ) ?? [],
    }),
    [draft]
  );

  const applyVoiceToReport = (parsed: Record<string, unknown>) => {
    if (!draft) return;
    let filledCount = 0;
    setDraft((prev) => {
      if (!prev) return prev;
      const next: LabReport = JSON.parse(JSON.stringify(prev));
      if (typeof parsed.patientName === 'string' && parsed.patientName.trim()) {
        next.patientName = parsed.patientName.trim();
      }
      if (typeof parsed.age === 'number' && parsed.age > 0) {
        next.age = Math.round(parsed.age);
      }
      if (parsed.sex === 'Male' || parsed.sex === 'Female' || parsed.sex === 'Other') {
        next.sex = parsed.sex;
      }
      if (typeof parsed.remarks === 'string' && parsed.remarks.trim()) {
        next.remarks = parsed.remarks.trim();
      }
      if (typeof parsed.verifiedBy === 'string' && parsed.verifiedBy.trim()) {
        next.verifiedBy = parsed.verifiedBy.trim();
      }
      if (Array.isArray(parsed.results)) {
        for (const r of parsed.results) {
          const item = r as { paramName?: string; value?: string; flag?: string };
          const pName = (item.paramName ?? '').toLowerCase().trim();
          const val = String(item.value ?? '').trim();
          if (!pName || !val) continue;
          for (const sec of next.tests) {
            const target = sec.results.find(
              (x) =>
                x.name.toLowerCase() === pName ||
                x.name.toLowerCase().includes(pName) ||
                pName.includes(x.name.toLowerCase())
            );
            if (target) {
              target.value = val;
              if (
                item.flag === 'Normal' ||
                item.flag === 'Low' ||
                item.flag === 'High' ||
                item.flag === 'Abnormal'
              ) {
                target.flag = item.flag;
              } else {
                target.flag = evaluateResultFlag(val, target.lowNormal, target.highNormal);
              }
              filledCount++;
              break;
            }
          }
        }
      }
      applyReportAutoCalculations(next);
      return next;
    });
    setIsDirty(true);
    showToast(
      typeof parsed.summary === 'string'
        ? parsed.summary
        : `Voice AI filled ${filledCount} parameter(s). Click Save Results to save.`
    );
  };

  const handleSaveDraft = (status: 'Draft' | 'Verified', printAfter = false) => {
    if (!draft) return;
    const ts = nowTimestamp();
    const updated: LabReport = {
      ...draft,
      status,
      reportedAt: ts,
    };
    setDraft(updated);
    setIsDirty(false);
    setLastSavedAt(ts);
    saveLabReport(updated);
    if (status === 'Verified' || printAfter) {
      setEditorMode('preview');
    }
    if (printAfter) {
      window.setTimeout(() => window.print(), 140);
    }
  };

  const handleGenerateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (genMode === 'bill') {
      if (!genBillId) return;
      createReportFromBill(genBillId);
      setGenOpen(false);
      setMainTab('Report Editor & Print');
      return;
    }
    if (genTestIds.length === 0) {
      showToast('Select at least one test to generate a report page.', 'error');
      return;
    }
    createReportForTests({
      patientName: genPatient.trim() || 'Walk-in Patient',
      uhid: genUhid,
      age: Number(genAge) || 35,
      sex: genSex,
      referredDoctor: genDoctor,
      referredDept: doctors.find((d) => d.name === genDoctor)?.department ?? 'General Medicine',
      testIds: genTestIds,
    });
    setGenOpen(false);
    setGenPatient('');
    setGenUhid('');
    setMainTab('Report Editor & Print');
  };

  const toggleGenTest = (id: string) => {
    setGenTestIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const flagStyle = (flag: ResultFlag) => {
    if (flag === 'High') return 'bg-[#FFF1F2] text-[#9F1239]';
    if (flag === 'Low') return 'bg-[#FFFBEB] text-[#92400E]';
    if (flag === 'Abnormal') return 'bg-[#FFF1F2] text-[#9F1239]';
    if (flag === 'Pending') return 'bg-[#F1F5F9] text-[#627188]';
    return 'bg-[#ECFDF5] text-[#065F46]';
  };

  return (
    <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      {/* Page Header */}
      <section className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#1E293B] tracking-tight">Lab Reports & Diagnostic Results</h1>
          <p className="text-[14px] text-[#475569]">
            NABL / ICMR Indian guideline report templates, result entry & print-ready patient reports
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadTemplateIntoBuilder(undefined)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] clinical-shadow cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Test Report Page</span>
          </button>
          <button
            type="button"
            onClick={() => setMainTab('Basic Test Templates')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#1E293B] text-[13px] font-semibold hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
          >
            <FlaskConical className="w-4 h-4 text-[#0C4A6E]" />
            <span>Templates</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setGenOpen(true);
              setGenTestIds(tests[0] ? [tests[0].id] : []);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] clinical-shadow cursor-pointer whitespace-nowrap"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>Generate Patient Report</span>
          </button>
        </div>
      </section>

      <div className="no-print">
        <PageTabs tabs={MAIN_TABS} activeTab={mainTab} onChange={setMainTab} />
      </div>

      {/* KPI Cards (hidden during print & editors) */}
      {(mainTab === 'Lab Report Register' || mainTab === 'Basic Test Templates') && (
        <section className="no-print grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            title="Total Lab Reports"
            value={`${labReports.length}`}
            badgeText="Register"
            badgeVariant="primary"
            subtitle="Generated patient report sheets"
            icon={<FileText className="w-4 h-4" />}
            iconBg="bg-[#E0F2FE]"
            iconColor="text-[#0C4A6E]"
          />
          <KpiCard
            title="Verified Reports"
            value={`${verifiedCount}`}
            badgeText="NABL Ready"
            badgeVariant="success"
            subtitle="Signed off for patient dispatch"
            icon={<CheckCircle2 className="w-4 h-4" />}
            iconBg="bg-[#ECFDF5]"
            iconColor="text-[#065F46]"
          />
          <KpiCard
            title="Pending / Draft"
            value={`${pendingCount}`}
            badgeText="Awaiting Entry"
            badgeVariant="warning"
            subtitle="Open drafts for result entry"
            icon={<Clock className="w-4 h-4" />}
            iconBg="bg-[#FFFBEB]"
            iconColor="text-[#92400E]"
          />
          <KpiCard
            title="Indian Test Templates"
            value={`${templatesReadyCount}`}
            badgeText="ICMR / NABL"
            badgeVariant="secondary"
            subtitle="Default parameters configured"
            icon={<FlaskConical className="w-4 h-4" />}
            iconBg="bg-[#CCFBF1]"
            iconColor="text-[#115E59]"
          />
        </section>
      )}

      {/* TAB 1: Report Register */}
      {mainTab === 'Lab Report Register' && (
        <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-[#627188] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search patient, UHID, bill no, or test..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30"
              />
            </div>
            <div className="inline-flex items-center p-1 rounded-lg bg-[#F1F5F9] gap-1">
              {(['All', 'Verified', 'Draft', 'Pending'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-[6px] text-[12px] font-medium cursor-pointer whitespace-nowrap ${
                    statusFilter === st ? 'bg-white text-[#0C4A6E] shadow-sm font-semibold' : 'text-[#475569] hover:text-[#1E293B]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Report No</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Bill / Sample ID</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Patient & UHID</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Tests Included</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Reported At</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredReports.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 px-4 text-center">
                      <p className="text-[14px] font-semibold text-[#1E293B]">No lab reports yet</p>
                      <p className="text-[12px] text-[#627188] mt-1">
                        Generate a patient report from a test template or a new lab bill to start entering results.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredReports.map((rpt) => {
                    const abnormalCount = rpt.tests.reduce(
                      (acc, t) => acc + t.results.filter((x) => x.flag === 'High' || x.flag === 'Low' || x.flag === 'Abnormal').length,
                      0
                    );
                    return (
                      <tr key={rpt.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-4 font-mono text-[12px] font-semibold text-[#0C4A6E] whitespace-nowrap">
                          {rpt.reportNo}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-mono text-[12px] text-[#1E293B]">{rpt.billNo}</p>
                          <p className="font-mono text-[11px] text-[#627188]">{rpt.sampleId}</p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="text-[13px] font-semibold text-[#1E293B]">{rpt.patientName}</p>
                          <p className="font-mono text-[11px] text-[#627188]">{rpt.uhid} · {rpt.age}Y / {rpt.sex[0]}</p>
                        </td>
                        <td className="py-3 px-4 text-[12px] text-[#475569]">
                          <p className="font-medium text-[#1E293B]">
                            {rpt.tests.map((t) => t.testCode.replace('LAB-', '')).join(', ')}
                          </p>
                          {abnormalCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-[#9F1239] mt-0.5">
                              <AlertTriangle className="w-3 h-3" />
                              {abnormalCount} out-of-range
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-[12px] text-[#475569] whitespace-nowrap">{rpt.reportedAt}</td>
                        <td className="py-3 px-4 whitespace-nowrap"><StatusLabel status={rpt.status} /></td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                openLabReport(rpt.id);
                                setEditorMode('edit');
                                setMainTab('Report Editor & Print');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#CBD5E1] text-[12px] font-medium text-[#0C4A6E] hover:bg-[#E0F2FE] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Open</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                openLabReport(rpt.id);
                                setEditorMode('preview');
                                setMainTab('Report Editor & Print');
                              }}
                              aria-label={`Print ${rpt.reportNo}`}
                              className="p-1.5 rounded-lg text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0C4A6E] cursor-pointer"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deleteLabReport(rpt.id);
                                if (draft?.id === rpt.id) setDraft(null);
                              }}
                              title={`Delete ${rpt.reportNo}`}
                              aria-label={`Delete report ${rpt.reportNo}`}
                              className="p-1.5 rounded-lg text-[#9F1239] hover:bg-[#FFF1F2] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: Default Indian-Guideline Test Report Templates */}
      {mainTab === 'Basic Test Templates' && (
        <section className="space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-[10px] p-4 clinical-shadow flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-96">
              <Search className="w-4 h-4 text-[#627188] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={templateSearch}
                onChange={(e) => setTemplateSearch(e.target.value)}
                placeholder="Search any basic test (CBC, Lipid, HbA1c, TFT, LFT, RFT, Urine...)"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30"
              />
            </div>
            <p className="text-[12px] text-[#627188]">
              {filteredTemplates.length} tests with Indian NABL / ICMR reference ranges ready to generate
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredTemplates.map((t) => {
              const params = t.parameters ?? [];
              return (
                <article
                  key={t.id}
                  className="bg-white border border-[#E2E8F0] rounded-[10px] p-5 clinical-shadow flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[11px] font-semibold text-[#0C4A6E]">{t.code}</span>
                        <h3 className="text-[15px] font-semibold text-[#1E293B]">{t.name}</h3>
                      </div>
                      <StatusLabel status={`${params.length} params`} variant="secondary" />
                    </div>
                    <p className="text-[12px] text-[#627188]">
                      {t.section} · {t.sampleType} · TAT {t.tat}
                    </p>
                    {params.length > 0 && (
                      <div className="border-t border-[#E2E8F0] pt-2 space-y-1">
                        {params.slice(0, 4).map((p) => (
                          <div key={p.id} className="flex justify-between gap-2 text-[12px]">
                            <span className="text-[#475569] truncate">{p.name}</span>
                            <span className="font-mono text-[#1E293B] whitespace-nowrap tabular-nums">
                              {p.refRangeMale} {p.unit !== '—' ? p.unit : ''}
                            </span>
                          </div>
                        ))}
                        {params.length > 4 && (
                          <p className="text-[11px] text-[#627188]">+ {params.length - 4} more parameters</p>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => loadTemplateIntoBuilder(t)}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white border border-[#CBD5E1] text-[#0C4A6E] text-[12px] font-semibold hover:bg-[#E0F2FE] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Template</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const created = createReportForTests({
                          patientName: 'Sample Patient (Template Preview)',
                          age: 35,
                          sex: 'Male',
                          referredDoctor: doctors[0]?.name ?? 'Dr. K. Raghavan',
                          referredDept: doctors[0]?.department ?? 'General Medicine',
                          testIds: [t.id],
                        });
                        setDraft(JSON.parse(JSON.stringify(created)));
                        setIsDirty(false);
                        setLastSavedAt(created.reportedAt);
                        setEditorMode('edit');
                        setMainTab('Report Editor & Print');
                      }}
                      className="flex-1 py-2 px-3 rounded-lg bg-[#0C4A6E] text-white text-[12px] font-semibold hover:bg-[#0F766E] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Generate Report
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTest(t.id)}
                      title={`Delete template ${t.code}`}
                      aria-label={`Delete template ${t.code}`}
                      className="p-2 rounded-lg border border-[#FECDD3] text-[#9F1239] hover:bg-[#FFF1F2] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 3: NEW / EDIT REPORT PAGE TEMPLATE BUILDER */}
      {mainTab === 'New / Edit Report Page' && (
        <section className="space-y-6">
          <div className="bg-white border border-[#E2E8F0] rounded-[10px] p-5 clinical-shadow space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
              <div>
                <h2 className="text-[18px] font-bold text-[#1E293B]">
                  {bEditingId ? `Edit Report Template — ${bCode}` : 'Create New Test Report Page'}
                </h2>
                <p className="text-[13px] text-[#627188]">
                  Configure test name, sample info, OP/IP tariff rates, report parameters, and reference intervals. Saved templates sync automatically with Lab Billing and Lab Test Master.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={bEditingId ?? ''}
                  onChange={(e) => {
                    const id = e.target.value;
                    if (!id) {
                      loadTemplateIntoBuilder(undefined);
                    } else {
                      const found = tests.find((t) => t.id === id);
                      if (found) loadTemplateIntoBuilder(found);
                    }
                  }}
                  className="px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[13px] max-w-[260px]"
                >
                  <option value="">+ Create Brand-New Test</option>
                  {tests.map((t) => (
                    <option key={t.id} value={t.id}>
                      Edit: {t.code} — {t.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={applyIndianPresetInBuilder}
                  className="px-3 py-2 rounded-lg border border-[#0C4A6E]/30 bg-white text-[#0C4A6E] text-[12px] font-semibold hover:bg-[#E0F2FE] cursor-pointer whitespace-nowrap"
                >
                  Load Indian Default
                </button>
              </div>
            </div>

            {/* Test Identity, Sample Info & Rates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Test Code *</label>
                <input
                  value={bCode}
                  onChange={(e) => setBCode(e.target.value)}
                  placeholder="e.g., LAB-IRON"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Name of Test / Investigation *</label>
                <input
                  value={bName}
                  onChange={(e) => setBName(e.target.value)}
                  placeholder="e.g., Serum Iron Profile / Dengue NS1"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Department / Section</label>
                <select
                  value={bSection}
                  onChange={(e) => setBSection(e.target.value)}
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
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Sample Type</label>
                <input
                  value={bSampleType}
                  onChange={(e) => setBSampleType(e.target.value)}
                  placeholder="Serum / Whole Blood / Urine"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Specimen Container / Collection Info</label>
                <input
                  value={bContainer}
                  onChange={(e) => setBContainer(e.target.value)}
                  placeholder="e.g., EDTA Purple-Top Tube (2 mL) · Fasting 8-12 hrs"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Turnaround Time (TAT)</label>
                <input
                  value={bTat}
                  onChange={(e) => setBTat(e.target.value)}
                  placeholder="e.g., 3 hrs"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">OP Rate (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={bOpRate}
                  onChange={(e) => setBOpRate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">IP Rate (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={bIpRate}
                  onChange={(e) => setBIpRate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">GST %</label>
                <select
                  value={bGst}
                  onChange={(e) => setBGst(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white"
                >
                  <option value="0">0% (Exempt Diagnostic)</option>
                  <option value="5">5%</option>
                  <option value="12">12%</option>
                  <option value="18">18%</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-[13px] font-medium text-[#1E293B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bActive}
                    onChange={(e) => setBActive(e.target.checked)}
                    className="w-4 h-4 accent-[#0F766E]"
                  />
                  <span>Active for Billing &amp; Reports</span>
                </label>
              </div>
            </div>

            {/* Parameters & Reference Values Editor */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[15px] font-semibold text-[#0C4A6E]">
                    Report Parameters &amp; Biological Reference Values
                  </h3>
                  <p className="text-[12px] text-[#627188]">
                    Set units, male/female reference intervals, and numeric Low/High bounds for automatic flagging
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBParams((prev) => [...prev, emptyParam()])}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F766E] text-white text-[12px] font-semibold hover:bg-[#0C4A6E] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Parameter</span>
                </button>
              </div>

              <div className="overflow-x-auto border border-[#E2E8F0] rounded-lg">
                <table className="w-full text-left border-collapse min-w-[820px]">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-2.5 px-2 text-[11px] font-semibold text-[#475569]">Parameter Name *</th>
                      <th className="py-2.5 px-2 text-[11px] font-semibold text-[#475569] w-24">Unit</th>
                      <th className="py-2.5 px-2 text-[11px] font-semibold text-[#475569]">Male Ref. Range</th>
                      <th className="py-2.5 px-2 text-[11px] font-semibold text-[#475569]">Female Ref. Range</th>
                      <th className="py-2.5 px-2 text-[11px] font-semibold text-[#475569] w-20">Low</th>
                      <th className="py-2.5 px-2 text-[11px] font-semibold text-[#475569] w-20">High</th>
                      <th className="py-2.5 px-2 text-[11px] font-semibold text-[#475569]">Method</th>
                      <th className="py-2.5 px-2 w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] bg-white">
                    {bParams.map((p) => (
                      <tr key={p.id}>
                        <td className="p-1.5">
                          <input
                            value={p.name}
                            onChange={(e) => updateBuilderParam(p.id, { name: e.target.value })}
                            placeholder="e.g., Serum Iron"
                            className="w-full px-2.5 py-1.5 rounded border border-[#CBD5E1] text-[12px]"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            value={p.unit}
                            onChange={(e) => updateBuilderParam(p.id, { unit: e.target.value })}
                            placeholder="µg/dL"
                            className="w-full px-2 py-1.5 rounded border border-[#CBD5E1] text-[12px] font-mono"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            value={p.refRangeMale}
                            onChange={(e) => updateBuilderParam(p.id, { refRangeMale: e.target.value })}
                            placeholder="65 - 175"
                            className="w-full px-2 py-1.5 rounded border border-[#CBD5E1] text-[12px]"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            value={p.refRangeFemale}
                            onChange={(e) => updateBuilderParam(p.id, { refRangeFemale: e.target.value })}
                            placeholder="50 - 170"
                            className="w-full px-2 py-1.5 rounded border border-[#CBD5E1] text-[12px]"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            step="any"
                            value={p.lowNormal ?? ''}
                            onChange={(e) =>
                              updateBuilderParam(p.id, {
                                lowNormal: e.target.value === '' ? undefined : Number(e.target.value),
                              })
                            }
                            placeholder="Min"
                            className="w-full px-2 py-1.5 rounded border border-[#CBD5E1] text-[12px] font-mono tabular-nums"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            step="any"
                            value={p.highNormal ?? ''}
                            onChange={(e) =>
                              updateBuilderParam(p.id, {
                                highNormal: e.target.value === '' ? undefined : Number(e.target.value),
                              })
                            }
                            placeholder="Max"
                            className="w-full px-2 py-1.5 rounded border border-[#CBD5E1] text-[12px] font-mono tabular-nums"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            value={p.method ?? ''}
                            onChange={(e) => updateBuilderParam(p.id, { method: e.target.value })}
                            placeholder="Method"
                            className="w-full px-2 py-1.5 rounded border border-[#CBD5E1] text-[12px]"
                          />
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setBParams((prev) => (prev.length > 1 ? prev.filter((x) => x.id !== p.id) : prev))
                            }
                            disabled={bParams.length <= 1}
                            className="p-1.5 rounded text-[#9F1239] hover:bg-[#FFF1F2] disabled:opacity-30 cursor-pointer"
                            aria-label="Delete parameter"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[12px] font-medium text-[#475569]">Clinical Interpretation / Guideline Note</label>
                <OfflineAutocorrectButton
                  value={bInterpretation}
                  extraVocab={extraVocab}
                  onCorrected={(corrected, count) => {
                    setBInterpretation(corrected);
                    showToast(count > 0 ? `Offline library fixed ${count} word(s).` : 'No spelling issues found.', 'info');
                  }}
                />
              </div>
              <textarea
                rows={2}
                value={bInterpretation}
                onChange={(e) => setBInterpretation(e.target.value)}
                placeholder="Appears below this test section on the printed A4 report..."
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
              />
            </div>

            {/* Action Buttons */}
            <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
              <div className="text-[12px] text-[#627188]">
                Tariff preview: <strong className="text-[#0C4A6E]">OP {formatINR(Number(bOpRate) || 0)}</strong> ·{' '}
                <strong className="text-[#0C4A6E]">IP {formatINR(Number(bIpRate) || 0)}</strong> ·{' '}
                {bParams.filter((p) => p.name.trim()).length} parameter(s)
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {bEditingId && (
                  <button
                    type="button"
                    onClick={() => {
                      deleteTest(bEditingId);
                      loadTemplateIntoBuilder(undefined);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#FECDD3] text-[#9F1239] text-[13px] font-semibold hover:bg-[#FFF1F2] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete Template</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSaveTemplatePage(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{bEditingId ? 'Update Report Template' : 'Save New Report Page'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveTemplatePage(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] clinical-shadow cursor-pointer"
                >
                  <FilePlus2 className="w-4 h-4" />
                  <span>Save &amp; Open Report Entry</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: Report Editor & NABL Print Preview */}
      {mainTab === 'Report Editor & Print' && draft && (
        <div className="flex flex-col gap-4">
          {/* Toolbar */}
          <section className="no-print max-w-[900px] w-full mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMainTab('Lab Report Register')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-[12px] font-medium text-[#1E293B] hover:bg-[#F8FAFC] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Register</span>
              </button>
              <div className="inline-flex items-center p-1 rounded-lg bg-[#E2E8F0] gap-1">
                <button
                  type="button"
                  onClick={() => setEditorMode('edit')}
                  className={`px-3 py-1 rounded-[6px] text-[12px] font-semibold cursor-pointer ${
                    editorMode === 'edit' ? 'bg-white text-[#0C4A6E] shadow-sm' : 'text-[#475569]'
                  }`}
                >
                  Edit Results
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode('preview')}
                  className={`px-3 py-1 rounded-[6px] text-[12px] font-semibold cursor-pointer ${
                    editorMode === 'preview' ? 'bg-white text-[#0C4A6E] shadow-sm' : 'text-[#475569]'
                  }`}
                >
                  Print Preview (NABL)
                </button>
              </div>
              <StatusLabel status={draft.status} />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isDirty ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFBEB] text-[#92400E] text-[11px] font-semibold">
                  Unsaved changes
                </span>
              ) : (
                lastSavedAt && (
                  <span className="text-[11px] text-[#047857] font-medium">
                    Saved {lastSavedAt}
                  </span>
                )
              )}
              <VoiceAssistantButton
                mode="lab-report"
                label="Voice AI"
                compact
                context={reportVoiceContext}
                extraVocab={extraVocab}
                examples={[
                  'Hemoglobin 13.4, WBC 7600, Platelets 2.5 lakh, remarks correlate clinically',
                  'Fasting glucose 112 high, HbA1c 6.4 borderline, repeat in 3 months',
                ]}
                onApply={applyVoiceToReport}
              />
              <button
                type="button"
                onClick={() => handleSaveDraft('Draft')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-[12px] font-semibold hover:bg-[#0C4A6E] clinical-shadow cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Results</span>
              </button>
              <button
                type="button"
                onClick={() => handleSaveDraft('Verified')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0C4A6E] text-white text-[12px] font-semibold hover:bg-[#0F766E] cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Verify &amp; Finalize</span>
              </button>
              <button
                type="button"
                onClick={() => handleSaveDraft(draft.status === 'Verified' ? 'Verified' : 'Draft', true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#0C4A6E] text-[12px] font-semibold hover:bg-[#E0F2FE] cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Save &amp; Print</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteLabReport(draft.id);
                  setDraft(null);
                  setMainTab('Lab Report Register');
                }}
                title="Delete this report"
                aria-label="Delete report"
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-white border border-[#FECDD3] text-[#9F1239] text-[12px] font-semibold hover:bg-[#FFF1F2] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
            </div>
          </section>

          {editorMode === 'edit' ? (
            <section className="max-w-[900px] w-full mx-auto bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow p-6 space-y-6">
              {/* Patient Header Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pb-4 border-b border-[#E2E8F0]">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#627188] mb-1">Patient Name</label>
                  <input
                    value={draft.patientName}
                    onChange={(e) => updateDraftField({ patientName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#627188] mb-1">Age / Sex</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      value={draft.age}
                      onChange={(e) => updateDraftField({ age: Number(e.target.value) || 0 })}
                      className="w-16 px-2 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
                    />
                    <select
                      value={draft.sex}
                      onChange={(e) => updateDraftField({ sex: e.target.value as 'Male' | 'Female' | 'Other' })}
                      className="flex-1 px-2 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#627188] mb-1">UHID</label>
                  <input
                    value={draft.uhid}
                    onChange={(e) => updateDraftField({ uhid: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono"
                  />
                </div>
              </div>

              {/* Add another test panel */}
              <div className="flex flex-wrap items-center gap-2 bg-[#F8FAFC] border border-[#E2E8F0] p-3 rounded-lg">
                <select
                  value={addPanelTestId}
                  onChange={(e) => setAddPanelTestId(e.target.value)}
                  className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[13px]"
                >
                  {tests.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} — {t.name} ({t.section})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddPanelToDraft}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Test Panel</span>
                </button>
              </div>

              {/* Test Sections Editor */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F0FDFA] border border-[#99F6E4] px-3.5 py-2.5 rounded-lg">
                <p className="text-[12px] text-[#0F766E] flex items-center gap-1.5">
                  <Calculator className="w-4 h-4 shrink-0" />
                  <span>
                    <strong>Live Auto-Calculation ON:</strong> Lipid Profile (VLDL, LDL, Non-HDL, TC/HDL), eGFR (CKD-EPI 2021), HbA1c eAG, LFT, CBC Indices, Iron TSAT &amp; PT/INR calculate automatically.
                  </span>
                </p>
                <button
                  type="button"
                  onClick={handleRecalculateAll}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-white border border-[#0D9488]/50 text-[#0F766E] text-[11px] font-semibold hover:bg-[#CCFBF1] cursor-pointer whitespace-nowrap"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>Recalculate All</span>
                </button>
              </div>

              {draft.tests.map((sec, sIdx) => {
                const sectionNotes = calcMeta.notes[sIdx] ?? [];
                const icmrDisclaimer = getIcmrDisclaimerForTest(sec.testCode);
                return (
                <div key={sec.testCode} className="border border-[#E2E8F0] rounded-lg overflow-hidden">
                  <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-[14px] font-semibold text-[#0C4A6E]">
                        {sec.testCode} — {sec.testName}
                      </h3>
                      <p className="text-[11px] text-[#627188]">
                        {sec.section} · Specimen: {sec.sampleType}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => addCustomResultParam(sIdx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#CBD5E1] text-[11px] font-semibold text-[#0C4A6E] hover:bg-[#E0F2FE] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Parameter</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemovePanel(sIdx)}
                        aria-label={`Remove ${sec.testName}`}
                        className="p-1.5 rounded-lg text-[#BE123C] hover:bg-[#FFF1F2] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[680px]">
                      <thead className="bg-white border-b border-[#E2E8F0]">
                        <tr>
                          <th className="py-2 px-3 text-[11px] font-semibold text-[#475569]">Parameter</th>
                          <th className="py-2 px-3 text-[11px] font-semibold text-[#475569] w-32">Result Value</th>
                          <th className="py-2 px-3 text-[11px] font-semibold text-[#475569] w-24">Unit</th>
                          <th className="py-2 px-3 text-[11px] font-semibold text-[#475569] w-36">Ref. Interval</th>
                          <th className="py-2 px-3 text-[11px] font-semibold text-[#475569] w-28">Flag</th>
                          <th className="py-2 px-2 w-8" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {sec.results.map((res, pIdx) => {
                          const autoFormula = CALCULATED_PARAM_FORMULAS[res.paramId];
                          return (
                          <tr key={res.paramId}>
                            <td className="py-2 px-3">
                              <input
                                value={res.name}
                                onChange={(e) => updateParamMeta(sIdx, pIdx, { name: e.target.value })}
                                className="w-full px-2 py-1 rounded border border-transparent hover:border-[#CBD5E1] focus:border-[#0D9488] text-[13px] font-medium text-[#1E293B]"
                              />
                              <div className="flex flex-wrap items-center gap-1.5 pl-2">
                                {res.method && <span className="text-[10px] text-[#627188]">Method: {res.method}</span>}
                                {autoFormula && (
                                  <span
                                    title={`Auto-calculated using ${autoFormula}. You can still type to override.`}
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#E0F2FE] text-[#0C4A6E] text-[9px] font-semibold"
                                  >
                                    <Calculator className="w-2.5 h-2.5" />
                                    AUTO · {autoFormula}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2 px-3">
                              <input
                                value={res.value}
                                onChange={(e) => updateParamValue(sIdx, pIdx, e.target.value)}
                                placeholder={autoFormula ? 'Auto' : 'Enter value'}
                                className={`w-full px-2.5 py-1.5 rounded border text-[13px] font-mono font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488] ${
                                  autoFormula
                                    ? 'border-[#0C4A6E]/35 bg-[#F0F9FF]'
                                    : 'border-[#0D9488]/60 bg-[#F0FDFA]/50'
                                }`}
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                value={res.unit}
                                onChange={(e) => updateParamMeta(sIdx, pIdx, { unit: e.target.value })}
                                className="w-full px-2 py-1 rounded border border-transparent hover:border-[#CBD5E1] focus:border-[#0D9488] text-[12px] text-[#475569]"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                value={res.refRange}
                                onChange={(e) => updateParamMeta(sIdx, pIdx, { refRange: e.target.value })}
                                className="w-full px-2 py-1 rounded border border-transparent hover:border-[#CBD5E1] focus:border-[#0D9488] text-[12px] font-mono text-[#475569]"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <select
                                value={res.flag}
                                onChange={(e) => updateParamFlag(sIdx, pIdx, e.target.value as ResultFlag)}
                                className={`w-full px-2 py-1 rounded text-[12px] font-semibold border border-transparent ${flagStyle(res.flag)}`}
                              >
                                <option value="Normal">Normal</option>
                                <option value="Low">Low</option>
                                <option value="High">High</option>
                                <option value="Abnormal">Abnormal</option>
                                <option value="Pending">Pending</option>
                              </select>
                            </td>
                            <td className="py-2 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => removeResultParam(sIdx, pIdx)}
                                className="p-1 rounded text-[#9F1239] hover:bg-[#FFF1F2] cursor-pointer"
                                aria-label="Remove parameter"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {(sectionNotes.length > 0 || icmrDisclaimer) && (
                    <div className="px-4 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] space-y-2">
                      {sectionNotes.map((n, idx) => (
                        <p
                          key={idx}
                          className={`text-[11px] rounded-md px-2.5 py-1.5 flex items-start gap-1.5 ${
                            n.type === 'warning'
                              ? 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]'
                              : n.type === 'success'
                                ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                                : 'bg-[#F0F9FF] text-[#0C4A6E] border border-[#BAE6FD]'
                          }`}
                        >
                          <Calculator className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{n.text}</span>
                        </p>
                      ))}
                      {icmrDisclaimer && (
                        <p className="text-[11px] text-[#475569] bg-white border border-[#CBD5E1] rounded-md px-2.5 py-2 flex items-start gap-1.5 leading-relaxed">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#0C4A6E]" />
                          <span>
                            <strong className="text-[#0C4A6E]">Disclaimer ({icmrDisclaimer.source}):</strong>{' '}
                            {icmrDisclaimer.disclaimer}
                          </span>
                        </p>
                      )}
                    </div>
                  )}
                </div>
                );
              })}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[12px] font-medium text-[#475569]">Clinical Remarks / Impression</label>
                    <OfflineAutocorrectButton
                      value={draft.remarks ?? ''}
                      extraVocab={extraVocab}
                      onCorrected={(corrected, count) => {
                        updateDraftField({ remarks: corrected });
                        showToast(count > 0 ? `Offline library fixed ${count} word(s).` : 'No spelling issues found.', 'info');
                      }}
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={draft.remarks ?? ''}
                    onChange={(e) => updateDraftField({ remarks: e.target.value })}
                    placeholder="Correlate clinically with patient history..."
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">Authorized Signatory / Pathologist</label>
                  <input
                    value={draft.verifiedBy}
                    onChange={(e) => updateDraftField({ verifiedBy: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
                  />
                </div>
              </div>

              {/* Sticky Bottom Save Action Bar */}
              <div className="sticky bottom-0 -mx-6 -mb-6 mt-4 px-6 py-3.5 bg-[#F8FAFC] border-t border-[#CBD5E1] flex flex-wrap items-center justify-between gap-3 rounded-b-[10px]">
                <div className="text-[12px]">
                  {isDirty ? (
                    <span className="font-semibold text-[#92400E]">You have unsaved result changes. Click Save Results to update this report.</span>
                  ) : (
                    <span className="font-semibold text-[#065F46]">All changes saved{lastSavedAt ? ` · ${lastSavedAt}` : ''}.</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <VoiceAssistantButton
                    mode="lab-report"
                    label="Voice AI"
                    context={reportVoiceContext}
                    extraVocab={extraVocab}
                    examples={[
                      'Hemoglobin 13.4, WBC 7600, Platelets 2.5 lakh',
                      'Remarks mild anemia suggested clinical correlation',
                    ]}
                    onApply={applyVoiceToReport}
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveDraft('Draft')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] clinical-shadow cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>Save Results</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveDraft('Verified')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Save &amp; Verify</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveDraft(draft.status === 'Verified' ? 'Verified' : 'Draft', true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#0C4A6E] text-[13px] font-semibold hover:bg-[#E0F2FE] cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Save &amp; Print</span>
                  </button>
                </div>
              </div>
            </section>
          ) : (
            /* PRINT PREVIEW (NABL FORMAT) */
            <article className="print-sheet max-w-[900px] w-full mx-auto bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden flex flex-col">
              <div className="h-1.5 w-full bg-gradient-to-r from-[#0C4A6E] to-[#0D9488]" />

              {/* Letterhead */}
              <div className="p-6 border-b border-[#E2E8F0] flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-lg bg-[#E0F2FE] text-[#0C4A6E] flex items-center justify-center shrink-0">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h1 className="text-[17px] font-bold text-[#0C4A6E] tracking-tight">{hospitalProfile.name}</h1>
                    <p className="text-[13px] text-[#475569]">
                      {hospitalProfile.tagline} · {hospitalProfile.accreditation} ({hospitalProfile.nablCertNo})
                    </p>
                    <p className="font-mono text-[11px] text-[#627188]">
                      {hospitalProfile.address} · Ph: {hospitalProfile.phone}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#CCFBF1] text-[#115E59] text-[11px] font-semibold">
                    DIAGNOSTIC TEST REPORT
                  </span>
                  <p className="font-mono text-[12px] font-semibold text-[#1E293B] mt-1">Report No: {draft.reportNo}</p>
                  <p className="font-mono text-[11px] text-[#627188]">Sample ID: {draft.sampleId}</p>
                </div>
              </div>

              {/* Patient Metadata */}
              <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-3 gap-4 text-[12px]">
                <div>
                  <span className="text-[10px] font-semibold text-[#627188] tracking-wider block">PATIENT DETAILS</span>
                  <span className="text-[14px] font-bold text-[#1E293B]">{draft.patientName}</span>
                  <span className="font-mono text-[#475569] block">{draft.uhid} · {draft.age} Y / {draft.sex}</span>
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-[#627188] tracking-wider block">REFERRED BY</span>
                  <span className="text-[13px] font-semibold text-[#1E293B]">{draft.referredDoctor}</span>
                  <span className="text-[#475569] block">{draft.referredDept} · Bill: {draft.billNo}</span>
                </div>
                <div className="sm:text-right">
                  <span className="text-[10px] font-semibold text-[#627188] tracking-wider block">SAMPLE TIMELINE</span>
                  <span className="text-[#475569] block">Collected: {draft.sampleCollectedAt}</span>
                  <span className="text-[#475569] block">Reported: {draft.reportedAt}</span>
                </div>
              </div>

              {/* Test Sections */}
              <div className="px-6 py-5 space-y-6">
                {draft.tests.map((sec) => (
                  <div key={sec.testCode} className="space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-[#0C4A6E] pb-1">
                      <h2 className="text-[14px] font-bold text-[#0C4A6E]">
                        {sec.testName} <span className="font-mono text-[11px] font-normal text-[#627188]">({sec.testCode})</span>
                      </h2>
                      <span className="text-[11px] text-[#475569]">
                        Department: <strong>{sec.section}</strong> · Specimen: <strong>{sec.sampleType}</strong>
                      </span>
                    </div>

                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#CBD5E1]">
                          <th className="py-1.5 text-[11px] font-semibold text-[#475569]">Investigation / Parameter</th>
                          <th className="py-1.5 text-[11px] font-semibold text-[#475569] text-right">Result</th>
                          <th className="py-1.5 px-2 text-[11px] font-semibold text-[#475569] text-center">Status</th>
                          <th className="py-1.5 text-[11px] font-semibold text-[#475569]">Unit</th>
                          <th className="py-1.5 text-[11px] font-semibold text-[#475569]">Bio. Ref. Interval (India)</th>
                          <th className="py-1.5 text-[11px] font-semibold text-[#475569]">Method</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {sec.results.map((r) => {
                          const isOut = r.flag === 'High' || r.flag === 'Low' || r.flag === 'Abnormal';
                          return (
                            <tr key={r.paramId}>
                              <td className="py-2 text-[12px] font-medium text-[#1E293B]">{r.name}</td>
                              <td className={`py-2 text-[13px] font-mono text-right tabular-nums ${isOut ? 'font-bold text-[#BE123C]' : 'font-semibold text-[#1E293B]'}`}>
                                {r.value || '—'}
                              </td>
                              <td className="py-2 px-2 text-center">
                                {r.flag !== 'Pending' && r.flag !== 'Normal' ? (
                                  <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold ${flagStyle(r.flag)}`}>
                                    {r.flag}
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-[#627188]">{r.flag === 'Pending' ? '—' : 'Normal'}</span>
                                )}
                              </td>
                              <td className="py-2 text-[12px] text-[#475569] whitespace-nowrap">{r.unit}</td>
                              <td className="py-2 text-[12px] font-mono text-[#475569] whitespace-nowrap">{r.refRange}</td>
                              <td className="py-2 text-[11px] text-[#627188]">{r.method ?? '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>

                    {sec.interpretationNote && (
                      <p className="text-[11px] text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2">
                        <strong className="text-[#1E293B]">Interpretation (Indian Guideline):</strong> {sec.interpretationNote}
                      </p>
                    )}

                    {(() => {
                      const icmr = getIcmrDisclaimerForTest(sec.testCode);
                      if (!icmr) return null;
                      return (
                        <p className="text-[10.5px] text-[#334155] bg-[#F8FAFC] border-l-2 border-[#0C4A6E] rounded-r-md px-3 py-2 leading-relaxed">
                          <strong className="text-[#0C4A6E]">Clinical Disclaimer ({icmr.source}):</strong> {icmr.disclaimer}
                        </p>
                      );
                    })()}
                  </div>
                ))}

                {draft.remarks && (
                  <div className="pt-2 border-t border-[#E2E8F0]">
                    <p className="text-[11px] font-semibold text-[#627188]">CLINICAL REMARKS</p>
                    <p className="text-[13px] text-[#1E293B] mt-0.5">{draft.remarks}</p>
                  </div>
                )}
              </div>

              {/* Footer Signatory */}
              <div className="px-6 py-4 bg-[#F8FAFC] border-t border-[#E2E8F0] space-y-3">
                <p className="text-[10px] text-[#475569] leading-relaxed border-b border-[#E2E8F0] pb-2">
                  {GLOBAL_ICMR_REPORT_FOOTER_DISCLAIMER}
                </p>
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="font-mono text-[11px] text-[#627188]">*** End of Laboratory Report ***</p>
                    <p className="text-[11px] text-[#627188]">
                      Reference intervals follow ICMR / NABL Indian adult standards. Please correlate clinically.
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="h-6 border-b border-dashed border-[#94A3B8] w-48 ml-auto mb-1" />
                    <p className="text-[13px] font-semibold text-[#1E293B]">{draft.verifiedBy}</p>
                    <p className="text-[11px] text-[#627188]">Authorized Signatory · {hospitalProfile.name}</p>
                  </div>
                </div>
              </div>
            </article>
          )}
        </div>
      )}

      {mainTab === 'Report Editor & Print' && !draft && (
        <section className="max-w-xl w-full mx-auto bg-white border border-[#E2E8F0] rounded-[10px] p-10 text-center clinical-shadow space-y-3">
          <h2 className="text-[16px] font-semibold text-[#1E293B]">No Report Selected</h2>
          <p className="text-[13px] text-[#627188]">
            Create a new patient report from any Indian-guideline test template or open an existing report from the Register.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMainTab('Basic Test Templates')}
              className="px-4 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] cursor-pointer"
            >
              Browse Test Templates
            </button>
            <button
              type="button"
              onClick={() => setMainTab('Lab Report Register')}
              className="px-4 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#1E293B] text-[13px] font-semibold hover:bg-[#F8FAFC] cursor-pointer"
            >
              View Register
            </button>
          </div>
        </section>
      )}

      {/* Generate Basic Report Modal */}
      <Modal
        open={genOpen}
        onClose={() => setGenOpen(false)}
        title="Generate Basic Lab Report Page"
        subtitle="Create a report using Indian guideline reference ranges from a bill or selected tests"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleGenerateSubmit} className="space-y-4">
          <div className="inline-flex items-center p-1 rounded-lg bg-[#F1F5F9] gap-1">
            <button
              type="button"
              onClick={() => setGenMode('tests')}
              className={`px-3 py-1.5 rounded-[6px] text-[12px] font-semibold cursor-pointer ${
                genMode === 'tests' ? 'bg-white text-[#0C4A6E] shadow-sm' : 'text-[#475569]'
              }`}
            >
              Select Test(s) Manually
            </button>
            <button
              type="button"
              onClick={() => setGenMode('bill')}
              className={`px-3 py-1.5 rounded-[6px] text-[12px] font-semibold cursor-pointer ${
                genMode === 'bill' ? 'bg-white text-[#0C4A6E] shadow-sm' : 'text-[#475569]'
              }`}
            >
              Generate from Lab Bill
            </button>
          </div>

          {genMode === 'bill' ? (
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Select Existing Lab Bill</label>
              <select
                value={genBillId}
                onChange={(e) => setGenBillId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white"
              >
                {bills.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.billNo} — {b.patientName} ({b.items.map((i) => i.code.replace('LAB-', '')).join(', ')})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">Patient Name</label>
                  <input
                    value={genPatient}
                    onChange={(e) => setGenPatient(e.target.value)}
                    placeholder="e.g., Muthukrishnan S. (optional for template preview)"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">Age / Sex</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      value={genAge}
                      onChange={(e) => setGenAge(e.target.value)}
                      className="w-16 px-2 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
                    />
                    <select
                      value={genSex}
                      onChange={(e) => setGenSex(e.target.value as 'Male' | 'Female' | 'Other')}
                      className="flex-1 px-2 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">UHID (Optional)</label>
                  <input value={genUhid} onChange={(e) => setGenUhid(e.target.value)} placeholder="Auto-generated if blank" className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">Referring Doctor</label>
                  <select value={genDoctor} onChange={(e) => setGenDoctor(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white">
                    {doctors.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[12px] font-medium text-[#475569]">
                    Choose Basic Tests ({genTestIds.length} selected)
                  </label>
                  <input
                    value={genTestQuery}
                    onChange={(e) => setGenTestQuery(e.target.value)}
                    placeholder="Filter tests..."
                    className="px-2.5 py-1 rounded-lg border border-[#CBD5E1] text-[12px] w-44"
                  />
                </div>
                <div className="max-h-52 overflow-y-auto border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
                  {tests
                    .filter((t) => !genTestQuery || t.name.toLowerCase().includes(genTestQuery.toLowerCase()) || t.code.toLowerCase().includes(genTestQuery.toLowerCase()))
                    .map((t) => {
                      const checked = genTestIds.includes(t.id);
                      const count = attachDefaultIndianTemplate(t).parameters?.length ?? 0;
                      return (
                        <label
                          key={t.id}
                          className={`flex items-center justify-between gap-3 px-3 py-2 cursor-pointer text-[13px] ${
                            checked ? 'bg-[#CCFBF1]/40' : 'hover:bg-[#F8FAFC]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleGenTest(t.id)}
                              className="w-4 h-4 accent-[#0F766E]"
                            />
                            <div>
                              <span className="font-mono text-[11px] text-[#0C4A6E] mr-2">{t.code}</span>
                              <span className="font-medium text-[#1E293B]">{t.name}</span>
                            </div>
                          </div>
                          <span className="text-[11px] text-[#627188] whitespace-nowrap">{count} params · {t.section}</span>
                        </label>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setGenOpen(false)} className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer">
              Generate Report Page
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
};
