import React, { useMemo, useState } from 'react';
import { Download, Printer, Search } from 'lucide-react';
import { useLabSuite } from '../context/LabSuiteContext';
import { exportToCSV, formatINR } from '../utils/format';
import { PageTabs, StatusLabel } from '../components/ui/CommonUI';

const TABS = [
  'Form 25 - Daily Case Register',
  'Part D',
  'Consultation Review Report',
  'IP Patient List',
  'Referred Doctorwise - Patients List',
];

export const OperationalReportsPage: React.FC = () => {
  const { bills, showToast } = useLabSuite();
  const [activeTab, setActiveTab] = useState(TABS[0]);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bills.filter((b) => {
      const tabOk = activeTab === 'IP Patient List' ? b.visitType === 'IP' : true;
      const qOk = !q || b.patientName.toLowerCase().includes(q) || b.uhid.toLowerCase().includes(q) || b.referredDoctor.toLowerCase().includes(q);
      return tabOk && qOk;
    });
  }, [bills, activeTab, query]);

  const handleExport = () => {
    exportToCSV(
      `gmh-${activeTab.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`,
      ['Sl. No', 'Case Date', 'UHID / Lab No', 'Patient Name', 'Age / Sex', 'Referring Doctor', 'Department', 'Investigations', 'Provisional Notes', 'Status'],
      filtered.map((b, i) => [
        String(i + 1).padStart(2, '0'),
        b.dateTime,
        `${b.uhid} / ${b.billNo}`,
        b.patientName,
        `${b.age} Y / ${b.sex[0]}`,
        b.referredDoctor,
        b.referredDept,
        b.items.map((x) => x.name).join('; '),
        b.provisionalNotes ?? '—',
        b.status === 'Paid' ? 'Verified' : 'In Process',
      ])
    );
    showToast(`${activeTab} exported to CSV.`);
  };

  return (
    <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#1E293B] tracking-tight">{activeTab}</h1>
          <p className="text-[14px] text-[#475569]">Operational & Regulatory Reports · Statutory hospital & NABL registers</p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#1E293B] text-[13px] font-semibold hover:bg-[#F8FAFC] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] clinical-shadow cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Register</span>
          </button>
        </div>
      </section>

      <PageTabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
        <div className="p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-80 no-print">
            <Search className="w-4 h-4 text-[#627188] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search patient, UHID, or doctor..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
            />
          </div>
          <p className="text-[13px] text-[#627188] tabular-nums">{filtered.length} records in register</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
              <tr>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Sl. No</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Case Date</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">UHID / Lab No</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Patient Name</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Age / Sex</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Referring Doctor</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Department / Section</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569]">Investigation / Procedure</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569]">Provisional Notes</th>
                {activeTab === 'Referred Doctorwise - Patients List' && (
                  <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right whitespace-nowrap">Bill (₹)</th>
                )}
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((b, idx) => (
                <tr key={b.id} className="hover:bg-[#F8FAFC]">
                  <td className="py-3 px-3 font-mono text-[12px] text-[#627188] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </td>
                  <td className="py-3 px-3 text-[12px] text-[#475569] whitespace-nowrap">{b.dateTime.split(',')[0]}</td>
                  <td className="py-3 px-3 font-mono text-[12px] text-[#0C4A6E] whitespace-nowrap">
                    {b.uhid} / {b.billNo.replace('GMH-', '')}
                  </td>
                  <td className="py-3 px-3 text-[13px] font-semibold text-[#1E293B] whitespace-nowrap">{b.patientName}</td>
                  <td className="py-3 px-3 text-[12px] text-[#475569] whitespace-nowrap tabular-nums">
                    {b.age} Y / {b.sex[0]}
                  </td>
                  <td className="py-3 px-3 text-[12px] text-[#475569] whitespace-nowrap">{b.referredDoctor}</td>
                  <td className="py-3 px-3 text-[12px] text-[#475569] whitespace-nowrap">{b.referredDept}</td>
                  <td className="py-3 px-3 text-[12px] text-[#1E293B]">
                    {b.items.map((x) => x.name.split(' (')[0]).join(', ')}
                  </td>
                  <td className="py-3 px-3 text-[12px] text-[#627188]">{b.provisionalNotes || '—'}</td>
                  {activeTab === 'Referred Doctorwise - Patients List' && (
                    <td className="py-3 px-3 text-[12px] font-semibold text-right tabular-nums">{formatINR(b.netAmount)}</td>
                  )}
                  <td className="py-3 px-3 whitespace-nowrap">
                    <StatusLabel status={b.status === 'Paid' ? 'Verified' : 'In Process'} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
};
