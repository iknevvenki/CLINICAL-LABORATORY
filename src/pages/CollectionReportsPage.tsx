import React, { useMemo, useState } from 'react';
import {
  BadgeIndianRupee,
  CreditCard,
  Download,
  FileSpreadsheet,
  Receipt,
  Share2,
  Stethoscope,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useLabSuite } from '../context/LabSuiteContext';
import { exportToCSV, formatINR } from '../utils/format';
import { KpiCard, VisitBadge } from '../components/ui/CommonUI';

const MODES = [
  { id: 'bill', label: 'Bill Wise Summary', icon: Receipt },
  { id: 'credit', label: 'Credit Collection Report', icon: CreditCard },
  { id: 'mode', label: 'Payment Mode Wise Collection', icon: Wallet },
  { id: 'user', label: 'User Wise Collection Summary', icon: UserCheck },
  { id: 'doctor', label: 'Doctor Wise Summary', icon: Stethoscope },
  { id: 'referred', label: 'Referred Wise Summary', icon: Share2 },
];

export const CollectionReportsPage: React.FC = () => {
  const { bills, showToast } = useLabSuite();
  const [reportMode, setReportMode] = useState('bill');

  const grossTotal = bills.reduce((s, b) => s + b.grossAmount, 0);
  const discTotal = bills.reduce((s, b) => s + b.totalDiscount, 0);
  const netTotal = bills.reduce((s, b) => s + b.netAmount, 0);

  const byMode = useMemo(() => {
    const map: Record<string, { count: number; amount: number }> = {};
    bills.forEach((b) => {
      if (!map[b.paymentMode]) map[b.paymentMode] = { count: 0, amount: 0 };
      map[b.paymentMode].count += 1;
      map[b.paymentMode].amount += b.netAmount;
    });
    return Object.entries(map).map(([mode, stats]) => ({
      mode,
      ...stats,
      pct: netTotal > 0 ? Math.round((stats.amount / netTotal) * 100) : 0,
    }));
  }, [bills, netTotal]);

  const byDoctor = useMemo(() => {
    const map: Record<string, { dept: string; count: number; amount: number }> = {};
    bills.forEach((b) => {
      if (!map[b.referredDoctor]) map[b.referredDoctor] = { dept: b.referredDept, count: 0, amount: 0 };
      map[b.referredDoctor].count += 1;
      map[b.referredDoctor].amount += b.netAmount;
    });
    return Object.entries(map).map(([doctor, stats]) => ({ doctor, ...stats }));
  }, [bills]);

  const byUser = useMemo(() => {
    const map: Record<string, { count: number; amount: number }> = {};
    bills.forEach((b) => {
      if (!map[b.billedBy]) map[b.billedBy] = { count: 0, amount: 0 };
      map[b.billedBy].count += 1;
      map[b.billedBy].amount += b.paidAmount;
    });
    return Object.entries(map).map(([user, stats]) => ({ user, ...stats }));
  }, [bills]);

  const currentModeObj = MODES.find((m) => m.id === reportMode) ?? MODES[0];

  const handleExport = () => {
    exportToCSV(
      `gmh-collection-${reportMode}.csv`,
      ['Bill No', 'Date', 'Patient Name', 'Type', 'Doctor', 'Mode', 'Gross', 'Discount', 'Net', 'User'],
      bills.map((b) => [b.billNo, b.dateTime, b.patientName, b.visitType, b.referredDoctor, b.paymentMode, b.grossAmount, b.totalDiscount, b.netAmount, b.billedBy])
    );
    showToast('Collection report exported to CSV.');
  };

  return (
    <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#1E293B] tracking-tight">{currentModeObj.label}</h1>
          <p className="text-[14px] text-[#475569]">Collection Reports · Revenue breakdown by bill, payment mode, user & doctor</p>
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

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Navigation Panel */}
        <aside className="xl:col-span-3 bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow p-3 flex flex-col gap-1">
          <h2 className="text-[12px] font-semibold text-[#627188] px-3 py-2">Collection Reports</h2>
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = reportMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setReportMode(m.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-[13px] font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                  active ? 'bg-[#0C4A6E] text-white' : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#1E293B]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Right Report Area */}
        <div className="xl:col-span-9 flex flex-col gap-6">
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard title="Total Bills" value={`${bills.length}`} badgeText="Active" badgeVariant="primary" subtitle="In current register" icon={<FileSpreadsheet className="w-4 h-4" />} iconBg="bg-[#E0F2FE]" iconColor="text-[#0C4A6E]" />
            <KpiCard title="Gross Amount (₹)" value={formatINR(grossTotal, 0)} subtitle="Before discounts" icon={<Receipt className="w-4 h-4" />} iconBg="bg-[#F1F5F9]" iconColor="text-[#475569]" />
            <KpiCard title="Discount (₹)" value={formatINR(discTotal, 0)} subtitle="Concessions given" icon={<BadgeIndianRupee className="w-4 h-4" />} iconBg="bg-[#FFFBEB]" iconColor="text-[#92400E]" />
            <KpiCard title="Net Collection (₹)" value={formatINR(netTotal, 0)} badgeText="Net" badgeVariant="success" subtitle="Billable total" icon={<Wallet className="w-4 h-4" />} iconBg="bg-[#CCFBF1]" iconColor="text-[#115E59]" />
          </section>

          {/* Collection by Payment Mode bar visual */}
          <section className="bg-white border border-[#E2E8F0] rounded-[10px] p-5 clinical-shadow">
            <h2 className="text-[15px] font-semibold text-[#1E293B] mb-4">Collection by Payment Mode</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {byMode.map((row) => (
                <div key={row.mode} className="space-y-1.5">
                  <div className="flex justify-between text-[12px]">
                    <span className="font-medium text-[#1E293B]">{row.mode}</span>
                    <span className="font-mono text-[#627188] tabular-nums">{row.pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
                    <div className="h-full bg-[#0D9488] rounded-full" style={{ width: `${row.pct}%` }} />
                  </div>
                  <p className="text-[12px] font-mono tabular-nums text-[#0C4A6E]">{formatINR(row.amount, 0)} ({row.count})</p>
                </div>
              ))}
            </div>
          </section>

          {/* Summary Table */}
          <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0]">
              <h2 className="text-[16px] font-semibold text-[#1E293B]">{currentModeObj.label} Register</h2>
            </div>
            <div className="overflow-x-auto">
              {reportMode === 'mode' ? (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Payment Mode</th>
                      <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Bills</th>
                      <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Share (%)</th>
                      <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {byMode.map((r) => (
                      <tr key={r.mode} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-4 text-[13px] font-semibold text-[#1E293B]">{r.mode}</td>
                        <td className="py-3 px-4 text-[13px] text-right tabular-nums">{r.count}</td>
                        <td className="py-3 px-4 text-[13px] text-right tabular-nums">{r.pct}%</td>
                        <td className="py-3 px-4 text-[13px] font-semibold text-right tabular-nums">{formatINR(r.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : reportMode === 'user' ? (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Username</th>
                      <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Bills Handled</th>
                      <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Cash/UPI Collected (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {byUser.map((u) => (
                      <tr key={u.user} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-4 font-mono text-[13px] text-[#0C4A6E]">{u.user}</td>
                        <td className="py-3 px-4 text-[13px] text-right tabular-nums">{u.count}</td>
                        <td className="py-3 px-4 text-[13px] font-semibold text-right tabular-nums">{formatINR(u.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : reportMode === 'doctor' || reportMode === 'referred' ? (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Referred Doctor</th>
                      <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Department</th>
                      <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Patients Referred</th>
                      <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Total Business (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {byDoctor.map((d) => (
                      <tr key={d.doctor} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-4 text-[13px] font-semibold text-[#1E293B]">{d.doctor}</td>
                        <td className="py-3 px-4 text-[13px] text-[#475569]">{d.dept}</td>
                        <td className="py-3 px-4 text-[13px] text-right tabular-nums">{d.count}</td>
                        <td className="py-3 px-4 text-[13px] font-semibold text-right tabular-nums">{formatINR(d.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Bill No</th>
                      <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Date & Time</th>
                      <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Patient Name</th>
                      <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Type</th>
                      <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Referred Doctor</th>
                      <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Mode</th>
                      <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right whitespace-nowrap">Gross (₹)</th>
                      <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right whitespace-nowrap">Discount (₹)</th>
                      <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right whitespace-nowrap">Net (₹)</th>
                      <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">User</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {(reportMode === 'credit' ? bills.filter((b) => b.balanceDue > 0 || b.paymentMode.includes('Credit')) : bills).map((b) => (
                      <tr key={b.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-3 font-mono text-[12px] text-[#0C4A6E] whitespace-nowrap">{b.billNo}</td>
                        <td className="py-3 px-3 text-[12px] text-[#475569] whitespace-nowrap">{b.dateTime}</td>
                        <td className="py-3 px-3 text-[13px] font-semibold text-[#1E293B] whitespace-nowrap">{b.patientName}</td>
                        <td className="py-3 px-3 whitespace-nowrap"><VisitBadge type={b.visitType} /></td>
                        <td className="py-3 px-3 text-[12px] text-[#475569] whitespace-nowrap">{b.referredDoctor}</td>
                        <td className="py-3 px-3 text-[12px] text-[#475569] whitespace-nowrap">{b.paymentMode}</td>
                        <td className="py-3 px-3 text-[12px] text-right tabular-nums">{b.grossAmount.toFixed(2)}</td>
                        <td className="py-3 px-3 text-[12px] text-right tabular-nums text-[#B45309]">{b.totalDiscount.toFixed(2)}</td>
                        <td className="py-3 px-3 text-[13px] font-semibold text-right tabular-nums">{b.netAmount.toFixed(2)}</td>
                        <td className="py-3 px-3 font-mono text-[12px] text-[#627188] whitespace-nowrap">{b.billedBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
};
