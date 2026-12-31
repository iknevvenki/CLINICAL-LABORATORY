import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Download,
  Edit3,
  IndianRupee,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useLabSuite } from '../context/LabSuiteContext';
import type { InventoryItem, PurchaseOrder, StockMovement } from '../types/lab';
import { computeStockStatus, daysUntilExpiry, exportToCSV, formatINR } from '../utils/format';
import { KpiCard, Modal, PageTabs, StatusLabel } from '../components/ui/CommonUI';
import { OfflineAutocorrectButton, VoiceAssistantButton } from '../components/ui/VoiceAssistantButton';

const TABS = [
  'Purchase Order',
  'Purchase Entry',
  'Issue / Sales',
  'Purchase Return',
  'Issue / Sales Return',
  'Opening Stock',
  'Stock Adjustment',
  'Stock Summary',
];

export const InventoryPage: React.FC = () => {
  const {
    inventory,
    purchaseOrders,
    stockMovements,
    suppliers,
    departments,
    activeTabHint,
    adjustStock,
    addPurchaseOrder,
    updatePurchaseOrder,
    receivePurchaseOrder,
    deletePurchaseOrder,
    addStockMovement,
    updateStockMovement,
    deleteStockMovement,
    showToast,
  } = useLabSuite();

  const [activeTab, setActiveTab] = useState<string>(activeTabHint && TABS.includes(activeTabHint) ? activeTabHint : 'Stock Summary');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Adjust modal
  const [adjustItem, setAdjustItem] = useState<InventoryItem | null>(null);
  const [adjustDelta, setAdjustDelta] = useState('-1');
  const [adjustRemarks, setAdjustRemarks] = useState('');

  // PO modal (create & edit)
  const [poOpen, setPoOpen] = useState(false);
  const [editingPo, setEditingPo] = useState<PurchaseOrder | null>(null);
  const [poSupplier, setPoSupplier] = useState(suppliers[0]?.name ?? '');
  const [poItemId, setPoItemId] = useState(inventory[0]?.id ?? '');
  const [poQty, setPoQty] = useState('5');
  const [poRate, setPoRate] = useState('');
  const [poGst, setPoGst] = useState('12');
  const [poStatus, setPoStatus] = useState<PurchaseOrder['status']>('Open');

  // Movement edit modal
  const [editingMovement, setEditingMovement] = useState<StockMovement | null>(null);
  const [emItemId, setEmItemId] = useState('');
  const [emQty, setEmQty] = useState('1');
  const [emParty, setEmParty] = useState('');
  const [emRate, setEmRate] = useState('0');
  const [emBatch, setEmBatch] = useState('');
  const [emRemarks, setEmRemarks] = useState('');

  // Generic movement form state
  const [mvItemId, setMvItemId] = useState(inventory[0]?.id ?? '');
  const [mvQty, setMvQty] = useState('2');
  const [mvParty, setMvParty] = useState(departments[0]?.name ?? 'Hematology Section');
  const [mvBatch, setMvBatch] = useState('');
  const [mvRate, setMvRate] = useState('');
  const [mvRemarks, setMvRemarks] = useState('');

  const extraVocab = useMemo(
    () => [
      ...inventory.map((i) => i.name),
      ...suppliers.map((s) => s.name),
      ...departments.map((d) => d.name),
    ],
    [inventory, suppliers, departments]
  );

  const voiceContext = useMemo(
    () => ({
      inventoryItems: inventory.map((i) => ({ code: i.code, name: i.name, unit: i.unit, unitValue: i.unitValue, gstPercent: i.gstPercent })),
      suppliers: suppliers.map((s) => s.name),
      departments: departments.map((d) => d.name),
    }),
    [inventory, suppliers, departments]
  );

  const openNewPoModal = () => {
    setEditingPo(null);
    const firstItem = inventory[0];
    setPoSupplier(suppliers[0]?.name ?? '');
    setPoItemId(firstItem?.id ?? '');
    setPoQty('5');
    setPoRate(firstItem ? String(firstItem.unitValue) : '0');
    setPoGst(firstItem ? String(firstItem.gstPercent) : '12');
    setPoStatus('Open');
    setPoOpen(true);
  };

  const openEditPoModal = (po: PurchaseOrder) => {
    setEditingPo(po);
    const matchedItem = inventory.find((i) => i.code === po.itemCode);
    setPoSupplier(po.supplier);
    setPoItemId(matchedItem?.id ?? inventory[0]?.id ?? '');
    setPoQty(String(po.qty));
    setPoRate(String(po.unitRate));
    setPoGst(String(po.gstPercent));
    setPoStatus(po.status);
    setPoOpen(true);
  };

  const openEditMovementModal = (m: StockMovement) => {
    setEditingMovement(m);
    const matchedItem = inventory.find((i) => i.code === m.itemCode);
    setEmItemId(matchedItem?.id ?? inventory[0]?.id ?? '');
    setEmQty(String(m.qty));
    setEmParty(m.partyOrSection);
    setEmRate(String(m.unitRate));
    setEmBatch(m.batchNo);
    setEmRemarks(m.remarks);
  };

  useEffect(() => {
    if (activeTabHint && TABS.includes(activeTabHint)) {
      setActiveTab(activeTabHint);
    }
  }, [activeTabHint]);

  const filteredStock = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      const st = computeStockStatus(item);
      const matchStatus = statusFilter === 'All' || st === statusFilter;
      const matchQ =
        !q ||
        item.code.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.batchNo.toLowerCase().includes(q) ||
        item.supplier.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [inventory, search, statusFilter]);

  const totalValue = inventory.reduce((s, i) => s + i.current * i.unitValue, 0);
  const lowCount = inventory.filter((i) => computeStockStatus(i) === 'Low Stock' || computeStockStatus(i) === 'Out of Stock').length;
  const expiringCount = inventory.filter((i) => daysUntilExpiry(i.expiryDate) <= 30).length;

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem) return;
    const d = Number(adjustDelta);
    if (!d) {
      showToast('Enter a non-zero quantity adjustment.', 'error');
      return;
    }
    adjustStock(adjustItem.id, d, adjustRemarks);
    setAdjustItem(null);
    setAdjustRemarks('');
  };

  const handleCreateOrUpdatePO = (e: React.FormEvent) => {
    e.preventDefault();
    const item = inventory.find((i) => i.id === poItemId);
    const qty = Math.max(1, Number(poQty) || 1);
    if (!item) return;
    const rate = poRate !== '' ? Math.max(0, Number(poRate) || 0) : item.unitValue;
    const gst = poGst !== '' ? Math.max(0, Number(poGst) || 0) : item.gstPercent;
    const subtotal = qty * rate;
    const total = Math.round(subtotal * (1 + gst / 100));
    if (editingPo) {
      updatePurchaseOrder(editingPo.id, {
        supplier: poSupplier,
        itemCode: item.code,
        itemName: item.name,
        qty,
        unitRate: rate,
        gstPercent: gst,
        totalAmount: total,
        status: poStatus,
      });
    } else {
      addPurchaseOrder({
        supplier: poSupplier,
        itemsCount: 1,
        itemCode: item.code,
        itemName: item.name,
        qty,
        unitRate: rate,
        gstPercent: gst,
        totalAmount: total,
      });
    }
    setPoOpen(false);
    setEditingPo(null);
    setActiveTab('Purchase Order');
  };

  const handleSaveEditedMovement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMovement) return;
    const item = inventory.find((i) => i.id === emItemId);
    const qty = Math.max(1, Number(emQty) || 1);
    const rate = Math.max(0, Number(emRate) || 0);
    if (!item) return;
    updateStockMovement(editingMovement.id, {
      itemCode: item.code,
      itemName: item.name,
      batchNo: emBatch.trim() || editingMovement.batchNo,
      qty,
      partyOrSection: emParty.trim() || editingMovement.partyOrSection,
      unitRate: rate,
      totalValue: qty * rate,
      remarks: emRemarks.trim() || `${editingMovement.type} updated`,
    });
    setEditingMovement(null);
  };

  const handleMovementSubmit = (e: React.FormEvent, type: StockMovement['type']) => {
    e.preventDefault();
    const item = inventory.find((i) => i.id === mvItemId);
    const qty = Math.max(1, Number(mvQty) || 1);
    if (!item) return;
    const unitRate = mvRate !== '' ? Math.max(0, Number(mvRate) || 0) : item.unitValue;
    addStockMovement({
      type,
      itemCode: item.code,
      itemName: item.name,
      batchNo: mvBatch.trim() || item.batchNo,
      qty,
      partyOrSection: mvParty,
      unitRate,
      totalValue: qty * unitRate,
      remarks: mvRemarks || `${type} posted`,
    });
    setMvRemarks('');
    setMvBatch('');
    setMvRate('');
  };

  const applyVoiceToMovement = (parsed: Record<string, unknown>) => {
    const code = typeof parsed.itemCode === 'string' ? parsed.itemCode.toUpperCase() : '';
    const name = typeof parsed.itemName === 'string' ? parsed.itemName.toLowerCase() : '';
    const matched =
      inventory.find((i) => code && i.code.toUpperCase() === code) ||
      inventory.find((i) => name && i.name.toLowerCase().includes(name));
    if (matched) setMvItemId(matched.id);
    if (typeof parsed.qty === 'number' && parsed.qty > 0) setMvQty(String(Math.round(parsed.qty)));
    if (typeof parsed.unitRate === 'number' && parsed.unitRate >= 0) setMvRate(String(parsed.unitRate));
    if (typeof parsed.partyOrSection === 'string' && parsed.partyOrSection.trim()) setMvParty(parsed.partyOrSection.trim());
    if (typeof parsed.batchNo === 'string' && parsed.batchNo.trim()) setMvBatch(parsed.batchNo.trim());
    if (typeof parsed.remarks === 'string' && parsed.remarks.trim()) setMvRemarks(parsed.remarks.trim());
    showToast(typeof parsed.summary === 'string' ? parsed.summary : 'Voice Assistant filled purchase entry fields.');
  };

  const applyVoiceToPo = (parsed: Record<string, unknown>) => {
    const code = typeof parsed.itemCode === 'string' ? parsed.itemCode.toUpperCase() : '';
    const name = typeof parsed.itemName === 'string' ? parsed.itemName.toLowerCase() : '';
    const matched =
      inventory.find((i) => code && i.code.toUpperCase() === code) ||
      inventory.find((i) => name && i.name.toLowerCase().includes(name));
    if (matched) {
      setPoItemId(matched.id);
      if (parsed.unitRate === undefined) setPoRate(String(matched.unitValue));
      if (parsed.gstPercent === undefined) setPoGst(String(matched.gstPercent));
    }
    if (typeof parsed.qty === 'number' && parsed.qty > 0) setPoQty(String(Math.round(parsed.qty)));
    if (typeof parsed.unitRate === 'number' && parsed.unitRate >= 0) setPoRate(String(parsed.unitRate));
    if (typeof parsed.gstPercent === 'number' && parsed.gstPercent >= 0) setPoGst(String(parsed.gstPercent));
    if (typeof parsed.partyOrSection === 'string' && parsed.partyOrSection.trim()) {
      const supMatch = suppliers.find((s) => s.name.toLowerCase().includes((parsed.partyOrSection as string).toLowerCase()));
      if (supMatch) setPoSupplier(supMatch.name);
    }
    showToast(typeof parsed.summary === 'string' ? parsed.summary : 'Voice Assistant filled Purchase Order fields.');
  };

  const handleExportStock = () => {
    exportToCSV(
      'gmh-lab-stock-summary.csv',
      ['Item Code', 'Item Name', 'Batch No', 'Expiry', 'Supplier', 'Opening', 'Purchased', 'Issued', 'Returned', 'Adjusted', 'Current', 'Unit Value', 'Status'],
      filteredStock.map((i) => [
        i.code,
        i.name,
        i.batchNo,
        i.expiryDate,
        i.supplier,
        i.opening,
        i.purchased,
        i.issued,
        i.returned,
        i.adjusted,
        i.current,
        i.unitValue,
        computeStockStatus(i),
      ])
    );
    showToast('Stock summary exported to CSV.');
  };

  const tabToMovementType: Record<string, StockMovement['type']> = {
    'Purchase Entry': 'Purchase Entry',
    'Issue / Sales': 'Issue / Sales',
    'Purchase Return': 'Purchase Return',
    'Issue / Sales Return': 'Issue Return',
    'Opening Stock': 'Opening Stock',
    'Stock Adjustment': 'Adjustment',
  };

  return (
    <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#1E293B] tracking-tight">{activeTab}</h1>
          <p className="text-[14px] text-[#475569]">
            Lab Inventory & Procurement · Reagents, diagnostic kits & consumables control
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportStock}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#1E293B] text-[13px] font-semibold hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={openNewPoModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] clinical-shadow cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Purchase Order</span>
          </button>
        </div>
      </section>

      <PageTabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <KpiCard
          title="Total Active Items"
          value={`${inventory.length}`}
          badgeText="SKUs tracked"
          badgeVariant="primary"
          subtitle="Across Hematology, Biochem & Serology"
          icon={<Package className="w-4 h-4" />}
          iconBg="bg-[#E0F2FE]"
          iconColor="text-[#0C4A6E]"
        />
        <KpiCard
          title="Total Stock Value"
          value={formatINR(totalValue, 0)}
          badgeText="Valuation"
          badgeVariant="success"
          subtitle="Weighted batch cost basis"
          icon={<IndianRupee className="w-4 h-4" />}
          iconBg="bg-[#CCFBF1]"
          iconColor="text-[#115E59]"
        />
        <KpiCard
          title="Low Stock Alerts"
          value={`${lowCount} Items`}
          badgeText="Below par"
          badgeVariant="warning"
          subtitle="Reorder recommended"
          icon={<AlertTriangle className="w-4 h-4" />}
          iconBg="bg-[#FFFBEB]"
          iconColor="text-[#92400E]"
        />
        <KpiCard
          title="Expiring in 30 Days"
          value={`${expiringCount} Lots`}
          badgeText="Critical"
          badgeVariant="error"
          subtitle="FEFO priority usage"
          icon={<CalendarClock className="w-4 h-4" />}
          iconBg="bg-[#FFF1F2]"
          iconColor="text-[#9F1239]"
        />
      </section>

      {/* Stock Summary Tab */}
      {activeTab === 'Stock Summary' && (
        <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-[#627188] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item code, reagent, batch, supplier..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/30"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {['All', 'In Stock', 'Low Stock', 'Expiring Soon'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-medium border cursor-pointer whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-[#0C4A6E] text-white border-[#0C4A6E]'
                      : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F8FAFC]'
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
                  <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Item Code</th>
                  <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Item / Reagent Name</th>
                  <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Batch No</th>
                  <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Expiry Date</th>
                  <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Supplier</th>
                  <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right whitespace-nowrap">Opening</th>
                  <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right whitespace-nowrap">Purchased</th>
                  <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right whitespace-nowrap">Issued</th>
                  <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right whitespace-nowrap">Returned</th>
                  <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right whitespace-nowrap">Adjusted</th>
                  <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right whitespace-nowrap">Current</th>
                  <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right whitespace-nowrap">Unit Value (₹)</th>
                  <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] whitespace-nowrap">Status</th>
                  <th className="py-3 px-3 text-[11px] font-semibold text-[#475569] text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredStock.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="py-10 px-4 text-center text-[13px] text-[#627188]">
                      No reagents or consumables match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredStock.map((item) => {
                    const st = computeStockStatus(item);
                    return (
                      <tr key={item.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-3 font-mono text-[12px] text-[#0C4A6E] whitespace-nowrap">{item.code}</td>
                        <td className="py-3 px-3 text-[13px] font-semibold text-[#1E293B] whitespace-nowrap">{item.name}</td>
                        <td className="py-3 px-3 font-mono text-[12px] text-[#475569] whitespace-nowrap">{item.batchNo || '—'}</td>
                        <td className="py-3 px-3 text-[12px] text-[#475569] whitespace-nowrap tabular-nums">{item.expiryDate}</td>
                        <td className="py-3 px-3 text-[12px] text-[#475569] whitespace-nowrap">{item.supplier}</td>
                        <td className="py-3 px-3 text-[12px] text-right tabular-nums">{item.opening}</td>
                        <td className="py-3 px-3 text-[12px] text-right tabular-nums text-[#047857]">{item.purchased}</td>
                        <td className="py-3 px-3 text-[12px] text-right tabular-nums text-[#475569]">{item.issued}</td>
                        <td className="py-3 px-3 text-[12px] text-right tabular-nums">{item.returned}</td>
                        <td className="py-3 px-3 text-[12px] text-right tabular-nums">{item.adjusted}</td>
                        <td className="py-3 px-3 text-[13px] font-bold text-right tabular-nums text-[#1E293B]">{item.current}</td>
                        <td className="py-3 px-3 text-[12px] text-right tabular-nums">{formatINR(item.unitValue)}</td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <StatusLabel status={st} />
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustItem(item);
                              setAdjustDelta('-1');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#CBD5E1] text-[12px] font-medium text-[#0C4A6E] hover:bg-[#E0F2FE] cursor-pointer"
                          >
                            <SlidersHorizontal className="w-3 h-3" />
                            <span>Adjust</span>
                          </button>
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

      {/* Purchase Order Tab */}
      {activeTab === 'Purchase Order' && (
        <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1E293B]">Purchase Order Register</h2>
              <p className="text-[13px] text-[#627188]">Convert approved POs to GRN to update stock and payables automatically</p>
            </div>
            <button
              type="button"
              onClick={openNewPoModal}
              className="px-3.5 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] cursor-pointer"
            >
              + Raise PO
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">PO No</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Date</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Supplier</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Item</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Qty</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Total (incl. GST)</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Status</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {purchaseOrders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 px-4 text-center">
                      <p className="text-[14px] font-semibold text-[#1E293B]">No purchase orders recorded</p>
                      <p className="text-[12px] text-[#627188] mt-1">
                        Your reagent master definitions and usage-per-test settings are ready. Click &quot;+ Raise PO&quot; to record a new purchase.
                      </p>
                    </td>
                  </tr>
                ) : (
                  purchaseOrders.map((po) => (
                    <tr key={po.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E] whitespace-nowrap">{po.poNo}</td>
                      <td className="py-3 px-4 text-[13px] text-[#475569] whitespace-nowrap">{po.date}</td>
                      <td className="py-3 px-4 text-[13px] font-medium text-[#1E293B] whitespace-nowrap">{po.supplier}</td>
                      <td className="py-3 px-4 text-[13px] text-[#475569]">{po.itemName}</td>
                      <td className="py-3 px-4 text-[13px] text-right tabular-nums">{po.qty}</td>
                      <td className="py-3 px-4 text-[13px] font-semibold text-right tabular-nums">{formatINR(po.totalAmount)}</td>
                      <td className="py-3 px-4 whitespace-nowrap"><StatusLabel status={po.status} /></td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {po.status !== 'Received' ? (
                            <button
                              type="button"
                              onClick={() => receivePurchaseOrder(po.id)}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#0F766E] text-white text-[12px] font-medium hover:bg-[#0C4A6E] cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Receive GRN</span>
                            </button>
                          ) : (
                            <span className="text-[12px] text-[#627188]">Completed</span>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditPoModal(po)}
                            title={`Edit ${po.poNo}`}
                            aria-label={`Edit purchase order ${po.poNo}`}
                            className="p-1.5 rounded-lg text-[#0C4A6E] hover:bg-[#E0F2FE] cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deletePurchaseOrder(po.id)}
                            title={`Delete ${po.poNo}`}
                            aria-label={`Delete purchase order ${po.poNo}`}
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
      )}

      {/* Movement Tabs */}
      {tabToMovementType[activeTab] && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => handleMovementSubmit(e, tabToMovementType[activeTab])}
            className="xl:col-span-4 bg-white border border-[#E2E8F0] rounded-[10px] p-6 clinical-shadow space-y-4"
          >
            <h2 className="text-[16px] font-semibold text-[#1E293B]">New {activeTab}</h2>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Reagent / Item</label>
              <select
                value={mvItemId}
                onChange={(e) => setMvItemId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white"
              >
                {inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.code} — {i.name} (Stock: {i.current})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Quantity</label>
                <input
                  type="number"
                  min={1}
                  value={mvQty}
                  onChange={(e) => setMvQty(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Unit Rate (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={mvRate}
                  onChange={(e) => setMvRate(e.target.value)}
                  placeholder="Auto from master"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">Batch / Lot No</label>
                <input
                  value={mvBatch}
                  onChange={(e) => setMvBatch(e.target.value)}
                  placeholder="Optional batch"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">
                  {activeTab.includes('Purchase') ? 'Supplier' : 'Department / Section'}
                </label>
                <input
                  value={mvParty}
                  onChange={(e) => setMvParty(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[12px] font-medium text-[#475569]">Remarks</label>
                <OfflineAutocorrectButton
                  value={mvRemarks}
                  extraVocab={extraVocab}
                  onCorrected={(corrected, count) => {
                    setMvRemarks(corrected);
                    showToast(count > 0 ? `Offline library fixed ${count} word(s).` : 'No spelling issues found.', 'info');
                  }}
                />
              </div>
              <textarea
                rows={2}
                value={mvRemarks}
                onChange={(e) => setMvRemarks(e.target.value)}
                placeholder="Batch / invoice / reason note..."
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
              />
            </div>
            <div className="flex items-center gap-2">
              <VoiceAssistantButton
                mode="purchase"
                label="Voice AI"
                context={voiceContext}
                extraVocab={extraVocab}
                examples={[
                  'Purchase 10 Roche CBC reagent kits from Roche Diagnostics batch LOT-902',
                  'Add 5 HbA1c cartridge packs rate 4200 invoice INV-452',
                ]}
                onApply={applyVoiceToMovement}
              />
              <button
                type="submit"
                className="flex-1 py-2.5 px-4 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer"
              >
                Save {activeTab}
              </button>
            </div>
          </form>

          <section className="xl:col-span-8 bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0]">
              <h2 className="text-[16px] font-semibold text-[#1E293B]">Recent Stock Movement Register</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Ref No</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Date</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Type</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Item</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Qty</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Party / Section</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Value (₹)</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {stockMovements.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 px-4 text-center">
                        <p className="text-[14px] font-semibold text-[#1E293B]">No stock movements recorded</p>
                        <p className="text-[12px] text-[#627188] mt-1">
                          Post a purchase entry, opening stock, issue, or adjustment using the form on the left.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    stockMovements.map((m) => (
                      <tr key={m.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E] whitespace-nowrap">{m.refNo}</td>
                        <td className="py-3 px-4 text-[12px] text-[#475569] whitespace-nowrap">{m.date}</td>
                        <td className="py-3 px-4 text-[12px] whitespace-nowrap"><StatusLabel status={m.type} variant="neutral" /></td>
                        <td className="py-3 px-4 text-[13px] font-medium text-[#1E293B]">{m.itemName}</td>
                        <td className="py-3 px-4 text-[13px] font-mono text-right tabular-nums">{m.qty}</td>
                        <td className="py-3 px-4 text-[12px] text-[#475569]">{m.partyOrSection}</td>
                        <td className="py-3 px-4 text-[13px] text-right tabular-nums font-medium">{formatINR(m.totalValue)}</td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditMovementModal(m)}
                              title={`Edit ${m.refNo}`}
                              aria-label={`Edit stock movement ${m.refNo}`}
                              className="p-1.5 rounded-lg text-[#0C4A6E] hover:bg-[#E0F2FE] cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteStockMovement(m.id)}
                              title={`Delete ${m.refNo}`}
                              aria-label={`Delete stock movement ${m.refNo}`}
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
        </div>
      )}

      {/* Stock Adjustment Modal */}
      <Modal
        open={Boolean(adjustItem)}
        onClose={() => setAdjustItem(null)}
        title="New Stock Adjustment"
        subtitle={adjustItem ? `${adjustItem.code} · ${adjustItem.name} (Current: ${adjustItem.current})` : ''}
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4">
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Adjustment Delta (use negative to deduct)</label>
            <input
              type="number"
              value={adjustDelta}
              onChange={(e) => setAdjustDelta(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums font-mono"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Reason / Audit Remarks</label>
            <textarea
              rows={3}
              value={adjustRemarks}
              onChange={(e) => setAdjustRemarks(e.target.value)}
              placeholder="e.g., Transit damage, physical audit variance, QC calibration..."
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAdjustItem(null)} className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer">
              Apply Adjustment
            </button>
          </div>
        </form>
      </Modal>

      {/* Create / Edit Purchase Order Modal */}
      <Modal
        open={poOpen}
        onClose={() => {
          setPoOpen(false);
          setEditingPo(null);
        }}
        title={editingPo ? `Edit Purchase Order — ${editingPo.poNo}` : 'Create Purchase Order'}
        subtitle="Raise or modify procurement PO with Voice AI & offline autocorrection"
      >
        <form onSubmit={handleCreateOrUpdatePO} className="space-y-4">
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Supplier</label>
            <select
              value={poSupplier}
              onChange={(e) => setPoSupplier(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Reagent / Kit</label>
            <select
              value={poItemId}
              onChange={(e) => {
                setPoItemId(e.target.value);
                const found = inventory.find((i) => i.id === e.target.value);
                if (found) {
                  setPoRate(String(found.unitValue));
                  setPoGst(String(found.gstPercent));
                }
              }}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white"
            >
              {inventory.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.code} — {i.name} ({formatINR(i.unitValue, 0)} + {i.gstPercent}% GST)
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Quantity</label>
              <input
                type="number"
                min={1}
                value={poQty}
                onChange={(e) => setPoQty(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Unit Rate (₹)</label>
              <input
                type="number"
                min={0}
                value={poRate}
                onChange={(e) => setPoRate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">GST %</label>
              <select
                value={poGst}
                onChange={(e) => setPoGst(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white"
              >
                <option value="0">0%</option>
                <option value="5">5%</option>
                <option value="12">12%</option>
                <option value="18">18%</option>
              </select>
            </div>
          </div>
          {editingPo && (
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">PO Status</label>
              <select
                value={poStatus}
                onChange={(e) => setPoStatus(e.target.value as PurchaseOrder['status'])}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white"
              >
                <option value="Open">Open</option>
                <option value="Approved">Approved</option>
                <option value="Received">Received</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
            <VoiceAssistantButton
              mode="purchase"
              label="Voice AI"
              compact
              context={voiceContext}
              extraVocab={extraVocab}
              examples={[
                'Order 8 kits of Glucose reagent from Roche Diagnostics',
                'Change quantity to 12 rate 3500 GST 12',
              ]}
              onApply={applyVoiceToPo}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPoOpen(false);
                  setEditingPo(null);
                }}
                className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer">
                {editingPo ? 'Save PO Changes' : 'Save Purchase Order'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Edit Stock Movement / Purchase Entry Modal */}
      <Modal
        open={Boolean(editingMovement)}
        onClose={() => setEditingMovement(null)}
        title={editingMovement ? `Edit ${editingMovement.type} — ${editingMovement.refNo}` : 'Edit Stock Entry'}
        subtitle="Changes automatically recalculate live reagent stock quantity"
      >
        <form onSubmit={handleSaveEditedMovement} className="space-y-4">
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Reagent / Item</label>
            <select
              value={emItemId}
              onChange={(e) => setEmItemId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white"
            >
              {inventory.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.code} — {i.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Quantity</label>
              <input
                type="number"
                min={1}
                value={emQty}
                onChange={(e) => setEmQty(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Unit Rate (₹)</label>
              <input
                type="number"
                min={0}
                value={emRate}
                onChange={(e) => setEmRate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Batch No</label>
              <input
                value={emBatch}
                onChange={(e) => setEmBatch(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Supplier / Department</label>
            <input
              value={emParty}
              onChange={(e) => setEmParty(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[12px] font-medium text-[#475569]">Remarks</label>
              <OfflineAutocorrectButton
                value={emRemarks}
                extraVocab={extraVocab}
                onCorrected={(corrected, count) => {
                  setEmRemarks(corrected);
                  showToast(count > 0 ? `Offline library fixed ${count} word(s).` : 'No spelling issues found.', 'info');
                }}
              />
            </div>
            <textarea
              rows={2}
              value={emRemarks}
              onChange={(e) => setEmRemarks(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
            <VoiceAssistantButton
              mode="purchase"
              label="Voice AI"
              compact
              context={voiceContext}
              extraVocab={extraVocab}
              onApply={(parsed) => {
                if (typeof parsed.qty === 'number' && parsed.qty > 0) setEmQty(String(Math.round(parsed.qty)));
                if (typeof parsed.unitRate === 'number' && parsed.unitRate >= 0) setEmRate(String(parsed.unitRate));
                if (typeof parsed.batchNo === 'string' && parsed.batchNo.trim()) setEmBatch(parsed.batchNo.trim());
                if (typeof parsed.partyOrSection === 'string' && parsed.partyOrSection.trim()) setEmParty(parsed.partyOrSection.trim());
                if (typeof parsed.remarks === 'string' && parsed.remarks.trim()) setEmRemarks(parsed.remarks.trim());
              }}
            />
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setEditingMovement(null)} className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer">
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </main>
  );
};
