import React, { useMemo, useState } from 'react';
import { AlertTriangle, Download, Edit3, FileText, FlaskConical, Plus, Printer, Search, Trash2, Wallet, Clock } from 'lucide-react';
import { useLabSuite } from '../context/LabSuiteContext';
import { computeStockStatus, exportToCSV, formatINR } from '../utils/format';
import { EmptyState, KpiCard, StatusLabel, VisitBadge } from '../components/ui/CommonUI';

export const OverviewPage: React.FC = () => {
  const { bills, inventory, navigate, openReceipt, openEditBill, createReportFromBill, deleteBill, showToast } = useLabSuite();
  const [filter, setFilter] = useState<'All' | 'Paid' | 'Pending' | 'Overdue'>('All');
  const [query, setQuery] = useState('');

  const filteredBills = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bills.filter((b) => {
      const matchStatus = filter === 'All' || b.status === filter;
      const matchQuery =
        !q ||
        b.billNo.toLowerCase().includes(q) ||
        b.patientName.toLowerCase().includes(q) ||
        b.uhid.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [bills, filter, query]);

  const totalRevenue = bills.reduce((s, b) => s + b.paidAmount, 0);
  const pendingDues = bills.reduce((s, b) => s + b.balanceDue, 0);
  const watchlist = inventory.filter((i) => computeStockStatus(i) !== 'In Stock');

  const handleExport = () => {
    exportToCSV(
      'gmh-shift-ledger.csv',
      ['Invoice ID', 'Date', 'Patient Name', 'UHID', 'Type', 'Ordered Panels', 'Net Amount', 'Paid', 'Balance Due', 'Mode', 'Status'],
      filteredBills.map((b) => [
        b.billNo,
        b.dateTime,
        b.patientName,
        b.uhid,
        b.visitType,
        b.items.map((i) => i.code).join('; '),
        b.netAmount,
        b.paidAmount,
        b.balanceDue,
        b.paymentMode,
        b.status,
      ])
    );
    showToast('Shift ledger exported to CSV.');
  };

  return (
    <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#1E293B] tracking-tight">Lab Billing & Inventory Overview</h1>
          <p className="text-[14px] text-[#475569]">Combined shift invoice ledger and reagent stock watchlist</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#1E293B] text-[13px] font-semibold hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Export Shift Ledger</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('new-bill')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] clinical-shadow cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Lab Bill</span>
          </button>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <KpiCard
          title="Today's Revenue"
          value={formatINR(totalRevenue, 0)}
          badgeText="Collected"
          badgeVariant="success"
          subtitle={`${bills.filter((b) => b.status === 'Paid').length} invoices settled`}
          icon={<Wallet className="w-4 h-4" />}
          iconBg="bg-[#CCFBF1]"
          iconColor="text-[#115E59]"
        />
        <KpiCard
          title="Pending Dues"
          value={formatINR(pendingDues, 0)}
          badgeText={`${bills.filter((b) => b.balanceDue > 0).length} open`}
          badgeVariant="warning"
          subtitle="IP & TPA awaiting settlement"
          icon={<Clock className="w-4 h-4" />}
          iconBg="bg-[#FFFBEB]"
          iconColor="text-[#92400E]"
        />
        <KpiCard
          title="Samples Done"
          value={`${bills.reduce((s, b) => s + b.items.length, 0)}`}
          badgeText="NABL tracked"
          badgeVariant="primary"
          subtitle={`Across ${bills.length} lab invoices`}
          icon={<FlaskConical className="w-4 h-4" />}
          iconBg="bg-[#E0F2FE]"
          iconColor="text-[#0C4A6E]"
        />
        <KpiCard
          title="Stock Alerts"
          value={`${watchlist.length} Items`}
          badgeText="Action needed"
          badgeVariant="error"
          subtitle="Low stock or expiring soon"
          icon={<AlertTriangle className="w-4 h-4" />}
          iconBg="bg-[#FFF1F2]"
          iconColor="text-[#9F1239]"
        />
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-8 bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-[#1E293B]">Recent Lab Invoices</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div role="tablist" className="inline-flex items-center p-1 rounded-lg bg-[#F1F5F9] gap-1">
                {(['All', 'Paid', 'Pending', 'Overdue'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={filter === tab}
                    onClick={() => setFilter(tab)}
                    className={`px-2.5 py-1 rounded-[6px] text-[12px] font-medium cursor-pointer whitespace-nowrap ${
                      filter === tab ? 'bg-white text-[#0C4A6E] shadow-sm font-semibold' : 'text-[#475569] hover:text-[#1E293B]'
                    }`}
                  >
                    {tab === 'All' ? `All (${bills.length})` : tab}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#627188] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search invoice / UHID..."
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px] w-48 focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Invoice ID</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Patient & UHID</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Ordered Panels</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">Amount</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredBills.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState
                        title="No lab invoices found"
                        description="Patient billing history is empty. Create a new bill to populate the shift ledger."
                        actionLabel="New Lab Bill"
                        onAction={() => navigate('new-bill')}
                      />
                    </td>
                  </tr>
                ) : (
                  filteredBills.map((bill) => (
                    <tr key={bill.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E] whitespace-nowrap">{bill.billNo}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-semibold text-[#1E293B]">{bill.patientName}</span>
                          <VisitBadge type={bill.visitType} />
                        </div>
                        <p className="font-mono text-[11px] text-[#627188]">{bill.uhid} · {bill.dateTime}</p>
                      </td>
                      <td className="py-3 px-4 text-[12px] text-[#475569]">
                        {bill.items.map((i) => i.code.replace('LAB-', '')).join(', ')}
                      </td>
                      <td className="py-3 px-4 text-[13px] font-semibold text-right tabular-nums whitespace-nowrap">
                        {formatINR(bill.netAmount)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusLabel status={bill.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => createReportFromBill(bill.id)}
                            className="p-1.5 rounded-lg text-[#0F766E] hover:bg-[#CCFBF1]/70 cursor-pointer"
                            title="Open / Generate Lab Report"
                            aria-label={`Open lab report for ${bill.billNo}`}
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditBill(bill.id)}
                            className="p-1.5 rounded-lg text-[#0C4A6E] hover:bg-[#E0F2FE] cursor-pointer"
                            title="Edit Bill"
                            aria-label={`Edit bill ${bill.billNo}`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openReceipt(bill.id)}
                            className="p-1.5 rounded-lg text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0C4A6E] cursor-pointer"
                            title="Print Receipt"
                            aria-label={`Print receipt ${bill.billNo}`}
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteBill(bill.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                            title="Delete Bill"
                            aria-label={`Delete bill ${bill.billNo}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="xl:col-span-4 bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0] flex items-center justify-between">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1E293B]">Reagent Watchlist</h2>
              <p className="text-[12px] text-[#627188]">Items below par or nearing expiry</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('inventory', 'Stock Summary')}
              className="text-[12px] font-semibold text-[#0C4A6E] hover:text-[#0F766E] cursor-pointer"
            >
              Manage →
            </button>
          </div>
          <div className="divide-y divide-[#E2E8F0]">
            {watchlist.map((item) => {
              const st = computeStockStatus(item);
              return (
                <div key={item.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#1E293B] truncate">{item.name}</p>
                    <p className="font-mono text-[11px] text-[#627188]">
                      {item.batchNo} · Qty: {item.current} {item.unit}
                    </p>
                  </div>
                  <StatusLabel status={st} />
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
};
