import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Download, FileText, Filter, IndianRupee, Printer, Receipt } from 'lucide-react';
import { useLabSuite } from '../context/LabSuiteContext';
import { exportToCSV, formatINR } from '../utils/format';
import { KpiCard, PageTabs, VisitBadge } from '../components/ui/CommonUI';

const TABS = [
  'Lab Bill Detail',
  'Investigation IP Bill Detail',
  'Consultation Bill Detail',
  'IP Bill Detail',
  'OP Bill Detail',
];

export const BillingDetailReportsPage: React.FC = () => {
  const { bills, openReceipt, showToast } = useLabSuite();
  const [activeTab, setActiveTab] = useState(TABS[0]);
  const [modeFilter, setModeFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState<string[]>([bills[0]?.id ?? '']);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bills.filter((b) => {
      const tabMatch =
        activeTab === 'Lab Bill Detail' ||
        (activeTab.includes('IP') && b.visitType === 'IP') ||
        (activeTab.includes('OP') && b.visitType === 'OP') ||
        activeTab === 'Consultation Bill Detail';
      const modeMatch = modeFilter === 'All' || b.paymentMode === modeFilter;
      const qMatch =
        !q || b.billNo.toLowerCase().includes(q) || b.patientName.toLowerCase().includes(q) || b.referredDoctor.toLowerCase().includes(q);
      return tabMatch && modeMatch && qMatch;
    });
  }, [bills, activeTab, modeFilter, search]);

  const totalRevenue = filtered.reduce((s, b) => s + b.netAmount, 0);
  const avgBill = filtered.length ? totalRevenue / filtered.length : 0;

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleExport = () => {
    exportToCSV(
      'gmh-billing-detail-report.csv',
      ['Bill No', 'Date', 'Patient Name', 'UHID', 'Visit Type', 'Tests Count', 'Gross', 'Discount', 'Net', 'Mode', 'Doctor'],
      filtered.map((b) => [
        b.billNo,
        b.dateTime,
        b.patientName,
        b.uhid,
        b.visitType,
        b.items.length,
        b.grossAmount,
        b.totalDiscount,
        b.netAmount,
        b.paymentMode,
        b.referredDoctor,
      ])
    );
    showToast('Billing detail report exported.');
  };

  return (
    <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#1E293B] tracking-tight">{activeTab}</h1>
          <p className="text-[14px] text-[#475569]">Billing Detail Reports · Expandable line-item investigation registers</p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export CSV</span>
        </button>
      </section>

      <PageTabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiCard
          title="Total Invoices"
          value={`${filtered.length}`}
          badgeText="Filtered"
          badgeVariant="primary"
          subtitle="Matching selected criteria"
          icon={<FileText className="w-4 h-4" />}
          iconBg="bg-[#E0F2FE]"
          iconColor="text-[#0C4A6E]"
        />
        <KpiCard
          title="Average Bill Value (₹)"
          value={formatINR(avgBill, 0)}
          badgeText="Per visit"
          badgeVariant="secondary"
          subtitle="Mean net invoice realization"
          icon={<Receipt className="w-4 h-4" />}
          iconBg="bg-[#CCFBF1]"
          iconColor="text-[#115E59]"
        />
        <KpiCard
          title="Net Billed Revenue (₹)"
          value={formatINR(totalRevenue, 0)}
          badgeText="Net"
          badgeVariant="success"
          subtitle="After line-item discounts"
          icon={<IndianRupee className="w-4 h-4" />}
          iconBg="bg-[#ECFDF5]"
          iconColor="text-[#065F46]"
        />
      </section>

      <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
        <div className="p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[16px] font-semibold text-[#1E293B]">Lab Bill Detail Register</h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bill / patient / doctor..."
              className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-[13px] w-56"
            />
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-[13px] bg-white"
            >
              <option value="All">All Payment Modes</option>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
              <option value="IP Credit">IP Credit</option>
              <option value="TPA Credit">TPA Credit</option>
            </select>
            <button
              type="button"
              onClick={() => showToast('Filters applied to register.', 'info')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F766E] text-white text-[13px] font-medium cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Apply Filters</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
              <tr>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] w-10">Expand</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569]">Bill No</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569]">Date & Time</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569]">Patient Name & ID</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569]">Visit Type</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569]">Test / Service Description</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right">Qty</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right">Rate (₹)</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right">Discount (₹)</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right">Net Amount (₹)</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569]">Mode</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569]">Referred Doctor</th>
                <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((bill) => {
                const isOpen = expandedIds.includes(bill.id);
                return (
                  <React.Fragment key={bill.id}>
                    <tr className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => toggleExpand(bill.id)}
                          className="p-1 rounded hover:bg-[#E2E8F0] text-[#475569] cursor-pointer"
                          aria-label={`Toggle details for ${bill.billNo}`}
                        >
                          {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </button>
                      </td>
                      <td className="py-3 px-3 font-mono text-[12px] text-[#0C4A6E] whitespace-nowrap">{bill.billNo}</td>
                      <td className="py-3 px-3 text-[12px] text-[#475569] whitespace-nowrap">{bill.dateTime}</td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="text-[13px] font-semibold text-[#1E293B]">{bill.patientName}</p>
                        <p className="font-mono text-[11px] text-[#627188]">{bill.uhid}</p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap"><VisitBadge type={bill.visitType} /></td>
                      <td className="py-3 px-3 text-[12px] text-[#475569]">{bill.items.length} Lab Investigations</td>
                      <td className="py-3 px-3 text-[12px] text-right tabular-nums">{bill.items.length}</td>
                      <td className="py-3 px-3 text-[12px] text-right tabular-nums">{bill.grossAmount.toFixed(2)}</td>
                      <td className="py-3 px-3 text-[12px] text-right tabular-nums text-[#B45309]">{bill.totalDiscount.toFixed(2)}</td>
                      <td className="py-3 px-3 text-[13px] font-semibold text-right tabular-nums">{bill.netAmount.toFixed(2)}</td>
                      <td className="py-3 px-3 text-[12px] text-[#475569] whitespace-nowrap">{bill.paymentMode}</td>
                      <td className="py-3 px-3 text-[12px] text-[#475569] whitespace-nowrap">{bill.referredDoctor}</td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openReceipt(bill.id)}
                          className="p-1.5 rounded-lg text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0C4A6E] cursor-pointer"
                          aria-label={`Print ${bill.billNo}`}
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-[#F8FAFC]">
                        <td colSpan={13} className="p-4">
                          <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
                            <table className="w-full text-left border-collapse">
                              <thead className="bg-[#F1F5F9] border-b border-[#E2E8F0]">
                                <tr>
                                  <th className="py-2 px-3 text-[11px] font-semibold text-[#475569]">Test Code</th>
                                  <th className="py-2 px-3 text-[11px] font-semibold text-[#475569]">Investigation Name</th>
                                  <th className="py-2 px-3 text-[11px] font-semibold text-[#475569]">Section</th>
                                  <th className="py-2 px-3 text-[11px] font-semibold text-[#475569] text-right">Qty</th>
                                  <th className="py-2 px-3 text-[11px] font-semibold text-[#475569] text-right">Rate (₹)</th>
                                  <th className="py-2 px-3 text-[11px] font-semibold text-[#475569] text-right">Discount (₹)</th>
                                  <th className="py-2 px-3 text-[11px] font-semibold text-[#475569] text-right">Net (₹)</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#E2E8F0]">
                                {bill.items.map((item) => (
                                  <tr key={item.testId}>
                                    <td className="py-2 px-3 font-mono text-[12px] text-[#0C4A6E]">{item.code}</td>
                                    <td className="py-2 px-3 text-[12px] font-medium text-[#1E293B]">{item.name}</td>
                                    <td className="py-2 px-3 text-[12px] text-[#475569]">{item.section}</td>
                                    <td className="py-2 px-3 text-[12px] text-right tabular-nums">{item.qty}</td>
                                    <td className="py-2 px-3 text-[12px] text-right tabular-nums">{item.rate.toFixed(2)}</td>
                                    <td className="py-2 px-3 text-[12px] text-right tabular-nums text-[#B45309]">{item.discount.toFixed(2)}</td>
                                    <td className="py-2 px-3 text-[12px] font-semibold text-right tabular-nums">{item.net.toFixed(2)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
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
    </main>
  );
};
