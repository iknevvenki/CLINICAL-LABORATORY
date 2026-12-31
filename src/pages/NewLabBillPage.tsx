import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Printer, Save, Search, Trash2, X } from 'lucide-react';
import { useLabSuite } from '../context/LabSuiteContext';
import type { BillItem, BillStatus, PaymentMode, PriorityType, VisitType } from '../types/lab';
import { formatINR } from '../utils/format';
import { OfflineAutocorrectButton, VoiceAssistantButton } from '../components/ui/VoiceAssistantButton';

export const NewLabBillPage: React.FC = () => {
  const {
    bills,
    editingBillId,
    tests,
    doctors,
    billSeries,
    addBill,
    updateBill,
    clearEditingBill,
    showToast,
    navigate,
    openReceipt,
  } = useLabSuite();

  const [visitType, setVisitType] = useState<VisitType>('OP');
  const [uhid, setUhid] = useState(`UHID-${Math.floor(10485 + Math.random() * 400)}`);
  const [patientName, setPatientName] = useState('');
  const [age, setAge] = useState('42');
  const [sex, setSex] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [phone, setPhone] = useState('');
  const [wardBed, setWardBed] = useState('');
  const [priority, setPriority] = useState<PriorityType>('Routine');
  const [doctorId, setDoctorId] = useState(doctors[0]?.id ?? '');
  const [provisionalNotes, setProvisionalNotes] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItems, setSelectedItems] = useState<BillItem[]>([
    {
      testId: tests[0]?.id ?? 't-1',
      code: tests[0]?.code ?? 'LAB-CBC',
      name: tests[0]?.name ?? 'Complete Blood Count (CBC)',
      section: tests[0]?.section ?? 'Hematology',
      qty: 1,
      rate: tests[0]?.opRate ?? 450,
      discount: 0,
      net: tests[0]?.opRate ?? 450,
    },
  ]);

  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [paymentRef, setPaymentRef] = useState('');
  const [paidOverride, setPaidOverride] = useState<string>('');

  const editingBill = useMemo(
    () => (editingBillId ? bills.find((b) => b.id === editingBillId) ?? null : null),
    [editingBillId, bills]
  );

  useEffect(() => {
    if (!editingBill) return;
    setVisitType(editingBill.visitType);
    setUhid(editingBill.uhid);
    setPatientName(editingBill.patientName);
    setAge(String(editingBill.age));
    setSex(editingBill.sex);
    setPhone(editingBill.phone === '—' ? '' : editingBill.phone);
    setWardBed(editingBill.wardBed ?? '');
    setPriority(editingBill.priority);
    const matchedDoc = doctors.find((d) => d.name === editingBill.referredDoctor);
    if (matchedDoc) setDoctorId(matchedDoc.id);
    setProvisionalNotes(editingBill.provisionalNotes ?? '');
    setSelectedItems(editingBill.items.map((i) => ({ ...i })));
    setPaymentMode(editingBill.paymentMode);
    setPaymentRef(editingBill.paymentRef ?? '');
    setPaidOverride(String(editingBill.paidAmount));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingBill?.id]);

  const activeDoctor = doctors.find((d) => d.id === doctorId) ?? doctors[0];

  const extraVocab = useMemo(
    () => [...tests.map((t) => t.name), ...doctors.map((d) => d.name)],
    [tests, doctors]
  );

  const voiceContext = useMemo(
    () => ({
      tests: tests.filter((t) => t.active).map((t) => ({ code: t.code, name: t.name, opRate: t.opRate, ipRate: t.ipRate })),
      doctors: doctors.filter((d) => d.active).map((d) => ({ id: d.id, name: d.name, department: d.department })),
    }),
    [tests, doctors]
  );

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tests
      .filter((t) => t.active)
      .filter((t) => !q || t.name.toLowerCase().includes(q) || t.code.toLowerCase().includes(q) || t.section.toLowerCase().includes(q));
  }, [tests, searchQuery]);

  const handleVisitTypeChange = (next: VisitType) => {
    setVisitType(next);
    setSelectedItems((prev) =>
      prev.map((item) => {
        const master = tests.find((t) => t.id === item.testId);
        if (!master) return item;
        const rate = next === 'IP' ? master.ipRate : master.opRate;
        const net = Math.max(0, rate * item.qty - item.discount);
        return { ...item, rate, net };
      })
    );
    if (next === 'IP') setPaymentMode('IP Credit');
    else if (paymentMode === 'IP Credit') setPaymentMode('UPI');
  };

  const addTest = (testId: string) => {
    const master = tests.find((t) => t.id === testId);
    if (!master) return;
    if (selectedItems.some((i) => i.testId === master.id)) {
      showToast(`${master.code} is already added to this bill.`, 'info');
      return;
    }
    const rate = visitType === 'IP' ? master.ipRate : master.opRate;
    setSelectedItems((prev) => [
      ...prev,
      {
        testId: master.id,
        code: master.code,
        name: master.name,
        section: master.section,
        qty: 1,
        rate,
        discount: 0,
        net: rate,
      },
    ]);
  };

  const updateDiscount = (testId: string, discountValue: string) => {
    const disc = Math.max(0, Number(discountValue) || 0);
    setSelectedItems((prev) =>
      prev.map((item) => {
        if (item.testId !== testId) return item;
        const clampedDisc = Math.min(disc, item.rate * item.qty);
        return { ...item, discount: clampedDisc, net: item.rate * item.qty - clampedDisc };
      })
    );
  };

  const removeItem = (testId: string) => {
    setSelectedItems((prev) => prev.filter((i) => i.testId !== testId));
  };

  const grossAmount = selectedItems.reduce((s, i) => s + i.rate * i.qty, 0);
  const totalDiscount = selectedItems.reduce((s, i) => s + i.discount, 0);
  const netAmount = Math.max(0, grossAmount - totalDiscount);

  const isCreditMode = paymentMode === 'IP Credit' || paymentMode === 'TPA Credit';
  const effectivePaid = paidOverride !== '' ? Math.min(netAmount, Math.max(0, Number(paidOverride) || 0)) : isCreditMode ? 0 : netAmount;
  const balanceDue = Math.max(0, netAmount - effectivePaid);

  const applyVoiceToBill = (parsed: Record<string, unknown>) => {
    const vt = parsed.visitType;
    const nextVisit: VisitType = vt === 'IP' || vt === 'Lab' || vt === 'OP' ? vt : visitType;
    if (vt === 'IP' || vt === 'Lab' || vt === 'OP') {
      handleVisitTypeChange(nextVisit);
    }
    if (typeof parsed.patientName === 'string' && parsed.patientName.trim()) setPatientName(parsed.patientName.trim());
    if (typeof parsed.age === 'number' && parsed.age > 0) setAge(String(Math.round(parsed.age)));
    if (parsed.sex === 'Male' || parsed.sex === 'Female' || parsed.sex === 'Other') setSex(parsed.sex);
    if (typeof parsed.phone === 'string' && parsed.phone.trim()) setPhone(parsed.phone.trim());
    if (typeof parsed.wardBed === 'string' && parsed.wardBed.trim()) setWardBed(parsed.wardBed.trim());
    if (parsed.priority === 'Routine' || parsed.priority === 'Urgent' || parsed.priority === 'STAT') setPriority(parsed.priority);
    if (typeof parsed.doctorName === 'string' && parsed.doctorName.trim()) {
      const docMatch = doctors.find((d) => d.name.toLowerCase().includes((parsed.doctorName as string).toLowerCase()));
      if (docMatch) setDoctorId(docMatch.id);
    }
    if (Array.isArray(parsed.testCodes) && parsed.testCodes.length > 0) {
      const wanted = parsed.testCodes.map((c) => String(c).toUpperCase());
      const nextItems: BillItem[] = [];
      for (const code of wanted) {
        const master = tests.find((t) => t.code.toUpperCase() === code);
        if (!master || nextItems.some((x) => x.testId === master.id)) continue;
        const rate = nextVisit === 'IP' ? master.ipRate : master.opRate;
        nextItems.push({
          testId: master.id,
          code: master.code,
          name: master.name,
          section: master.section,
          qty: 1,
          rate,
          discount: 0,
          net: rate,
        });
      }
      if (nextItems.length > 0) {
        if (typeof parsed.discountAmount === 'number' && parsed.discountAmount > 0) {
          const perFirst = Math.min(parsed.discountAmount, nextItems[0].rate * nextItems[0].qty);
          nextItems[0] = { ...nextItems[0], discount: perFirst, net: nextItems[0].rate * nextItems[0].qty - perFirst };
        }
        setSelectedItems(nextItems);
      }
    }
    if (
      parsed.paymentMode === 'Cash' ||
      parsed.paymentMode === 'UPI' ||
      parsed.paymentMode === 'Card' ||
      parsed.paymentMode === 'IP Credit' ||
      parsed.paymentMode === 'TPA Credit'
    ) {
      setPaymentMode(parsed.paymentMode);
      setPaidOverride('');
    }
    if (typeof parsed.paidAmount === 'number' && parsed.paidAmount >= 0) {
      setPaidOverride(String(parsed.paidAmount));
    }
    if (typeof parsed.provisionalNotes === 'string' && parsed.provisionalNotes.trim()) {
      setProvisionalNotes(parsed.provisionalNotes.trim());
    }
    showToast(typeof parsed.summary === 'string' ? parsed.summary : 'Voice Assistant filled billing form.');
  };

  const handleSave = (mode: 'draft' | 'print') => {
    if (!patientName.trim()) {
      showToast('Please enter patient name before saving.', 'error');
      return;
    }
    if (selectedItems.length === 0) {
      showToast('Add at least one lab investigation.', 'error');
      return;
    }
    const status: BillStatus = mode === 'draft' ? 'Draft' : balanceDue === 0 ? 'Paid' : 'Pending';
    const payload = {
      uhid: uhid.trim() || `UHID-${Math.floor(10500 + Math.random() * 500)}`,
      patientName: patientName.trim(),
      age: Number(age) || 35,
      sex,
      phone: phone.trim() || '—',
      visitType,
      wardBed: visitType === 'IP' ? wardBed.trim() || 'Ward 3B' : undefined,
      priority,
      referredDoctor: activeDoctor?.name ?? 'Self / Walk-in',
      referredDept: activeDoctor?.department ?? 'Direct Lab',
      items: selectedItems,
      grossAmount,
      totalDiscount,
      netAmount,
      paidAmount: mode === 'draft' ? 0 : effectivePaid,
      balanceDue: mode === 'draft' ? netAmount : balanceDue,
      paymentMode,
      paymentRef: paymentRef.trim() || undefined,
      status,
      provisionalNotes: provisionalNotes.trim() || undefined,
    };

    if (editingBill) {
      const updated = updateBill(editingBill.id, payload);
      if (updated) {
        if (mode === 'print') {
          showToast(`Bill ${updated.billNo} updated. Ready to print.`);
          openReceipt(updated.id);
        } else {
          showToast(`Bill ${updated.billNo} updated and saved.`);
          navigate('overview');
        }
      }
      return;
    }

    const created = addBill(payload);
    if (mode === 'print') {
      showToast(`Bill ${created.billNo} created. Ready to print.`);
      openReceipt(created.id);
    } else {
      showToast(`Draft ${created.billNo} saved to billing register.`, 'info');
      navigate('overview');
    }
  };

  return (
    <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      {/* Header Row */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#1E293B] tracking-tight">
            {editingBill ? `Edit Lab Bill — ${editingBill.billNo}` : 'New Lab Bill'}
          </h1>
          <p className="text-[14px] text-[#475569]">
            {editingBill ? (
              <>
                Editing existing invoice · Sample ID:{' '}
                <span className="font-mono font-semibold text-[#0F766E]">{editingBill.sampleId}</span>
              </>
            ) : (
              <>
                Next Bill No:{' '}
                <span className="font-mono font-semibold text-[#0C4A6E]">
                  {billSeries.labBillPrefix}
                  {billSeries.labBillNextNo}
                </span>{' '}
                · Sample ID:{' '}
                <span className="font-mono font-semibold text-[#0F766E]">
                  {billSeries.samplePrefix}
                  {billSeries.sampleNextNo}
                </span>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {editingBill && (
            <button
              type="button"
              onClick={() => {
                clearEditingBill();
                navigate('overview');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#FECDD3] text-[#9F1239] text-[13px] font-semibold hover:bg-[#FFF1F2] cursor-pointer whitespace-nowrap"
            >
              <X className="w-4 h-4" />
              <span>Cancel Edit</span>
            </button>
          )}
          <VoiceAssistantButton
            mode="billing"
            label="Voice AI"
            context={voiceContext}
            extraVocab={extraVocab}
            examples={[
              'Ramesh Kumar 42 male OP CBC and lipid profile paid by UPI',
              'Priya Devi 35 female urgent thyroid profile and HbA1c cash discount 100',
            ]}
            onApply={applyVoiceToBill}
          />
          <button
            type="button"
            onClick={() => handleSave('draft')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#1E293B] text-[13px] font-semibold hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span>{editingBill ? 'Save Changes' : 'Save Draft'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSave('print')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] clinical-shadow cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>{editingBill ? 'Update & Print' : 'Save & Print Bill'}</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 8 Columns: Patient Form + Test Picker + Selected Items */}
        <div className="xl:col-span-8 flex flex-col gap-6">
          {/* Patient & Visit Details */}
          <section className="bg-white border border-[#E2E8F0] rounded-[10px] p-6 clinical-shadow">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-[16px] font-semibold text-[#1E293B]">Patient & Visit Details</h2>
              <div className="inline-flex items-center p-1 rounded-lg bg-[#F1F5F9] gap-1">
                {(
                  [
                    { id: 'OP', label: 'OP' },
                    { id: 'IP', label: 'IP' },
                    { id: 'Lab', label: 'Walk-in Lab' },
                  ] as const
                ).map((vt) => (
                  <button
                    key={vt.id}
                    type="button"
                    onClick={() => handleVisitTypeChange(vt.id)}
                    className={`px-3 py-1 rounded-[6px] text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      visitType === vt.id ? 'bg-[#0C4A6E] text-white' : 'text-[#475569] hover:text-[#1E293B]'
                    }`}
                  >
                    {vt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">UHID / Patient ID</label>
                <input
                  value={uhid}
                  onChange={(e) => setUhid(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30 focus:border-[#0C4A6E]"
                />
              </div>
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[12px] font-medium text-[#475569]">Patient Full Name *</label>
                  <OfflineAutocorrectButton
                    value={patientName}
                    extraVocab={extraVocab}
                    onCorrected={(corrected, count) => {
                      setPatientName(corrected);
                      showToast(count > 0 ? `Corrected ${count} word(s).` : 'Name looks good.', 'info');
                    }}
                  />
                </div>
                <input
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="e.g., Rameshwaram Pillai"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30 focus:border-[#0C4A6E]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Age / Sex</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-20 px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30"
                  />
                  <select
                    value={sex}
                    onChange={(e) => setSex(e.target.value as 'Male' | 'Female' | 'Other')}
                    className="flex-1 px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Mobile Number</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="98427 XXXXX"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PriorityType)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30"
                >
                  <option value="Routine">Routine</option>
                  <option value="Urgent">Urgent</option>
                  <option value="STAT">STAT</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Referred Doctor</label>
                <select
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30"
                >
                  {doctors.filter((d) => d.active).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.department})
                    </option>
                  ))}
                </select>
              </div>
              {visitType === 'IP' ? (
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">Ward / Bed No</label>
                  <input
                    value={wardBed}
                    onChange={(e) => setWardBed(e.target.value)}
                    placeholder="e.g., Ward 3B · Bed 14"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30"
                  />
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[12px] font-medium text-[#475569]">Provisional Notes</label>
                    <OfflineAutocorrectButton
                      value={provisionalNotes}
                      extraVocab={extraVocab}
                      onCorrected={(corrected, count) => {
                        setProvisionalNotes(corrected);
                        showToast(count > 0 ? `Offline library fixed ${count} word(s).` : 'No spelling issues found.', 'info');
                      }}
                    />
                  </div>
                  <input
                    value={provisionalNotes}
                    onChange={(e) => setProvisionalNotes(e.target.value)}
                    placeholder="Clinical indication"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30"
                  />
                </div>
              )}
            </div>
          </section>

          {/* Lab Tests & Investigations */}
          <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
            <div className="p-6 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-[#1E293B]">Lab Tests & Investigations</h2>
                <p className="text-[13px] text-[#627188]">
                  Showing {visitType === 'IP' ? 'IP Tariff' : 'OP / Walk-in Tariff'} rates from Lab Test Master
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#627188] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search test name or code..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30"
                />
              </div>
            </div>

            {/* Quick Catalog Chips */}
            <div className="p-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap gap-2 max-h-40 overflow-y-auto">
              {filteredCatalog.map((test) => {
                const alreadyAdded = selectedItems.some((i) => i.testId === test.id);
                const price = visitType === 'IP' ? test.ipRate : test.opRate;
                return (
                  <button
                    key={test.id}
                    type="button"
                    onClick={() => addTest(test.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-colors cursor-pointer ${
                      alreadyAdded
                        ? 'bg-[#CCFBF1] border-[#0D9488] text-[#115E59]'
                        : 'bg-white border-[#E2E8F0] text-[#1E293B] hover:border-[#0C4A6E]'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span className="font-mono">{test.code}</span>
                    <span>{test.name}</span>
                    <span className="tabular-nums text-[#627188]">₹{price}</span>
                  </button>
                );
              })}
            </div>

            {/* Selected Tests Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-2.5 px-4 text-[12px] font-semibold text-[#475569]">Code</th>
                    <th className="py-2.5 px-4 text-[12px] font-semibold text-[#475569]">Investigation Name</th>
                    <th className="py-2.5 px-4 text-[12px] font-semibold text-[#475569]">Section</th>
                    <th className="py-2.5 px-4 text-[12px] font-semibold text-[#475569] text-right">Rate (₹)</th>
                    <th className="py-2.5 px-4 text-[12px] font-semibold text-[#475569] text-right">Disc (₹)</th>
                    <th className="py-2.5 px-4 text-[12px] font-semibold text-[#475569] text-right">Net (₹)</th>
                    <th className="py-2.5 px-4 text-[12px] font-semibold text-[#475569] text-center">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {selectedItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[13px] text-[#627188]">
                        No investigations selected. Click any test above to add it to this bill.
                      </td>
                    </tr>
                  ) : (
                    selectedItems.map((item) => (
                      <tr key={item.testId}>
                        <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E] whitespace-nowrap">{item.code}</td>
                        <td className="py-3 px-4 text-[13px] font-medium text-[#1E293B]">{item.name}</td>
                        <td className="py-3 px-4 text-[13px] text-[#475569] whitespace-nowrap">{item.section}</td>
                        <td className="py-3 px-4 text-[13px] text-right tabular-nums whitespace-nowrap">{item.rate.toFixed(2)}</td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <input
                            type="number"
                            min={0}
                            max={item.rate}
                            value={item.discount}
                            onChange={(e) => updateDiscount(item.testId, e.target.value)}
                            className="w-20 px-2 py-1 text-right rounded border border-[#CBD5E1] text-[12px] tabular-nums focus:outline-none focus:ring-1 focus:ring-[#0C4A6E]"
                          />
                        </td>
                        <td className="py-3 px-4 text-[13px] font-semibold text-right tabular-nums whitespace-nowrap text-[#1E293B]">
                          {item.net.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => removeItem(item.testId)}
                            className="p-1.5 rounded-lg text-[#BE123C] hover:bg-[#FFF1F2] transition-colors cursor-pointer"
                            aria-label={`Remove ${item.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Right 4 Columns: Payment & Settlement */}
        <section className="xl:col-span-4 bg-white border border-[#E2E8F0] rounded-[10px] p-6 clinical-shadow flex flex-col gap-5 sticky top-20">
          <div className="border-b border-[#E2E8F0] pb-3">
            <h2 className="text-[16px] font-semibold text-[#1E293B]">Payment & Settlement</h2>
            <p className="text-[13px] text-[#627188]">{selectedItems.length} investigations selected</p>
          </div>

          <div className="space-y-2.5 text-[14px]">
            <div className="flex justify-between">
              <span className="text-[#475569]">Gross Amount</span>
              <span className="font-mono tabular-nums text-[#1E293B]">{formatINR(grossAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#475569]">Total Discount</span>
              <span className="font-mono tabular-nums text-[#B45309]">− {formatINR(totalDiscount)}</span>
            </div>
            <div className="flex justify-between pt-3 border-t border-[#CBD5E1] items-baseline">
              <span className="font-semibold text-[#1E293B]">Net Payable</span>
              <span className="text-[24px] font-bold tabular-nums text-[#0F766E]">{formatINR(netAmount)}</span>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Payment Mode</label>
              <div className="grid grid-cols-2 gap-2">
                {(['Cash', 'UPI', 'Card', 'IP Credit', 'TPA Credit'] as PaymentMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setPaymentMode(mode);
                      setPaidOverride('');
                    }}
                    className={`px-3 py-2 rounded-lg text-[12px] font-semibold border transition-colors cursor-pointer ${
                      paymentMode === mode
                        ? 'bg-[#0C4A6E] text-white border-[#0C4A6E]'
                        : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Amount Collected Now (₹)</label>
              <input
                type="number"
                min={0}
                max={netAmount}
                value={paidOverride !== '' ? paidOverride : effectivePaid}
                onChange={(e) => setPaidOverride(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Payment Reference / UTR</label>
              <input
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder="e.g., UPI-436190XXXX"
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30"
              />
            </div>

            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex justify-between items-center text-[13px]">
              <span className="text-[#475569]">Balance Due</span>
              <span className={`font-mono font-semibold tabular-nums ${balanceDue > 0 ? 'text-[#B45309]' : 'text-[#047857]'}`}>
                {formatINR(balanceDue)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <VoiceAssistantButton
              mode="billing"
              label="Voice AI"
              context={voiceContext}
              extraVocab={extraVocab}
              examples={[
                'Ramesh Kumar 42 male OP CBC and lipid profile paid by UPI',
                'Add fasting blood sugar and HbA1c cash discount 50',
              ]}
              onApply={applyVoiceToBill}
            />
            <button
              type="button"
              onClick={() => handleSave('print')}
              className="flex-1 py-2.5 px-4 rounded-lg bg-[#0F766E] text-white text-[14px] font-semibold hover:bg-[#0C4A6E] transition-colors clinical-shadow flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{editingBill ? 'Update & Print Bill' : 'Save & Print Lab Bill'}</span>
            </button>
          </div>
        </section>
      </div>
    </main>
  );
};
