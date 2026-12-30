import React, { useEffect, useState } from 'react';
import { Calculator, Download, PackageCheck, Receipt, ShoppingCart, TrendingUp } from 'lucide-react';
import { useLabSuite } from '../context/LabSuiteContext';
import { hsnGstSummary, monthlyAnalyticsData } from '../data/seedData';
import { computeStockStatus, exportToCSV, formatINR } from '../utils/format';
import { KpiCard, PageTabs, StatusLabel } from '../components/ui/CommonUI';

const TABS = [
  'Monthwise Summary',
  'GST Reports',
  'Cost of Sales',
  'Purchase',
  'Sales',
  'Stock Reports',
];

export const InventoryAnalyticsPage: React.FC = () => {
  const { inventory, purchaseOrders, stockMovements, activeTabHint, showToast } = useLabSuite();
  const [activeTab, setActiveTab] = useState(activeTabHint && TABS.includes(activeTabHint) ? activeTabHint : 'Monthwise Summary');

  useEffect(() => {
    if (activeTabHint && TABS.includes(activeTabHint)) setActiveTab(activeTabHint);
  }, [activeTabHint]);

  const totalInputGst = hsnGstSummary.reduce((s, h) => s + h.totalTax, 0);
  const totalOutputGst = Math.round(totalInputGst * 0.28);

  const handleExport = () => {
    exportToCSV(
      'gmh-gstr1-hsn-summary.csv',
      ['HSN Code', 'Description', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total Tax', 'Invoices'],
      hsnGstSummary.map((h) => [h.hsnCode, h.description, h.taxableValue, h.cgst, h.sgst, h.igst, h.totalTax, h.invoiceCount])
    );
    showToast('GST & HSN summary exported to CSV.');
  };

  const maxChartVal = 950000;

  return (
    <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#1E293B] tracking-tight">
            {activeTab === 'Monthwise Summary' ? 'Monthwise Purchase & Sales' : activeTab}
          </h1>
          <p className="text-[14px] text-[#475569]">
            Inventory Analytics, GST & Cost Reports · HSN wise taxation & reagent margin analytics
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export HSN GST CSV</span>
        </button>
      </section>

      <PageTabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard title="Monthly Purchases (₹)" value="₹4,82,400" badgeText="Dec 2026" badgeVariant="primary" subtitle="Supplier GRNs & direct buys" icon={<ShoppingCart className="w-4 h-4" />} iconBg="bg-[#E0F2FE]" iconColor="text-[#0C4A6E]" />
        <KpiCard title="Monthly Sales / Issues (₹)" value="₹8,64,500" badgeText="+5.2%" badgeVariant="success" subtitle="Billed diagnostics & issues" icon={<TrendingUp className="w-4 h-4" />} iconBg="bg-[#CCFBF1]" iconColor="text-[#115E59]" />
        <KpiCard title="Total Input GST (GSTR-2)" value={formatINR(totalInputGst, 0)} badgeText="ITC Eligible" badgeVariant="secondary" subtitle="Claimed on reagent invoices" icon={<Receipt className="w-4 h-4" />} iconBg="bg-[#ECFDF5]" iconColor="text-[#065F46]" />
        <KpiCard title="Total Output GST (GSTR-1)" value={formatINR(totalOutputGst, 0)} badgeText="Taxable" badgeVariant="warning" subtitle="Non-exempt consumables" icon={<Calculator className="w-4 h-4" />} iconBg="bg-[#FFFBEB]" iconColor="text-[#92400E]" />
      </section>

      {(activeTab === 'Monthwise Summary' || activeTab === 'Cost of Sales') && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
          <article className="xl:col-span-8 bg-white border border-[#E2E8F0] rounded-[10px] p-6 clinical-shadow flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-[#1E293B]">Monthly Purchase vs. Sales vs. Cost of Sales</h2>
                <p className="text-[13px] text-[#627188]">H2 2026 financial trend (July – December)</p>
              </div>
              <div className="flex items-center gap-4 text-[12px] text-[#475569]">
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#0C4A6E]" />Purchases</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#0D9488]" />Sales</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#94A3B8]" />Cost of Sales</span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <svg viewBox="0 0 680 230" className="w-full min-w-[520px] h-56" role="img" aria-label="Monthly Purchase vs Sales vs Cost of Sales bar chart">
                <g stroke="#E2E8F0" strokeDasharray="3 3">
                  <line x1="56" y1="20" x2="660" y2="20" />
                  <line x1="56" y1="65" x2="660" y2="65" />
                  <line x1="56" y1="110" x2="660" y2="110" />
                  <line x1="56" y1="155" x2="660" y2="155" />
                </g>
                <line x1="56" y1="200" x2="660" y2="200" stroke="#CBD5E1" />
                <g fill="#627188" fontSize="11" textAnchor="end">
                  <text x="48" y="24">₹9.5L</text>
                  <text x="48" y="69">₹7.1L</text>
                  <text x="48" y="114">₹4.8L</text>
                  <text x="48" y="159">₹2.4L</text>
                  <text x="48" y="204">₹0</text>
                </g>
                {monthlyAnalyticsData.map((d, idx) => {
                  const gx = 92 + idx * 96;
                  const hP = (d.purchases / maxChartVal) * 180;
                  const hS = (d.sales / maxChartVal) * 180;
                  const hC = (d.costOfSales / maxChartVal) * 180;
                  return (
                    <g key={d.month}>
                      <rect x={gx - 24} y={200 - hP} width="14" height={hP} rx="2" fill="#0C4A6E" />
                      <rect x={gx - 7} y={200 - hS} width="14" height={hS} rx="2" fill="#0D9488" />
                      <rect x={gx + 10} y={200 - hC} width="14" height={hC} rx="2" fill="#94A3B8" />
                      <text x={gx} y="218" textAnchor="middle" fill="#475569" fontSize="12" fontWeight="500">{d.month}</text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </article>

          <article className="xl:col-span-4 bg-white border border-[#E2E8F0] rounded-[10px] p-6 clinical-shadow flex flex-col justify-between gap-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1E293B]">Cost & GST Summary</h2>
              <p className="text-[13px] text-[#627188]">Dec 2026 operating reagent margin</p>
            </div>
            <div className="space-y-3 text-[13px]">
              <div className="flex justify-between py-2 border-b border-[#E2E8F0]">
                <span className="text-[#475569]">Total Sales / Issues</span>
                <span className="font-mono font-semibold tabular-nums">₹8,64,500.00</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#E2E8F0]">
                <span className="text-[#475569]">Cost of Reagents Consumed</span>
                <span className="font-mono tabular-nums">₹4,31,200.00</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#E2E8F0]">
                <span className="text-[#475569]">Gross Diagnostic Margin</span>
                <span className="font-mono font-semibold text-[#047857] tabular-nums">₹4,33,300.00 (50.1%)</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[#475569]">Net ITC Carry-Forward</span>
                <span className="font-mono font-semibold text-[#0C4A6E] tabular-nums">{formatINR(totalInputGst - totalOutputGst)}</span>
              </div>
            </div>
          </article>
        </section>
      )}

      {/* GSTR-1 HSN Wise Tax Summary */}
      {(activeTab === 'Monthwise Summary' || activeTab === 'GST Reports') && (
        <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0]">
            <h2 className="text-[16px] font-semibold text-[#1E293B]">GSTR-1 HSN Wise Tax Summary</h2>
            <p className="text-[13px] text-[#627188]">Consolidated CGST, SGST, and IGST liability breakdown</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">HSN Code</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Description</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Taxable Value (₹)</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">CGST (₹)</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">SGST (₹)</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">IGST (₹)</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Total Tax (₹)</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Invoice Count</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {hsnGstSummary.map((row) => (
                  <tr key={row.hsnCode} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E] whitespace-nowrap">{row.hsnCode}</td>
                    <td className="py-3 px-4 text-[13px] font-medium text-[#1E293B]">{row.description}</td>
                    <td className="py-3 px-4 text-[13px] text-right tabular-nums">{row.taxableValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                    <td className="py-3 px-4 text-[13px] text-right tabular-nums">{row.cgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                    <td className="py-3 px-4 text-[13px] text-right tabular-nums">{row.sgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                    <td className="py-3 px-4 text-[13px] text-right tabular-nums">{row.igst.toFixed(2)}</td>
                    <td className="py-3 px-4 text-[13px] font-semibold text-right tabular-nums">{row.totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                    <td className="py-3 px-4 text-[13px] text-right tabular-nums">{row.invoiceCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'Purchase' && (
        <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0]"><h2 className="text-[16px] font-semibold text-[#1E293B]">Purchase Analytics Register</h2></div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">PO No</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Date</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Supplier</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Item</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Amount (₹)</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {purchaseOrders.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E]">{p.poNo}</td>
                    <td className="py-3 px-4 text-[13px]">{p.date}</td>
                    <td className="py-3 px-4 text-[13px] font-medium">{p.supplier}</td>
                    <td className="py-3 px-4 text-[13px]">{p.itemName}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold">{formatINR(p.totalAmount)}</td>
                    <td className="py-3 px-4"><StatusLabel status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'Sales' && (
        <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0]"><h2 className="text-[16px] font-semibold text-[#1E293B]">Reagent Issue / Consumption Ledger</h2></div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Ref No</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Date</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Item</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Section</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Qty</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Value (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {stockMovements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E]">{m.refNo}</td>
                    <td className="py-3 px-4 text-[13px]">{m.date}</td>
                    <td className="py-3 px-4 text-[13px] font-medium">{m.itemName}</td>
                    <td className="py-3 px-4 text-[13px]">{m.partyOrSection}</td>
                    <td className="py-3 px-4 text-right tabular-nums">{m.qty}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold">{formatINR(m.totalValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'Stock Reports' && (
        <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0] flex items-center gap-2">
            <PackageCheck className="w-4 h-4 text-[#0C4A6E]" />
            <h2 className="text-[16px] font-semibold text-[#1E293B]">Stock Valuation Report</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Item Code</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Item Name</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">HSN</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Current Qty</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Unit Value (₹)</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Valuation (₹)</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {inventory.map((i) => (
                  <tr key={i.id}>
                    <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E]">{i.code}</td>
                    <td className="py-3 px-4 text-[13px] font-medium">{i.name}</td>
                    <td className="py-3 px-4 font-mono text-[12px]">{i.hsnCode}</td>
                    <td className="py-3 px-4 text-right tabular-nums">{i.current}</td>
                    <td className="py-3 px-4 text-right tabular-nums">{formatINR(i.unitValue)}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold">{formatINR(i.current * i.unitValue)}</td>
                    <td className="py-3 px-4"><StatusLabel status={computeStockStatus(i)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
};
