import React from 'react';
import { ArrowLeft, Building2, FileDown, Printer } from 'lucide-react';
import { useLabSuite } from '../context/LabSuiteContext';
import { formatINR, numberToIndianWords } from '../utils/format';
import { StatusLabel } from '../components/ui/CommonUI';

export const PrintReceiptPage: React.FC = () => {
  const { bills, selectedBillId, hospitalProfile, navigate, openReceipt, showToast } = useLabSuite();
  const bill = bills.find((b) => b.id === selectedBillId) ?? bills[0];

  if (!bill) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-4">
      {/* Contextual Print Toolbar */}
      <section className="no-print max-w-[840px] w-full mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-[#1E293B] hover:bg-[#F8FAFC] text-[12px] font-medium cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Billing</span>
          </button>
          <select
            aria-label="Select Lab Bill"
            value={bill.id}
            onChange={(e) => openReceipt(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-[12px] font-mono text-[#0C4A6E]"
          >
            {bills.map((b) => (
              <option key={b.id} value={b.id}>
                {b.billNo} — {b.patientName}
              </option>
            ))}
          </select>
          <StatusLabel
            status={bill.status === 'Paid' ? `Settled · ${bill.paymentMode}` : `${bill.status} · ${bill.paymentMode}`}
            variant={bill.status === 'Paid' ? 'success' : 'warning'}
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              showToast('Use your browser Print dialog and choose "Save as PDF".', 'info');
              window.print();
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#1E293B] hover:bg-[#F8FAFC] text-[12px] font-semibold cursor-pointer whitespace-nowrap"
          >
            <FileDown className="w-4 h-4 text-[#BE123C]" />
            <span>Download PDF</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] clinical-shadow cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Print Receipt</span>
          </button>
        </div>
      </section>

      {/* Centered Print-Ready Clinical Invoice Sheet */}
      <article
        aria-label="Lab Bill Receipt Preview"
        className="print-sheet max-w-[840px] w-full mx-auto bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden flex flex-col"
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-[#0C4A6E] to-[#0D9488]" />

        {/* Letterhead */}
        <div className="p-6 border-b border-[#E2E8F0] flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-lg bg-[#E0F2FE] text-[#0C4A6E] flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div className="flex flex-col gap-0.5">
              <h1 className="text-[16px] font-bold text-[#0C4A6E] tracking-tight">{hospitalProfile.name}</h1>
              <p className="text-[13px] text-[#475569]">
                {hospitalProfile.tagline} · {hospitalProfile.accreditation}
              </p>
              <p className="font-mono text-[11px] text-[#627188] tabular-nums">
                {hospitalProfile.address} · GSTIN: {hospitalProfile.gstin}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-1 sm:text-right">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#E0F2FE] text-[#0C4A6E] text-[11px] font-semibold tracking-wider">
              LAB BILL CUM RECEIPT
            </span>
            <p className="font-mono text-[12px] font-semibold text-[#1E293B] tabular-nums">
              Bill No: {bill.billNo}
            </p>
            <p className="text-[13px] text-[#475569] tabular-nums">{bill.dateTime}</p>
          </div>
        </div>

        {/* Patient & Visit Metadata */}
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold text-[#627188] tracking-wider">PATIENT DETAILS</span>
            <span className="text-[14px] font-semibold text-[#1E293B]">{bill.patientName}</span>
            <span className="font-mono text-[12px] text-[#475569] tabular-nums">
              {bill.uhid} · {bill.age} Y / {bill.sex}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold text-[#627188] tracking-wider">VISIT & REFERRAL</span>
            <span className="text-[13px] font-medium text-[#1E293B]">
              {bill.referredDoctor} ({bill.referredDept})
            </span>
            <span className="text-[13px] text-[#475569]">
              Visit Type: {bill.visitType} · Priority: {bill.priority}
              {bill.wardBed ? ` · ${bill.wardBed}` : ''}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 sm:items-end sm:text-right">
            <span className="text-[11px] font-semibold text-[#627188] tracking-wider">SAMPLE & BILLING</span>
            <span className="font-mono text-[12px] text-[#0C4A6E] tabular-nums">Sample ID: {bill.sampleId}</span>
            <span className="text-[13px] text-[#475569]">Billed By: {bill.billedBy}</span>
          </div>
        </div>

        {/* Itemized Investigations */}
        <div className="px-6 py-4 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#CBD5E1]">
                <th className="py-2.5 text-[11px] font-semibold text-[#475569] tracking-wider">SL.</th>
                <th className="py-2.5 text-[11px] font-semibold text-[#475569] tracking-wider">CODE</th>
                <th className="py-2.5 text-[11px] font-semibold text-[#475569] tracking-wider">INVESTIGATION NAME</th>
                <th className="py-2.5 text-[11px] font-semibold text-[#475569] tracking-wider">SECTION</th>
                <th className="py-2.5 text-[11px] font-semibold text-[#475569] tracking-wider text-right">RATE (₹)</th>
                <th className="py-2.5 text-[11px] font-semibold text-[#475569] tracking-wider text-right">DISC (₹)</th>
                <th className="py-2.5 text-[11px] font-semibold text-[#475569] tracking-wider text-right">NET (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {bill.items.map((item, idx) => (
                <tr key={item.testId}>
                  <td className="py-2.5 font-mono text-[12px] text-[#627188] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </td>
                  <td className="py-2.5 font-mono text-[12px] text-[#0C4A6E]">{item.code}</td>
                  <td className="py-2.5 text-[13px] font-medium text-[#1E293B]">{item.name}</td>
                  <td className="py-2.5 text-[13px] text-[#475569]">{item.section}</td>
                  <td className="py-2.5 text-[13px] text-right tabular-nums">{item.rate.toFixed(2)}</td>
                  <td className="py-2.5 text-[13px] text-right tabular-nums text-[#B45309]">{item.discount.toFixed(2)}</td>
                  <td className="py-2.5 text-[13px] font-semibold text-right tabular-nums text-[#1E293B]">
                    {item.net.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Settlement Totals */}
        <div className="px-6 py-4 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1 max-w-md">
            <span className="text-[11px] font-semibold text-[#627188] tracking-wider">AMOUNT IN WORDS</span>
            <p className="text-[13px] font-medium text-[#1E293B]">{numberToIndianWords(bill.netAmount)}</p>
            <p className="text-[13px] text-[#475569]">
              Payment Mode: {bill.paymentMode}
              {bill.paymentRef ? ` (Ref: ${bill.paymentRef})` : ''} · Balance Due:{' '}
              <span className="font-mono tabular-nums">{formatINR(bill.balanceDue)}</span>
            </p>
          </div>

          <div className="w-full sm:w-64 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-[#475569]">Gross Amount</span>
              <span className="font-mono tabular-nums text-[#1E293B]">{formatINR(bill.grossAmount)}</span>
            </div>
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-[#475569]">Total Discount</span>
              <span className="font-mono tabular-nums text-[#B45309]">− {formatINR(bill.totalDiscount)}</span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[#CBD5E1]">
              <span className="text-[15px] font-semibold text-[#1E293B]">
                {bill.balanceDue === 0 ? 'Net Paid' : 'Total Net'}
              </span>
              <span className="text-[20px] font-bold text-[#0F766E] tabular-nums">{formatINR(bill.netAmount)}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-[12px] text-[#475569]">
              Reports will be ready within {hospitalProfile.reportReadyHours} hrs at Lab Counter 2 or via Patient Portal.
            </span>
            <span className="font-mono text-[11px] text-[#627188]">
              Thank you for choosing {hospitalProfile.name}.
            </span>
          </div>
          <div className="text-right">
            <p className="text-[13px] font-semibold text-[#1E293B]">Authorized Signatory</p>
            <p className="font-mono text-[11px] text-[#627188]">{bill.billedBy} · Desk 01</p>
          </div>
        </div>
      </article>
    </main>
  );
};
