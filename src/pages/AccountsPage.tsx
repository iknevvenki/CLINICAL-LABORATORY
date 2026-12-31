import React, { useEffect, useState } from 'react';
import { CreditCard, IndianRupee, Plus, Receipt, Trash2, Wallet } from 'lucide-react';
import { useLabSuite } from '../context/LabSuiteContext';
import type { AccountEntry, VoucherEntry } from '../types/lab';
import { formatINR } from '../utils/format';
import { KpiCard, Modal, PageTabs, StatusLabel } from '../components/ui/CommonUI';

const TABS = [
  'Voucher Entry',
  'Sales Bill - Receivable',
  'Purchase Bill - Payable',
  'Statement of Account',
  'IP Credit Report',
];

export const AccountsPage: React.FC = () => {
  const { accounts, vouchers, activeTabHint, recordAccountPayment, deleteAccount, addVoucher, deleteVoucher, showToast } = useLabSuite();
  const [activeTab, setActiveTab] = useState<string>(
    activeTabHint && TABS.includes(activeTabHint) ? activeTabHint : 'Sales Bill - Receivable'
  );

  // Collect modal
  const [collectTarget, setCollectTarget] = useState<AccountEntry | null>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMode, setCollectMode] = useState('NEFT');
  const [collectRef, setCollectRef] = useState('');

  // Quick voucher state
  const [vType, setVType] = useState<VoucherEntry['voucherType']>('Receipt');
  const [vParty, setVParty] = useState('');
  const [vMode, setVMode] = useState('UPI');
  const [vAmount, setVAmount] = useState('');
  const [vRef, setVRef] = useState('');
  const [vNarration, setVNarration] = useState('');

  // Statement party selector
  const [selectedParty, setSelectedParty] = useState(accounts[0]?.partyName ?? '');

  useEffect(() => {
    if (activeTabHint && TABS.includes(activeTabHint)) {
      setActiveTab(activeTabHint);
    }
  }, [activeTabHint]);

  const totalReceivables = accounts.filter((a) => a.accountType !== 'Payable').reduce((s, a) => s + a.balanceDue, 0);
  const totalPayables = accounts.filter((a) => a.accountType === 'Payable').reduce((s, a) => s + a.balanceDue, 0);
  const ipOutstanding = accounts.filter((a) => a.accountType === 'IP Credit').reduce((s, a) => s + a.balanceDue, 0);
  const collectedToday = vouchers.filter((v) => v.voucherType === 'Receipt').reduce((s, v) => s + v.amount, 0);

  const visibleAccounts =
    activeTab === 'Purchase Bill - Payable'
      ? accounts.filter((a) => a.accountType === 'Payable')
      : activeTab === 'IP Credit Report'
        ? accounts.filter((a) => a.accountType === 'IP Credit')
        : accounts;

  const handleCollectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;
    const amt = Number(collectAmount);
    if (!amt || amt <= 0) {
      showToast('Enter a valid settlement amount.', 'error');
      return;
    }
    recordAccountPayment(collectTarget.id, amt, collectMode, collectRef);
    setCollectTarget(null);
    setCollectRef('');
  };

  const handleVoucherSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(vAmount);
    if (!vParty.trim() || !amt || amt <= 0) {
      showToast('Enter party name and valid amount.', 'error');
      return;
    }
    addVoucher({
      voucherType: vType,
      partyName: vParty.trim(),
      paymentMode: vMode,
      amount: amt,
      reference: vRef.trim() || `REF-${Math.floor(100000 + Math.random() * 899999)}`,
      narration: vNarration.trim() || `${vType} posted via Accounts`,
    });
    setVParty('');
    setVAmount('');
    setVRef('');
    setVNarration('');
  };

  const nowMs = Date.now();
  const bucketTotals = [0, 0, 0, 0];
  accounts.forEach((a) => {
    if (a.balanceDue <= 0) return;
    const dMs = Date.parse(a.date);
    const days = Number.isNaN(dMs) ? 0 : Math.max(0, Math.floor((nowMs - dMs) / 86400000));
    if (days <= 15) bucketTotals[0] += a.balanceDue;
    else if (days <= 30) bucketTotals[1] += a.balanceDue;
    else if (days <= 60) bucketTotals[2] += a.balanceDue;
    else bucketTotals[3] += a.balanceDue;
  });
  const totalOpenDue = bucketTotals.reduce((s, n) => s + n, 0);
  const aging = [
    { label: '0–15 Days', amount: bucketTotals[0], color: 'bg-[#0D9488]', pct: totalOpenDue > 0 ? Math.round((bucketTotals[0] / totalOpenDue) * 100) : 0 },
    { label: '16–30 Days', amount: bucketTotals[1], color: 'bg-[#0C4A6E]', pct: totalOpenDue > 0 ? Math.round((bucketTotals[1] / totalOpenDue) * 100) : 0 },
    { label: '31–60 Days', amount: bucketTotals[2], color: 'bg-[#B45309]', pct: totalOpenDue > 0 ? Math.round((bucketTotals[2] / totalOpenDue) * 100) : 0 },
    { label: '60+ Days', amount: bucketTotals[3], color: 'bg-[#BE123C]', pct: totalOpenDue > 0 ? Math.round((bucketTotals[3] / totalOpenDue) * 100) : 0 },
  ];

  const uniqueParties = Array.from(new Set(accounts.map((a) => a.partyName)));

  return (
    <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#1E293B] tracking-tight">{activeTab}</h1>
          <p className="text-[14px] text-[#475569]">Accounts & Finance Management · Receivables, payables & vouchers</p>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('Voucher Entry')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] clinical-shadow cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>New Voucher Entry</span>
        </button>
      </section>

      <PageTabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <KpiCard
          title="Total Receivables"
          value={formatINR(totalReceivables, 0)}
          badgeText="Open"
          badgeVariant="primary"
          subtitle="OP, corporate & TPA claims"
          icon={<IndianRupee className="w-4 h-4" />}
          iconBg="bg-[#E0F2FE]"
          iconColor="text-[#0C4A6E]"
        />
        <KpiCard
          title="Total Payables"
          value={formatINR(totalPayables, 0)}
          badgeText="Vendors"
          badgeVariant="warning"
          subtitle="Reagent supplier invoices"
          icon={<Receipt className="w-4 h-4" />}
          iconBg="bg-[#FFFBEB]"
          iconColor="text-[#92400E]"
        />
        <KpiCard
          title="IP Credit Outstanding"
          value={formatINR(ipOutstanding, 0)}
          badgeText="Ward / ICU"
          badgeVariant="error"
          subtitle="Awaiting discharge clearance"
          icon={<CreditCard className="w-4 h-4" />}
          iconBg="bg-[#FFF1F2]"
          iconColor="text-[#9F1239]"
        />
        <KpiCard
          title="Collected Today"
          value={formatINR(collectedToday, 0)}
          badgeText="Receipts"
          badgeVariant="success"
          subtitle={`${vouchers.filter((v) => v.voucherType === 'Receipt').length} receipt vouchers`}
          icon={<Wallet className="w-4 h-4" />}
          iconBg="bg-[#CCFBF1]"
          iconColor="text-[#115E59]"
        />
      </section>

      {activeTab === 'Voucher Entry' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleVoucherSubmit} className="xl:col-span-4 bg-white border border-[#E2E8F0] rounded-[10px] p-6 clinical-shadow space-y-4">
            <h2 className="text-[16px] font-semibold text-[#1E293B]">New Voucher Entry</h2>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Voucher Type</label>
              <select value={vType} onChange={(e) => setVType(e.target.value as VoucherEntry['voucherType'])} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white">
                <option value="Receipt">Receipt</option>
                <option value="Payment">Payment</option>
                <option value="Journal">Journal</option>
                <option value="Contra">Contra</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Party / Account Name</label>
              <input value={vParty} onChange={(e) => setVParty(e.target.value)} placeholder="e.g., Star Health TPA" className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Mode</label>
                <select value={vMode} onChange={(e) => setVMode(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white">
                  <option>UPI</option>
                  <option>Cash</option>
                  <option>NEFT</option>
                  <option>RTGS</option>
                  <option>Cheque</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Amount (₹)</label>
                <input type="number" min={1} value={vAmount} onChange={(e) => setVAmount(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums" />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Reference / UTR</label>
              <input value={vRef} onChange={(e) => setVRef(e.target.value)} placeholder="Optional bank ref" className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Narration</label>
              <textarea rows={2} value={vNarration} onChange={(e) => setVNarration(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer">
              Post Voucher
            </button>
          </form>

          <section className="xl:col-span-8 bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0]">
              <h2 className="text-[16px] font-semibold text-[#1E293B]">Posted Vouchers</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Voucher No</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Date</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Type</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Party</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Mode</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Amount (₹)</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {vouchers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 px-4 text-center text-[13px] text-[#627188]">
                        No vouchers posted yet. Create a receipt, payment, journal, or contra entry on the left.
                      </td>
                    </tr>
                  ) : (
                    vouchers.map((v) => (
                      <tr key={v.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E] whitespace-nowrap">{v.voucherNo}</td>
                        <td className="py-3 px-4 text-[13px] text-[#475569] whitespace-nowrap">{v.date}</td>
                        <td className="py-3 px-4 whitespace-nowrap"><StatusLabel status={v.voucherType} variant={v.voucherType === 'Receipt' ? 'success' : 'primary'} /></td>
                        <td className="py-3 px-4 text-[13px] font-medium text-[#1E293B]">{v.partyName}</td>
                        <td className="py-3 px-4 text-[13px] text-[#475569]">{v.paymentMode}</td>
                        <td className="py-3 px-4 text-[13px] font-semibold text-right tabular-nums">{formatINR(v.amount)}</td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => deleteVoucher(v.id)}
                            title={`Delete ${v.voucherNo}`}
                            aria-label={`Delete voucher ${v.voucherNo}`}
                            className="p-1.5 rounded-lg text-[#9F1239] hover:bg-[#FFF1F2] cursor-pointer"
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
      ) : activeTab === 'Statement of Account' ? (
        <section className="bg-white border border-[#E2E8F0] rounded-[10px] p-6 clinical-shadow space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1E293B]">Party Statement of Account</h2>
              <p className="text-[13px] text-[#627188]">Consolidated ledger balance per patient, TPA, or supplier</p>
            </div>
            <select
              value={selectedParty}
              onChange={(e) => setSelectedParty(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white"
            >
              {uniqueParties.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Doc No</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Date</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Type</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Total (₹)</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Settled (₹)</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Closing Due (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {uniqueParties.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 px-4 text-center text-[13px] text-[#627188]">
                      No party ledger entries yet. Generate a lab bill or receive a PO to populate statements.
                    </td>
                  </tr>
                ) : (
                  accounts
                    .filter((a) => a.partyName === selectedParty)
                    .map((a) => (
                      <tr key={a.id}>
                        <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E]">{a.docNo}</td>
                        <td className="py-3 px-4 text-[13px] text-[#475569]">{a.date}</td>
                        <td className="py-3 px-4"><StatusLabel status={a.accountType} /></td>
                        <td className="py-3 px-4 text-right tabular-nums">{formatINR(a.total)}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-[#047857]">{formatINR(a.paid)}</td>
                        <td className="py-3 px-4 text-right tabular-nums font-semibold">{formatINR(a.balanceDue)}</td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <section className="xl:col-span-9 bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Bill / Voucher No</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Date</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Party / Patient Name</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Account Type</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">Total (₹)</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">Paid (₹)</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">Balance Due (₹)</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Due Date</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Status</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {visibleAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-10 px-4 text-center">
                        <p className="text-[14px] font-semibold text-[#1E293B]">No account entries yet</p>
                        <p className="text-[12px] text-[#627188] mt-1">
                          Receivables and payables appear automatically when lab bills or supplier GRNs are posted.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    visibleAccounts.map((acc) => (
                      <tr key={acc.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E] whitespace-nowrap">{acc.docNo}</td>
                        <td className="py-3 px-4 text-[12px] text-[#475569] whitespace-nowrap">{acc.date}</td>
                        <td className="py-3 px-4 text-[13px] font-semibold text-[#1E293B] whitespace-nowrap">{acc.partyName}</td>
                        <td className="py-3 px-4 whitespace-nowrap"><StatusLabel status={acc.accountType} /></td>
                        <td className="py-3 px-4 text-[13px] text-right tabular-nums whitespace-nowrap">{formatINR(acc.total)}</td>
                        <td className="py-3 px-4 text-[13px] text-right tabular-nums text-[#047857] whitespace-nowrap">{formatINR(acc.paid)}</td>
                        <td className="py-3 px-4 text-[13px] font-semibold text-right tabular-nums whitespace-nowrap">{formatINR(acc.balanceDue)}</td>
                        <td className="py-3 px-4 text-[12px] text-[#475569] whitespace-nowrap">{acc.dueDate}</td>
                        <td className="py-3 px-4 whitespace-nowrap"><StatusLabel status={acc.status} /></td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {acc.balanceDue > 0 ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setCollectTarget(acc);
                                  setCollectAmount(String(acc.balanceDue));
                                }}
                                className="px-3 py-1 rounded-lg bg-[#0F766E] text-white text-[12px] font-medium hover:bg-[#0C4A6E] cursor-pointer"
                              >
                                {acc.accountType === 'Payable' ? 'Pay' : 'Collect'}
                              </button>
                            ) : (
                              <span className="text-[12px] text-[#627188]">Settled</span>
                            )}
                            <button
                              type="button"
                              onClick={() => deleteAccount(acc.id)}
                              title={`Delete ${acc.docNo}`}
                              aria-label={`Delete account entry ${acc.docNo}`}
                              className="p-1.5 rounded-lg text-[#9F1239] hover:bg-[#FFF1F2] cursor-pointer"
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

          <aside className="xl:col-span-3 flex flex-col gap-4">
            <div className="bg-white border border-[#E2E8F0] rounded-[10px] p-5 clinical-shadow space-y-3">
              <h2 className="text-[15px] font-semibold text-[#1E293B]">Aging Breakdown</h2>
              {aging.map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between text-[12px]">
                    <span className="text-[#475569]">{row.label}</span>
                    <span className="font-mono tabular-nums text-[#1E293B]">{formatINR(row.amount, 0)}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                    <div className={`h-full rounded-full ${row.color}`} style={{ width: `${row.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-[10px] p-5 clinical-shadow space-y-2">
              <h2 className="text-[15px] font-semibold text-[#1E293B]">Quick Voucher Entry</h2>
              <p className="text-[12px] text-[#627188]">Post cash, UPI, or NEFT settlements directly to party ledgers.</p>
              <button
                type="button"
                onClick={() => setActiveTab('Voucher Entry')}
                className="w-full py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] cursor-pointer"
              >
                Open Voucher Form
              </button>
            </div>
          </aside>
        </div>
      )}

      <Modal
        open={Boolean(collectTarget)}
        onClose={() => setCollectTarget(null)}
        title={collectTarget?.accountType === 'Payable' ? 'Record Supplier Payment' : 'Collect Pending Balance'}
        subtitle={collectTarget ? `${collectTarget.docNo} · ${collectTarget.partyName}` : ''}
      >
        <form onSubmit={handleCollectSubmit} className="space-y-4">
          <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex justify-between text-[13px]">
            <span className="text-[#475569]">Outstanding Balance</span>
            <span className="font-mono font-semibold tabular-nums text-[#1E293B]">
              {formatINR(collectTarget?.balanceDue ?? 0)}
            </span>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Amount (₹)</label>
            <input
              type="number"
              min={1}
              max={collectTarget?.balanceDue ?? 999999}
              value={collectAmount}
              onChange={(e) => setCollectAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums font-mono"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Payment Mode</label>
            <select value={collectMode} onChange={(e) => setCollectMode(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white">
              <option>NEFT</option>
              <option>UPI</option>
              <option>Cash</option>
              <option>Card</option>
              <option>RTGS</option>
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Reference / UTR</label>
            <input value={collectRef} onChange={(e) => setCollectRef(e.target.value)} placeholder="Bank reference ID" className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCollectTarget(null)} className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer">
              Post Settlement
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
};
