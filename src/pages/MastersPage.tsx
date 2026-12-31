import React, { useEffect, useState } from 'react';
import { Building, Download, Edit3, FileText, FlaskConical, Package, Plus, RefreshCw, Search, Stethoscope, Trash2, Truck } from 'lucide-react';
import { useLabSuite } from '../context/LabSuiteContext';
import type { InventoryItem, LabTestMaster, LabTestParameter } from '../types/lab';
import { attachDefaultIndianTemplate, INDIAN_LAB_TEMPLATES } from '../data/indianLabTemplates';
import { exportToCSV, formatINR } from '../utils/format';
import { KpiCard, Modal, PageTabs, StatusLabel } from '../components/ui/CommonUI';
import { UserLockSubscriptionTab } from '../components/masters/UserLockSubscriptionTab';

const TABS = [
  'Lab Test & Rate Master',
  'Doctors & Referrals',
  'Suppliers & Vendors',
  'Departments & Sections',
  'Reagent & Item Master',
  'User Lock & Subscriptions',
];

export const MastersPage: React.FC = () => {
  const {
    tests,
    doctors,
    suppliers,
    departments,
    inventory,
    activeTabHint,
    saveTest,
    deleteTest,
    saveDoctor,
    deleteDoctor,
    saveSupplier,
    deleteSupplier,
    saveDepartment,
    deleteDepartment,
    saveInventoryItem,
    deleteInventoryItem,
    createReportForTests,
    syncIcmrDefaultTests,
    showToast,
  } = useLabSuite();

  const [activeTab, setActiveTab] = useState(activeTabHint && TABS.includes(activeTabHint) ? activeTabHint : TABS[0]);
  const [search, setSearch] = useState('');

  // Test Modal
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [editingTestId, setEditingTestId] = useState<string | undefined>(undefined);
  const [tCode, setTCode] = useState('');
  const [tName, setTName] = useState('');
  const [tSection, setTSection] = useState('Biochemistry');
  const [tSample, setTSample] = useState('Serum');
  const [tTat, setTTat] = useState('3 hrs');
  const [tOpRate, setTOpRate] = useState('500');
  const [tIpRate, setTIpRate] = useState('600');
  const [tSpecimenContainer, setTSpecimenContainer] = useState('');
  const [tInterpretationNote, setTInterpretationNote] = useState('');
  const [tParameters, setTParameters] = useState<LabTestParameter[]>([]);

  // Doctor Modal
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [dName, setDName] = useState('');
  const [dDept, setDDept] = useState('Cardiology');
  const [dQual, setDQual] = useState('MD');
  const [dPhone, setDPhone] = useState('');

  // Supplier Modal
  const [supModalOpen, setSupModalOpen] = useState(false);
  const [sName, setSName] = useState('');
  const [sGstin, setSGstin] = useState('');
  const [sContact, setSContact] = useState('');
  const [sPhone, setSPhone] = useState('');

  // Department Modal
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [dpCode, setDpCode] = useState('');
  const [dpName, setDpName] = useState('');
  const [dpHead, setDpHead] = useState('');
  const [dpAnalyzer, setDpAnalyzer] = useState('');

  // Reagent Modal
  const [reagentModalOpen, setReagentModalOpen] = useState(false);
  const [editingReagent, setEditingReagent] = useState<InventoryItem | undefined>(undefined);
  const [rCode, setRCode] = useState('');
  const [rName, setRName] = useState('');
  const [rCategory, setRCategory] = useState('Biochemistry Reagents');
  const [rHsn, setRHsn] = useState('38220019');
  const [rGst, setRGst] = useState('12');
  const [rUnit, setRUnit] = useState('Kit');
  const [rUnitValue, setRUnitValue] = useState('4500');
  const [rReorder, setRReorder] = useState('5');
  const [rOpening, setROpening] = useState('10');
  const [rSupplier, setRSupplier] = useState(suppliers[0]?.name ?? 'Roche Diagnostics India');
  const [rBatch, setRBatch] = useState('');
  const [rExpiry, setRExpiry] = useState('2028-06-30');
  const [rTestsPerUnit, setRTestsPerUnit] = useState('100');
  const [rUsagePerTest, setRUsagePerTest] = useState('1');
  const [rUsageUnit, setRUsageUnit] = useState('Test');
  const [rLinkedTestCode, setRLinkedTestCode] = useState(tests[0]?.code ?? '');

  useEffect(() => {
    if (activeTabHint && TABS.includes(activeTabHint)) setActiveTab(activeTabHint);
  }, [activeTabHint]);

  const openEditTest = (t?: LabTestMaster) => {
    if (t) {
      const enriched = attachDefaultIndianTemplate(t);
      setEditingTestId(t.id);
      setTCode(t.code);
      setTName(t.name);
      setTSection(t.section);
      setTSample(t.sampleType);
      setTTat(t.tat);
      setTOpRate(String(t.opRate));
      setTIpRate(String(t.ipRate));
      setTSpecimenContainer(enriched.specimenContainer ?? '');
      setTInterpretationNote(enriched.interpretationNote ?? '');
      setTParameters((enriched.parameters ?? []).map((p) => ({ ...p })));
    } else {
      const newCode = `LAB-${Math.floor(100 + Math.random() * 899)}`;
      setEditingTestId(undefined);
      setTCode(newCode);
      setTName('');
      setTSection('Biochemistry');
      setTSample('Serum');
      setTTat('3 hrs');
      setTOpRate('500');
      setTIpRate('600');
      setTSpecimenContainer('SST / Plain Red-Top Tube (3 mL)');
      setTInterpretationNote('Correlate clinically with patient history and Indian reference intervals.');
      setTParameters([
        {
          id: `p-${Date.now()}`,
          name: '',
          unit: '',
          refRangeMale: '',
          refRangeFemale: '',
          method: 'Automated Analyzer',
        },
      ]);
    }
    setTestModalOpen(true);
  };

  const addTestParameter = () => {
    setTParameters((prev) => [
      ...prev,
      {
        id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: '',
        unit: '',
        refRangeMale: '',
        refRangeFemale: '',
        method: 'Automated Analyzer',
      },
    ]);
  };

  const updateTestParameter = (id: string, patch: Partial<LabTestParameter>) => {
    setTParameters((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const removeTestParameter = (id: string) => {
    setTParameters((prev) => prev.filter((p) => p.id !== id));
  };

  const loadIndianDefaultForCode = () => {
    const codeKey = tCode.trim().toUpperCase();
    const matched = INDIAN_LAB_TEMPLATES[codeKey];
    if (matched) {
      setTSpecimenContainer(matched.specimenContainer ?? '');
      setTInterpretationNote(matched.interpretationNote ?? '');
      setTParameters(matched.parameters.map((p) => ({ ...p })));
      showToast(`Loaded Indian guideline template for ${codeKey}.`);
      return;
    }
    const fallback = attachDefaultIndianTemplate({
      id: 'tmp',
      code: codeKey || 'LAB-TMP',
      name: tName || 'Investigation',
      section: tSection,
      sampleType: tSample,
      tat: tTat,
      opRate: Number(tOpRate) || 0,
      ipRate: Number(tIpRate) || 0,
      gstPercent: 0,
      active: true,
    });
    setTSpecimenContainer(fallback.specimenContainer ?? '');
    setTInterpretationNote(fallback.interpretationNote ?? '');
    setTParameters((fallback.parameters ?? []).map((p) => ({ ...p })));
    showToast(`Applied standard Indian report structure for ${tSection}.`, 'info');
  };

  const handleSaveTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tCode.trim() || !tName.trim()) return;
    const cleanedParams = tParameters
      .filter((p) => p.name.trim().length > 0)
      .map((p) => ({
        ...p,
        name: p.name.trim(),
        unit: p.unit.trim(),
        refRangeMale: p.refRangeMale.trim() || '—',
        refRangeFemale: p.refRangeFemale.trim() || p.refRangeMale.trim() || '—',
        method: p.method?.trim() || 'Automated Analyzer',
      }));
    saveTest({
      id: editingTestId,
      code: tCode.trim().toUpperCase(),
      name: tName.trim(),
      section: tSection,
      sampleType: tSample,
      specimenContainer: tSpecimenContainer.trim() || undefined,
      tat: tTat,
      opRate: Number(tOpRate) || 0,
      ipRate: Number(tIpRate) || 0,
      gstPercent: 0,
      active: true,
      parameters: cleanedParams.length > 0 ? cleanedParams : undefined,
      interpretationNote: tInterpretationNote.trim() || undefined,
    });
    setTestModalOpen(false);
  };

  const handleSaveDoctor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dName.trim()) return;
    saveDoctor({
      code: `DOC-${String(doctors.length + 1).padStart(2, '0')}`,
      name: dName.trim(),
      department: dDept,
      qualification: dQual,
      phone: dPhone || '—',
      referralCommissionPercent: 8,
      active: true,
    });
    setDocModalOpen(false);
    setDName('');
    setDPhone('');
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sName.trim()) return;
    saveSupplier({
      code: `SUP-${String(suppliers.length + 1).padStart(2, '0')}`,
      name: sName.trim(),
      gstin: sGstin || '33AAAAA0000A1Z5',
      contactPerson: sContact || 'Accounts Desk',
      phone: sPhone || '—',
      email: 'orders@supplier.in',
      creditDays: 30,
      active: true,
    });
    setSupModalOpen(false);
    setSName('');
    setSGstin('');
    setSContact('');
    setSPhone('');
  };

  const handleSaveDept = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dpName.trim()) return;
    saveDepartment({
      code: dpCode.toUpperCase() || dpName.slice(0, 3).toUpperCase(),
      name: dpName.trim(),
      headOfDept: dpHead || 'Consultant Pathologist',
      analyzer: dpAnalyzer || 'Automated Bench',
      active: true,
    });
    setDeptModalOpen(false);
    setDpCode('');
    setDpName('');
    setDpHead('');
    setDpAnalyzer('');
  };

  const openEditReagent = (item?: InventoryItem) => {
    if (item) {
      setEditingReagent(item);
      setRCode(item.code);
      setRName(item.name);
      setRCategory(item.category);
      setRHsn(item.hsnCode);
      setRGst(String(item.gstPercent));
      setRUnit(item.unit);
      setRUnitValue(String(item.unitValue));
      setRReorder(String(item.reorderLevel));
      setROpening(String(item.current));
      setRSupplier(item.supplier);
      setRBatch(item.batchNo);
      setRExpiry(item.expiryDate);
      setRTestsPerUnit(String(item.testsPerUnit ?? 50));
      setRUsagePerTest(String(item.usagePerTest ?? 1));
      setRUsageUnit(item.usageUnit ?? 'Test');
      setRLinkedTestCode(item.linkedTestCode ?? '');
    } else {
      setEditingReagent(undefined);
      setRCode(`LAB-RGT-${Math.floor(100 + Math.random() * 899)}`);
      setRName('');
      setRCategory('Biochemistry Reagents');
      setRHsn('38220019');
      setRGst('12');
      setRUnit('Kit');
      setRUnitValue('4500');
      setRReorder('5');
      setROpening('10');
      setRSupplier(suppliers[0]?.name ?? 'Roche Diagnostics India');
      setRBatch(`LOT-${Math.floor(1000 + Math.random() * 8999)}-N`);
      setRExpiry('2028-06-30');
      setRTestsPerUnit('100');
      setRUsagePerTest('1');
      setRUsageUnit('Test');
      setRLinkedTestCode(tests[0]?.code ?? '');
    }
    setReagentModalOpen(true);
  };

  const handleSaveReagent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rCode.trim() || !rName.trim()) return;
    const stockVal = Math.max(0, Number(rOpening) || 0);
    const testsCount = Math.max(1, Number(rTestsPerUnit) || 1);
    const usageVal = Math.max(0.01, Number(rUsagePerTest) || 1);
    if (editingReagent) {
      saveInventoryItem({
        ...editingReagent,
        id: editingReagent.id,
        code: rCode.trim().toUpperCase(),
        name: rName.trim(),
        category: rCategory,
        hsnCode: rHsn.trim() || '38220019',
        gstPercent: Number(rGst) || 12,
        unit: rUnit.trim() || 'Kit',
        unitValue: Number(rUnitValue) || 0,
        reorderLevel: Number(rReorder) || 1,
        supplier: rSupplier,
        batchNo: rBatch.trim() || editingReagent.batchNo,
        expiryDate: rExpiry || editingReagent.expiryDate,
        testsPerUnit: testsCount,
        usagePerTest: usageVal,
        usageUnit: rUsageUnit.trim() || 'Test',
        linkedTestCode: rLinkedTestCode || undefined,
      });
    } else {
      saveInventoryItem({
        code: rCode.trim().toUpperCase(),
        name: rName.trim(),
        category: rCategory,
        hsnCode: rHsn.trim() || '38220019',
        gstPercent: Number(rGst) || 12,
        batchNo: rBatch.trim() || `LOT-${Math.floor(1000 + Math.random() * 8999)}-N`,
        expiryDate: rExpiry || '2028-06-30',
        supplier: rSupplier,
        unit: rUnit.trim() || 'Kit',
        reorderLevel: Number(rReorder) || 1,
        opening: stockVal,
        purchased: 0,
        issued: 0,
        returned: 0,
        adjusted: 0,
        current: stockVal,
        unitValue: Number(rUnitValue) || 0,
        testsPerUnit: testsCount,
        usagePerTest: usageVal,
        usageUnit: rUsageUnit.trim() || 'Test',
        linkedTestCode: rLinkedTestCode || undefined,
      });
    }
    setReagentModalOpen(false);
  };

  const handleExportReagentUsage = () => {
    exportToCSV(
      'gmh-reagent-usage-per-test.csv',
      ['Code', 'Reagent Name', 'Category', 'Linked Test', 'Unit', 'Tests / Unit', 'Usage / Single Test', 'Usage Unit', 'Current Stock', 'Total Test Capacity', 'Unit Cost (INR)', 'Cost / Test (INR)'],
      inventory.map((i) => {
        const tpu = i.testsPerUnit && i.testsPerUnit > 0 ? i.testsPerUnit : 1;
        const upt = i.usagePerTest ?? 1;
        return [
          i.code,
          i.name,
          i.category,
          i.linkedTestCode ?? '—',
          i.unit,
          tpu,
          upt,
          i.usageUnit ?? 'Test',
          i.current,
          i.current * tpu,
          i.unitValue.toFixed(2),
          (i.unitValue / tpu).toFixed(2),
        ];
      })
    );
    showToast('Reagent usage-per-test sheet exported to CSV.');
  };

  const parsedTestsPerUnit = Math.max(1, Number(rTestsPerUnit) || 1);
  const parsedUnitPrice = Math.max(0, Number(rUnitValue) || 0);
  const parsedStock = Math.max(0, Number(rOpening) || 0);
  const costPerTestPreview = parsedUnitPrice / parsedTestsPerUnit;

  const q = search.trim().toLowerCase();

  return (
    <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#1E293B] tracking-tight">{activeTab}</h1>
          <p className="text-[14px] text-[#475569]">Masters · Tests, doctors, suppliers, departments & reagent catalog</p>
        </div>
        <div className="flex items-center gap-2">
          {activeTab === 'Lab Test & Rate Master' && (
            <button
              type="button"
              onClick={syncIcmrDefaultTests}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#0C4A6E] text-[13px] font-semibold hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
              title="Add any missing default ICMR guideline tests without overwriting your edited reference values"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Sync ICMR Defaults</span>
            </button>
          )}
          {activeTab === 'Reagent & Item Master' && (
            <button
              type="button"
              onClick={handleExportReagentUsage}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#1E293B] text-[13px] font-semibold hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Export Usage CSV</span>
            </button>
          )}
          {activeTab !== 'User Lock & Subscriptions' && (
            <button
              type="button"
              onClick={() => {
                if (activeTab === 'Doctors & Referrals') setDocModalOpen(true);
                else if (activeTab === 'Suppliers & Vendors') setSupModalOpen(true);
                else if (activeTab === 'Departments & Sections') setDeptModalOpen(true);
                else if (activeTab === 'Reagent & Item Master') openEditReagent();
                else openEditTest();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] clinical-shadow cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>
                {activeTab === 'Doctors & Referrals'
                  ? 'Add Doctor'
                  : activeTab === 'Suppliers & Vendors'
                    ? 'Add Supplier'
                    : activeTab === 'Departments & Sections'
                      ? 'Add Department'
                      : activeTab === 'Reagent & Item Master'
                        ? 'Add New Reagent'
                        : 'Add New Test'}
              </span>
            </button>
          )}
        </div>
      </section>

      <PageTabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === 'User Lock & Subscriptions' ? (
        <div className="flex flex-col gap-4">
          <div className="relative w-full sm:w-80 ml-auto">
            <Search className="w-4 h-4 text-[#627188] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users by name, email or role..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[13px]"
            />
          </div>
          <UserLockSubscriptionTab search={search} />
        </div>
      ) : (
      <>
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard title="Total Active Tests" value={`${tests.length}`} badgeText="ICMR defaults" badgeVariant="success" subtitle="Reference ranges editable" icon={<FlaskConical className="w-4 h-4" />} iconBg="bg-[#CCFBF1]" iconColor="text-[#115E59]" />
        <KpiCard title="Referring Doctors" value={`${doctors.length}`} badgeText="Panel" badgeVariant="primary" subtitle="OP & IP consultants" icon={<Stethoscope className="w-4 h-4" />} iconBg="bg-[#E0F2FE]" iconColor="text-[#0C4A6E]" />
        <KpiCard title="Approved Suppliers" value={`${suppliers.length}`} badgeText="GST verified" badgeVariant="secondary" subtitle="Diagnostic distributors" icon={<Truck className="w-4 h-4" />} iconBg="bg-[#ECFDF5]" iconColor="text-[#065F46]" />
        <KpiCard title="Health Packages" value="8" badgeText="Active" badgeVariant="neutral" subtitle="Master & cardiac bundles" icon={<Package className="w-4 h-4" />} iconBg="bg-[#F1F5F9]" iconColor="text-[#475569]" />
      </section>

      <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
        <div className="p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[16px] font-semibold text-[#1E293B]">
            {activeTab === 'Lab Test & Rate Master' ? 'Lab Test & Tariff Catalog' : activeTab}
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#627188] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search master records..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          {activeTab === 'Lab Test & Rate Master' && (
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Test Code</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Investigation / Test Name</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Section</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Sample Type</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">TAT</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">OP Rate (₹)</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">IP Rate (₹)</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Report Template</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Status</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {tests
                  .filter((t) => !q || t.name.toLowerCase().includes(q) || t.code.toLowerCase().includes(q) || t.section.toLowerCase().includes(q))
                  .map((t) => {
                    const paramCount = attachDefaultIndianTemplate(t).parameters?.length ?? 0;
                    return (
                    <tr key={t.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E] whitespace-nowrap">{t.code}</td>
                      <td className="py-3 px-4 text-[13px] font-semibold text-[#1E293B]">{t.name}</td>
                      <td className="py-3 px-4 text-[13px] text-[#475569] whitespace-nowrap">{t.section}</td>
                      <td className="py-3 px-4 text-[12px] text-[#475569] whitespace-nowrap">{t.sampleType}</td>
                      <td className="py-3 px-4 text-[12px] text-[#475569] whitespace-nowrap">{t.tat}</td>
                      <td className="py-3 px-4 text-[13px] text-right tabular-nums">{t.opRate.toFixed(2)}</td>
                      <td className="py-3 px-4 text-[13px] text-right tabular-nums font-medium">{t.ipRate.toFixed(2)}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-[6px] bg-[#E0F2FE] text-[#0C4A6E] text-[11px] font-semibold tabular-nums">
                          {paramCount} {paramCount === 1 ? 'param' : 'params'}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap"><StatusLabel status={t.active ? 'Active' : 'Inactive'} /></td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              createReportForTests({
                                patientName: 'Sample Patient (Template Preview)',
                                age: 35,
                                sex: 'Male',
                                testIds: [t.id],
                              })
                            }
                            title="Generate Basic Report Page"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-[#0F766E] bg-[#CCFBF1]/60 hover:bg-[#CCFBF1] cursor-pointer"
                            aria-label={`Generate report for ${t.code}`}
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Report</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditTest(t)}
                            title="Edit Test & Reference Values"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-[#0C4A6E] bg-[#E0F2FE]/70 hover:bg-[#E0F2FE] cursor-pointer"
                            aria-label={`Edit ${t.code}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit Ref</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTest(t.id)}
                            className="p-1.5 rounded-lg text-[#9F1239] hover:bg-[#FFF1F2] cursor-pointer"
                            title={`Delete ${t.code}`}
                            aria-label={`Delete ${t.code}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );})}
              </tbody>
            </table>
          )}

          {activeTab === 'Doctors & Referrals' && (
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Code</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Doctor Name</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Department</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Qualification</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Phone</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Status</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {doctors.filter((d) => !q || d.name.toLowerCase().includes(q) || d.department.toLowerCase().includes(q)).map((d) => (
                  <tr key={d.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E]">{d.code}</td>
                    <td className="py-3 px-4 text-[13px] font-semibold text-[#1E293B]">{d.name}</td>
                    <td className="py-3 px-4 text-[13px] text-[#475569]">{d.department}</td>
                    <td className="py-3 px-4 text-[13px] text-[#475569]">{d.qualification}</td>
                    <td className="py-3 px-4 font-mono text-[12px] text-[#475569] tabular-nums">{d.phone}</td>
                    <td className="py-3 px-4"><StatusLabel status={d.active ? 'Active' : 'Inactive'} /></td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => deleteDoctor(d.id)}
                        className="p-1.5 rounded-lg text-[#9F1239] hover:bg-[#FFF1F2] cursor-pointer"
                        title={`Delete ${d.name}`}
                        aria-label={`Delete doctor ${d.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'Suppliers & Vendors' && (
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Code</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Supplier Name</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">GSTIN</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Contact</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Phone</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Credit Days</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Status</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {suppliers.filter((s) => !q || s.name.toLowerCase().includes(q) || s.gstin.toLowerCase().includes(q)).map((s) => (
                  <tr key={s.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E]">{s.code}</td>
                    <td className="py-3 px-4 text-[13px] font-semibold text-[#1E293B]">{s.name}</td>
                    <td className="py-3 px-4 font-mono text-[12px] text-[#475569]">{s.gstin}</td>
                    <td className="py-3 px-4 text-[13px] text-[#475569]">{s.contactPerson}</td>
                    <td className="py-3 px-4 font-mono text-[12px] text-[#475569] tabular-nums">{s.phone}</td>
                    <td className="py-3 px-4 text-[13px] text-right tabular-nums">{s.creditDays} days</td>
                    <td className="py-3 px-4"><StatusLabel status={s.active ? 'Active' : 'Inactive'} /></td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => deleteSupplier(s.id)}
                        className="p-1.5 rounded-lg text-[#9F1239] hover:bg-[#FFF1F2] cursor-pointer"
                        title={`Delete ${s.name}`}
                        aria-label={`Delete supplier ${s.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'Departments & Sections' && (
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Code</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Department / Section</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Head of Section</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Primary Analyzer</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Status</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {departments.map((dp) => (
                  <tr key={dp.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E]">{dp.code}</td>
                    <td className="py-3 px-4 text-[13px] font-semibold text-[#1E293B] inline-flex items-center gap-2">
                      <Building className="w-3.5 h-3.5 text-[#627188]" />
                      {dp.name}
                    </td>
                    <td className="py-3 px-4 text-[13px] text-[#475569]">{dp.headOfDept}</td>
                    <td className="py-3 px-4 font-mono text-[12px] text-[#475569]">{dp.analyzer}</td>
                    <td className="py-3 px-4"><StatusLabel status={dp.active ? 'Active' : 'Inactive'} /></td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => deleteDepartment(dp.id)}
                        className="p-1.5 rounded-lg text-[#9F1239] hover:bg-[#FFF1F2] cursor-pointer"
                        title={`Delete ${dp.name}`}
                        aria-label={`Delete department ${dp.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'Reagent & Item Master' && (
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Code</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Reagent / Consumable</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Linked Test</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">Tests / Unit</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">Usage / Test</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">Stock Capacity</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">Cost / Test (₹)</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">HSN / GST</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">Par Level</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {inventory
                  .filter(
                    (i) =>
                      !q ||
                      i.name.toLowerCase().includes(q) ||
                      i.code.toLowerCase().includes(q) ||
                      (i.linkedTestCode ?? '').toLowerCase().includes(q) ||
                      i.category.toLowerCase().includes(q)
                  )
                  .map((i) => {
                    const tpu = i.testsPerUnit && i.testsPerUnit > 0 ? i.testsPerUnit : 1;
                    const upt = i.usagePerTest ?? 1;
                    const uUnit = i.usageUnit ?? 'Test';
                    const capacity = i.current * tpu;
                    const costPerTest = i.unitValue / tpu;
                    const linkedTest = tests.find((t) => t.code === i.linkedTestCode);
                    return (
                      <tr key={i.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E] whitespace-nowrap">{i.code}</td>
                        <td className="py-3 px-4">
                          <p className="text-[13px] font-semibold text-[#1E293B]">{i.name}</p>
                          <p className="text-[11px] text-[#627188]">{i.category} · {i.supplier}</p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {linkedTest ? (
                            <div>
                              <span className="font-mono text-[12px] text-[#0C4A6E]">{linkedTest.code}</span>
                              <p className="text-[11px] text-[#627188] max-w-[160px] truncate">{linkedTest.name}</p>
                            </div>
                          ) : (
                            <span className="text-[12px] text-[#627188]">{i.linkedTestCode || 'General'}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <span className="text-[13px] font-semibold tabular-nums text-[#0C4A6E]">
                            {tpu.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[11px] text-[#627188] block">tests / {i.unit}</span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-[6px] bg-[#CCFBF1] text-[#115E59] font-mono text-[12px] font-semibold tabular-nums">
                            {upt} {uUnit}
                          </span>
                          <span className="text-[11px] text-[#627188] block">per test</span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <span className="text-[13px] font-semibold tabular-nums text-[#1E293B]">
                            {capacity.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[11px] text-[#627188] block">{i.current} {i.unit} in stock</span>
                        </td>
                        <td className="py-3 px-4 text-[13px] font-semibold text-right tabular-nums text-[#047857] whitespace-nowrap">
                          {formatINR(costPerTest)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <span className="font-mono text-[12px] text-[#475569] block">{i.hsnCode}</span>
                          <span className="text-[11px] text-[#627188] tabular-nums">{i.gstPercent}% GST</span>
                        </td>
                        <td className="py-3 px-4 text-[12px] text-right tabular-nums font-medium text-[#475569] whitespace-nowrap">
                          {i.reorderLevel} {i.unit}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditReagent(i)}
                              className="p-1.5 rounded-lg text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0C4A6E] cursor-pointer"
                              aria-label={`Edit reagent ${i.code}`}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteInventoryItem(i.id)}
                              className="p-1.5 rounded-lg text-[#9F1239] hover:bg-[#FFF1F2] cursor-pointer"
                              title={`Delete reagent ${i.code}`}
                              aria-label={`Delete reagent ${i.code}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          )}
        </div>
      </section>
      </>
      )}

      {/* Add/Edit Test Modal */}
      <Modal
        open={testModalOpen}
        onClose={() => setTestModalOpen(false)}
        title={editingTestId ? 'Edit Lab Test & Report Template' : 'Add New Lab Test & Report Page'}
        subtitle="Configure tariff rates and Indian-guideline (NABL / ICMR) report parameters"
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveTest} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Test Code</label>
              <input value={tCode} onChange={(e) => setTCode(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" required />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Investigation Name</label>
              <input value={tName} onChange={(e) => setTName(e.target.value)} placeholder="e.g., Liver Function Test (LFT)" className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" required />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Section</label>
              <select value={tSection} onChange={(e) => setTSection(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white">
                {departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Sample Type</label>
              <input value={tSample} onChange={(e) => setTSample(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">OP Rate (₹)</label>
              <input type="number" min={0} value={tOpRate} onChange={(e) => setTOpRate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">IP Rate (₹)</label>
              <input type="number" min={0} value={tIpRate} onChange={(e) => setTIpRate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">TAT</label>
              <input value={tTat} onChange={(e) => setTTat(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Specimen Container / Tube</label>
              <input value={tSpecimenContainer} onChange={(e) => setTSpecimenContainer(e.target.value)} placeholder="e.g., EDTA Purple-Top Tube (2 mL)" className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
          </div>

          {/* Report Page Template Builder */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[13px] font-semibold text-[#0C4A6E]">Report Page Template (Indian Guidelines)</p>
                <p className="text-[11px] text-[#627188]">Define parameters, units, and biological reference intervals used on printed lab reports</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadIndianDefaultForCode}
                  className="px-2.5 py-1.5 rounded-lg border border-[#0C4A6E]/30 bg-white text-[#0C4A6E] text-[11px] font-semibold hover:bg-[#E0F2FE] cursor-pointer"
                >
                  Load Indian Default
                </button>
                <button
                  type="button"
                  onClick={addTestParameter}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F766E] text-white text-[11px] font-semibold hover:bg-[#0C4A6E] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Parameter</span>
                </button>
              </div>
            </div>

            {tParameters.length === 0 ? (
              <p className="text-[12px] text-[#627188] py-3 text-center">No parameters defined yet. Click &quot;Add Parameter&quot; or &quot;Load Indian Default&quot;.</p>
            ) : (
              <div className="overflow-x-auto border border-[#E2E8F0] rounded-lg bg-white">
                <table className="w-full text-left border-collapse min-w-[660px]">
                  <thead className="bg-[#F1F5F9] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-2 px-2 text-[11px] font-semibold text-[#475569]">Parameter</th>
                      <th className="py-2 px-2 text-[11px] font-semibold text-[#475569] w-20">Unit</th>
                      <th className="py-2 px-2 text-[11px] font-semibold text-[#475569]">Male Ref</th>
                      <th className="py-2 px-2 text-[11px] font-semibold text-[#475569]">Female Ref</th>
                      <th className="py-2 px-2 text-[11px] font-semibold text-[#475569] w-16">Low</th>
                      <th className="py-2 px-2 text-[11px] font-semibold text-[#475569] w-16">High</th>
                      <th className="py-2 px-2 text-[11px] font-semibold text-[#475569]">Method</th>
                      <th className="py-2 px-2 w-8" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {tParameters.map((p) => (
                      <tr key={p.id}>
                        <td className="p-1.5">
                          <input
                            value={p.name}
                            onChange={(e) => updateTestParameter(p.id, { name: e.target.value })}
                            placeholder="e.g., Hemoglobin"
                            className="w-full px-2 py-1 rounded border border-[#CBD5E1] text-[12px]"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            value={p.unit}
                            onChange={(e) => updateTestParameter(p.id, { unit: e.target.value })}
                            placeholder="g/dL"
                            className="w-full px-2 py-1 rounded border border-[#CBD5E1] text-[12px] font-mono"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            value={p.refRangeMale}
                            onChange={(e) => updateTestParameter(p.id, { refRangeMale: e.target.value })}
                            placeholder="13.0 - 17.0"
                            className="w-full px-2 py-1 rounded border border-[#CBD5E1] text-[12px]"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            value={p.refRangeFemale}
                            onChange={(e) => updateTestParameter(p.id, { refRangeFemale: e.target.value })}
                            placeholder="12.0 - 15.5"
                            className="w-full px-2 py-1 rounded border border-[#CBD5E1] text-[12px]"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            step="any"
                            value={p.lowNormal ?? ''}
                            onChange={(e) =>
                              updateTestParameter(p.id, {
                                lowNormal: e.target.value === '' ? undefined : Number(e.target.value),
                              })
                            }
                            placeholder="Min"
                            className="w-full px-1.5 py-1 rounded border border-[#CBD5E1] text-[12px] font-mono tabular-nums"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            step="any"
                            value={p.highNormal ?? ''}
                            onChange={(e) =>
                              updateTestParameter(p.id, {
                                highNormal: e.target.value === '' ? undefined : Number(e.target.value),
                              })
                            }
                            placeholder="Max"
                            className="w-full px-1.5 py-1 rounded border border-[#CBD5E1] text-[12px] font-mono tabular-nums"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            value={p.method ?? ''}
                            onChange={(e) => updateTestParameter(p.id, { method: e.target.value })}
                            placeholder="Method"
                            className="w-full px-2 py-1 rounded border border-[#CBD5E1] text-[12px]"
                          />
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => removeTestParameter(p.id)}
                            className="p-1 rounded text-[#9F1239] hover:bg-[#FFF1F2] cursor-pointer"
                            aria-label="Remove parameter"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Clinical Interpretation / Guideline Note</label>
              <textarea
                rows={2}
                value={tInterpretationNote}
                onChange={(e) => setTInterpretationNote(e.target.value)}
                placeholder="Printed below test results on the NABL report sheet..."
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[12px]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTestModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer">Save Test & Template</button>
          </div>
        </form>
      </Modal>

      {/* Add Doctor Modal */}
      <Modal open={docModalOpen} onClose={() => setDocModalOpen(false)} title="Add Referring Doctor">
        <form onSubmit={handleSaveDoctor} className="space-y-3">
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Doctor Name</label>
            <input value={dName} onChange={(e) => setDName(e.target.value)} placeholder="Dr. ..." className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Department</label>
              <input value={dDept} onChange={(e) => setDDept(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Qualification</label>
              <input value={dQual} onChange={(e) => setDQual(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Phone</label>
            <input value={dPhone} onChange={(e) => setDPhone(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setDocModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer">Save Doctor</button>
          </div>
        </form>
      </Modal>

      {/* Add Supplier Modal */}
      <Modal open={supModalOpen} onClose={() => setSupModalOpen(false)} title="Add Approved Supplier">
        <form onSubmit={handleSaveSupplier} className="space-y-3">
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Supplier Name</label>
            <input value={sName} onChange={(e) => setSName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" required />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">GSTIN</label>
            <input value={sGstin} onChange={(e) => setSGstin(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Contact Person</label>
              <input value={sContact} onChange={(e) => setSContact(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Phone</label>
              <input value={sPhone} onChange={(e) => setSPhone(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setSupModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer">Save Supplier</button>
          </div>
        </form>
      </Modal>

      {/* Add Department Modal */}
      <Modal open={deptModalOpen} onClose={() => setDeptModalOpen(false)} title="Add Lab Department / Section">
        <form onSubmit={handleSaveDept} className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Code</label>
              <input value={dpCode} onChange={(e) => setDpCode(e.target.value)} placeholder="HIST" className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" />
            </div>
            <div className="col-span-2">
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Department Name</label>
              <input value={dpName} onChange={(e) => setDpName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" required />
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Head of Department</label>
            <input value={dpHead} onChange={(e) => setDpHead(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Primary Analyzer</label>
            <input value={dpAnalyzer} onChange={(e) => setDpAnalyzer(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setDeptModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer">Save Department</button>
          </div>
        </form>
      </Modal>
      {/* Add / Edit Reagent Modal */}
      <Modal
        open={reagentModalOpen}
        onClose={() => setReagentModalOpen(false)}
        title={editingReagent ? 'Edit Reagent & Test Usage' : 'Add New Reagent'}
        subtitle="Define how many tests each pack performs and exact reagent consumption per single test"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveReagent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Reagent Code *</label>
              <input value={rCode} onChange={(e) => setRCode(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" required />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Reagent / Consumable Name *</label>
              <input value={rName} onChange={(e) => setRName(e.target.value)} placeholder="e.g., Cholesterol Liquizyme Reagent (4x50mL)" className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" required />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Category</label>
              <select value={rCategory} onChange={(e) => setRCategory(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white">
                <option>Biochemistry Reagents</option>
                <option>Hematology Reagents</option>
                <option>Immunoassay Kits</option>
                <option>Biochemistry Kits</option>
                <option>Serology Kits</option>
                <option>Microbiology Media</option>
                <option>Consumables</option>
                <option>Plasticware</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Linked Lab Test</label>
              <select value={rLinkedTestCode} onChange={(e) => setRLinkedTestCode(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white">
                <option value="">General / Multiple Tests</option>
                {tests.map((t) => (
                  <option key={t.id} value={t.code}>{t.code} — {t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Supplier</label>
              <select value={rSupplier} onChange={(e) => setRSupplier(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white">
                {suppliers.map((s) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Reagent Usage per Single Test Highlight Box */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-3">
            <p className="text-[13px] font-semibold text-[#0C4A6E]">Test Yield & Usage per Single Test</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">No. of Tests per {rUnit || 'Unit'} *</label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={rTestsPerUnit}
                  onChange={(e) => setRTestsPerUnit(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[13px] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                  required
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Reagent Usage / Single Test *</label>
                <input
                  type="number"
                  min={0.01}
                  step="any"
                  value={rUsagePerTest}
                  onChange={(e) => setRUsagePerTest(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[13px] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 focus:border-[#0D9488]"
                  required
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Usage Unit</label>
                <select
                  value={rUsageUnit}
                  onChange={(e) => setRUsageUnit(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[13px]"
                >
                  <option value="Test">Test</option>
                  <option value="mL">mL</option>
                  <option value="µL">µL</option>
                  <option value="Cassette">Cassette</option>
                  <option value="Cartridge">Cartridge</option>
                  <option value="Tube">Tube</option>
                  <option value="Tips">Tips</option>
                  <option value="Strip">Strip</option>
                  <option value="Drop">Drop</option>
                </select>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-3 gap-2 text-[12px]">
              <div>
                <span className="text-[#627188]">Usage per Test: </span>
                <span className="font-mono font-semibold text-[#115E59] tabular-nums">{rUsagePerTest || 0} {rUsageUnit}</span>
              </div>
              <div>
                <span className="text-[#627188]">Cost per Test: </span>
                <span className="font-mono font-semibold text-[#047857] tabular-nums">{formatINR(costPerTestPreview)}</span>
              </div>
              <div>
                <span className="text-[#627188]">Total Stock Capacity: </span>
                <span className="font-mono font-semibold text-[#0C4A6E] tabular-nums">
                  {(parsedStock * parsedTestsPerUnit).toLocaleString('en-IN')} tests
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Pack Unit</label>
              <select value={rUnit} onChange={(e) => setRUnit(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white">
                <option>Kit</option>
                <option>Pack</option>
                <option>Bottle</option>
                <option>Can</option>
                <option>Box</option>
                <option>Vial</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Unit Cost (₹)</label>
              <input type="number" min={0} value={rUnitValue} onChange={(e) => setRUnitValue(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono tabular-nums" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">{editingReagent ? 'Current Stock' : 'Opening Stock'}</label>
              <input
                type="number"
                min={0}
                value={rOpening}
                onChange={(e) => setROpening(e.target.value)}
                disabled={Boolean(editingReagent)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono tabular-nums disabled:bg-[#F1F5F9] disabled:text-[#627188]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Par / Reorder</label>
              <input type="number" min={0} value={rReorder} onChange={(e) => setRReorder(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono tabular-nums" />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">HSN Code</label>
              <input value={rHsn} onChange={(e) => setRHsn(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">GST %</label>
              <select value={rGst} onChange={(e) => setRGst(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white">
                <option value="0">0%</option>
                <option value="5">5%</option>
                <option value="12">12%</option>
                <option value="18">18%</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Batch No</label>
              <input value={rBatch} onChange={(e) => setRBatch(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Expiry Date</label>
              <input type="date" value={rExpiry} onChange={(e) => setRExpiry(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums" />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setReagentModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer">
              {editingReagent ? 'Update Reagent' : 'Save New Reagent'}
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
};
