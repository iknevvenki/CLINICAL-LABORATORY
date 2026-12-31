import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Clock,
  Edit3,
  FileText,
  Package,
  Printer,
  ShieldCheck,
  Trash2,
  Truck,
  UserCheck,
  Users,
  Wallet,
  CreditCard,
} from 'lucide-react';
import { daysUntilExpiry as subDaysUntilExpiry, useLabSuite } from '../context/LabSuiteContext';
import { cashflow30DaySeries } from '../data/seedData';
import { computeStockStatus, daysUntilExpiry, formatINR } from '../utils/format';
import { EmptyState, KpiCard, StatusLabel, VisitBadge } from '../components/ui/CommonUI';

type RangeKey = 'today' | 'week' | 'month';

export const DashboardPage: React.FC = () => {
  const {
    bills,
    inventory,
    accounts,
    purchaseOrders,
    localAccounts,
    staffUsers,
    totalLoginEvents,
    isDeveloperStrict,
    navigate,
    openReceipt,
    openEditBill,
    createReportFromBill,
    deleteBill,
  } = useLabSuite();
  const [range, setRange] = useState<RangeKey>('today');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const developerUsers = useMemo(() => {
    const byEmail = new Map<
      string,
      {
        userId: string;
        username: string;
        fullName: string;
        email: string;
        role: string;
        department: string;
        status: string;
        locked: boolean;
        lastLogin: string;
        loginCount: number;
        subscriptionEndDate: string;
      }
    >();
    localAccounts.forEach((a) => {
      byEmail.set(a.email.toLowerCase(), {
        userId: a.userId,
        username: a.username,
        fullName: a.fullName || a.username,
        email: a.email,
        role: a.role,
        department: a.department,
        status: a.status,
        locked: Boolean(a.locked),
        lastLogin: a.lastLogin || 'Never',
        loginCount: a.loginCount ?? 0,
        subscriptionEndDate: a.subscriptionEndDate ?? '',
      });
    });
    staffUsers.forEach((u) => {
      const key = u.email.toLowerCase();
      const prev = byEmail.get(key);
      byEmail.set(key, {
        userId: prev?.userId || u.id,
        username: u.username || prev?.username || '',
        fullName: u.fullName || prev?.fullName || u.username,
        email: u.email,
        role: u.role || prev?.role || 'Lab Tech',
        department: u.department || prev?.department || 'General',
        status: u.active ? 'Active' : prev?.status || 'Inactive',
        locked: Boolean(u.locked ?? prev?.locked),
        lastLogin: u.lastActive && u.lastActive !== 'Active' && u.lastActive !== 'Inactive' ? u.lastActive : prev?.lastLogin || 'Never',
        loginCount: Math.max(u.loginCount ?? 0, prev?.loginCount ?? 0),
        subscriptionEndDate: u.subscriptionEndDate || prev?.subscriptionEndDate || '',
      });
    });
    return Array.from(byEmail.values());
  }, [localAccounts, staffUsers]);

  const activeUsersList = useMemo(
    () =>
      developerUsers.filter((u) => {
        if (u.status !== 'Active' || u.locked) return false;
        const dl = subDaysUntilExpiry(u.subscriptionEndDate);
        return dl === null || dl >= 0 || u.role === 'Developer';
      }),
    [developerUsers]
  );

  const combinedLoginCount = Math.max(
    totalLoginEvents,
    developerUsers.reduce((sum, u) => sum + u.loginCount, 0)
  );

  const metrics = useMemo(() => {
    const paidBills = bills.filter((b) => b.status === 'Paid');
    const paidTotal = paidBills.reduce((s, b) => s + b.paidAmount, 0);
    const pendingTotal = accounts
      .filter((a) => a.accountType !== 'Payable')
      .reduce((s, a) => s + a.balanceDue, 0);
    const pendingCount = accounts.filter((a) => a.accountType !== 'Payable' && a.balanceDue > 0).length;

    const lowStockItems = inventory.filter(
      (i) => i.current > 0 && (computeStockStatus(i) === 'Low Stock' || computeStockStatus(i) === 'Out of Stock')
    );
    const expiringItems = inventory.filter((i) => i.current > 0 && daysUntilExpiry(i.expiryDate) <= 30);

    const poTotal = purchaseOrders.reduce((s, p) => s + p.totalAmount, 0);

    const labelMap: Record<RangeKey, string> = {
      today: 'Today',
      week: 'This week',
      month: 'This month',
    };

    return {
      collections: formatINR(paidTotal, 0),
      collectionsBadge: paidBills.length > 0 ? `${paidBills.length} Paid` : 'No bills',
      collectionsSub: `${bills.length} bill${bills.length === 1 ? '' : 's'} recorded · ${labelMap[range]}`,
      pending: formatINR(pendingTotal, 0),
      pendingBadge: `${pendingCount} due${pendingCount === 1 ? '' : 's'}`,
      pendingSub: pendingCount > 0 ? 'IPD credit & corporate TPA dues' : 'All accounts cleared',
      lowStockCount: `${lowStockItems.length + expiringItems.length} Items`,
      lowStockBadge: expiringItems.length > 0 ? `${expiringItems.length} Expiring` : 'OK',
      poValue: formatINR(poTotal, 0),
      poBadge: `${purchaseOrders.length} PO${purchaseOrders.length === 1 ? '' : 's'}`,
      poSub: purchaseOrders.length > 0 ? 'Active reagent purchase orders' : 'No purchases recorded yet',
    };
  }, [bills, inventory, accounts, purchaseOrders, range]);

  const expiringLots = inventory.filter((i) => i.current > 0 && daysUntilExpiry(i.expiryDate) <= 30);
  const lowStockList = inventory.filter((i) => i.current > 0 && i.current <= i.reorderLevel);
  const pendingIpCredit = accounts
    .filter((a) => a.accountType === 'IP Credit')
    .reduce((s, a) => s + a.balanceDue, 0);
  const activeAlertCount =
    (expiringLots.length > 0 ? 1 : 0) + (lowStockList.length > 0 ? 1 : 0) + (pendingIpCredit > 0 ? 1 : 0);

  // Chart calculations
  const chartW = 760;
  const maxVal = 200000;
  const baselineY = 200;
  const plotH = 180;
  const startX = 69;
  const stepX = 46;

  const linePoints = cashflow30DaySeries.map((pt, idx) => {
    const x = startX + idx * stepX;
    const y = baselineY - (pt.collections / maxVal) * plotH;
    return { ...pt, x, y };
  });

  const polyline = linePoints.map((p) => `${p.x} ${p.y}`).join(' L ');
  const areaPath = `M ${polyline} L ${linePoints[linePoints.length - 1].x} ${baselineY} L ${linePoints[0].x} ${baselineY} Z`;

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto p-4 sm:p-6 flex flex-col gap-6">
      {/* Page Header Row */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-[24px] font-bold text-slate-900 tracking-tight">Dashboard</h1>
          <p className="text-[14px] text-slate-500">
            Lab billing collections, reagent inventory, and shift activity overview
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Date Range Segmented Control */}
          <div
            role="tablist"
            aria-label="Dashboard Date Range"
            className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200/80 gap-0.5"
          >
            {(
              [
                { id: 'today', label: 'Today' },
                { id: 'week', label: 'This Week' },
                { id: 'month', label: 'This Month' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={range === item.id}
                onClick={() => setRange(item.id)}
                className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  range === item.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('inventory', 'Purchase Order')}
              className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-white text-slate-700 border border-slate-200 text-[13px] font-medium hover:bg-slate-50 hover:border-slate-300 transition-colors shadow-xs whitespace-nowrap cursor-pointer"
            >
              + Purchase Order
            </button>
            <button
              type="button"
              onClick={() => navigate('lab-reports')}
              className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-medium hover:bg-[#0F766E] transition-colors shadow-xs whitespace-nowrap cursor-pointer"
            >
              Open Lab Reports
            </button>
          </div>
        </div>
      </section>

      {/* 4 KPI Summary Cards */}
      <section aria-label="Key Performance Metrics" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <KpiCard
          title="Today's Lab Collections"
          value={metrics.collections}
          badgeText={metrics.collectionsBadge}
          badgeVariant="success"
          subtitle={metrics.collectionsSub}
          icon={<Wallet className="w-4 h-4" />}
          iconBg="bg-[#CCFBF1]"
          iconColor="text-[#115E59]"
        />
        <KpiCard
          title="Pending Bills / Credit Due"
          value={metrics.pending}
          badgeText={metrics.pendingBadge}
          badgeVariant="warning"
          subtitle={metrics.pendingSub}
          icon={<Clock className="w-4 h-4" />}
          iconBg="bg-[#FFFBEB]"
          iconColor="text-[#92400E]"
        />
        <KpiCard
          title="Low Stock Reagents & Kits"
          value={metrics.lowStockCount}
          badgeText={metrics.lowStockBadge}
          badgeVariant="error"
          subtitle="Below reorder threshold"
          icon={<Package className="w-4 h-4" />}
          iconBg="bg-[#FFF1F2]"
          iconColor="text-[#9F1239]"
        />
        <KpiCard
          title="Monthly Purchase Value"
          value={metrics.poValue}
          badgeText={metrics.poBadge}
          badgeVariant="primary"
          subtitle={metrics.poSub}
          icon={<Truck className="w-4 h-4" />}
          iconBg="bg-[#E0F2FE]"
          iconColor="text-[#0C4A6E]"
        />
      </section>

      {/* Developer-Only User Login & Active User Overview */}
      {isDeveloperStrict && (
        <section className="bg-white border border-[#0C4A6E]/20 rounded-[10px] clinical-shadow overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0] bg-[#F0F9FF]/60 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#0C4A6E] text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-[16px] font-semibold text-[#1E293B]">Developer Monitor · User Logins &amp; Active Users</h2>
                <p className="text-[12px] text-[#475569]">Visible strictly to Developer accounts</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#0C4A6E]" />
                <span className="text-[12px] text-[#475569]">Total Logins:</span>
                <span className="text-[14px] font-bold text-[#0C4A6E] tabular-nums">{combinedLoginCount}</span>
              </div>
              <div className="px-3 py-1.5 rounded-lg bg-white border border-[#A7F3D0] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#047857]" />
                <span className="text-[12px] text-[#475569]">Active Users:</span>
                <span className="text-[14px] font-bold text-[#047857] tabular-nums">
                  {activeUsersList.length} / {developerUsers.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('user-profiles')}
                className="text-[12px] font-semibold text-[#0C4A6E] hover:text-[#0F766E] cursor-pointer"
              >
                Manage Users →
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-2.5 px-4 text-[12px] font-semibold text-[#475569]">User Name</th>
                  <th className="py-2.5 px-4 text-[12px] font-semibold text-[#475569]">Email ID</th>
                  <th className="py-2.5 px-4 text-[12px] font-semibold text-[#475569]">Role &amp; Dept</th>
                  <th className="py-2.5 px-4 text-[12px] font-semibold text-[#475569] text-right">Logins</th>
                  <th className="py-2.5 px-4 text-[12px] font-semibold text-[#475569]">Last Login</th>
                  <th className="py-2.5 px-4 text-[12px] font-semibold text-[#475569]">Trial / Subscription</th>
                  <th className="py-2.5 px-4 text-[12px] font-semibold text-[#475569]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {activeUsersList.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 px-4 text-center text-[13px] text-[#627188]">
                      No active user accounts recorded yet.
                    </td>
                  </tr>
                ) : (
                  activeUsersList.map((u) => {
                    const dl = subDaysUntilExpiry(u.subscriptionEndDate);
                    return (
                      <tr key={u.email} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-4">
                          <p className="text-[13px] font-semibold text-[#1E293B]">{u.fullName}</p>
                          <p className="text-[11px] font-mono text-[#627188]">@{u.username}</p>
                        </td>
                        <td className="py-2.5 px-4 text-[12px] font-mono text-[#475569]">{u.email}</td>
                        <td className="py-2.5 px-4 text-[12px] text-[#475569]">
                          <span className="font-medium text-[#1E293B]">{u.role}</span> · {u.department}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-[13px] font-semibold text-[#0C4A6E] tabular-nums">
                          {u.loginCount}
                        </td>
                        <td className="py-2.5 px-4 text-[12px] font-mono text-[#475569] whitespace-nowrap">
                          {u.lastLogin}
                        </td>
                        <td className="py-2.5 px-4 text-[12px] whitespace-nowrap">
                          {u.role === 'Developer' ? (
                            <span className="text-[#0C4A6E] font-semibold">Lifetime (Dev)</span>
                          ) : dl === null ? (
                            <span className="text-[#627188]">Not set</span>
                          ) : dl <= 15 ? (
                            <span className="text-[#92400E] font-semibold">{dl}d left ({u.subscriptionEndDate})</span>
                          ) : (
                            <span className="text-[#047857] font-semibold">{dl}d left ({u.subscriptionEndDate})</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <StatusLabel status="Active" variant="success" />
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

      {/* Middle Section: 2/3 Chart + 1/3 Quick Alerts */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Dual-Series Area + Bar Chart */}
        <article className="xl:col-span-8 bg-white border border-[#E2E8F0] rounded-[10px] p-6 clinical-shadow flex flex-col justify-between gap-4">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-[16px] font-semibold text-[#1E293B]">
                Daily Lab Billing Collections vs. Inventory Purchases
              </h2>
              <p className="text-[13px] text-[#627188]">
                30-day cashflow comparison (29 Nov – 28 Dec 2026)
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#0D9488] inline-block" />
                <span className="text-[12px] font-medium text-[#475569]">Collections (₹)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#0C4A6E] inline-block" />
                <span className="text-[12px] font-medium text-[#475569]">Purchases (₹)</span>
              </div>
            </div>
          </header>

          <div className="relative w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} 230`}
              className="w-full min-w-[540px] h-56"
              role="img"
              aria-label="Daily Lab Billing Collections vs Inventory Purchases over 30 days"
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <defs>
                <linearGradient id="collectionsAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0D9488" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#0D9488" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              <g stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3 3">
                <line x1="52" y1="20" x2="744" y2="20" />
                <line x1="52" y1="65" x2="744" y2="65" />
                <line x1="52" y1="110" x2="744" y2="110" />
                <line x1="52" y1="155" x2="744" y2="155" />
              </g>
              <line x1="52" y1="200" x2="744" y2="200" stroke="#CBD5E1" strokeWidth="1" />

              <g fill="#627188" fontSize="11" textAnchor="end">
                <text x="44" y="24">₹2.0L</text>
                <text x="44" y="69">₹1.5L</text>
                <text x="44" y="114">₹1.0L</text>
                <text x="44" y="159">₹0.5L</text>
                <text x="44" y="204">₹0</text>
              </g>

              {/* Purchases Bars */}
              {linePoints.map((pt, idx) => {
                const barH = (pt.purchases / maxVal) * plotH;
                const active = hoveredIdx === idx;
                return (
                  <rect
                    key={pt.date}
                    x={pt.x - 5}
                    y={baselineY - barH}
                    width="10"
                    height={barH}
                    rx="2"
                    fill={active ? '#0369A1' : '#0C4A6E'}
                    opacity={active ? 1 : 0.85}
                  />
                );
              })}

              {/* Collections Area & Line */}
              <path d={areaPath} fill="url(#collectionsAreaGrad)" />
              <path
                d={`M ${polyline}`}
                fill="none"
                stroke="#0D9488"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Hover guide line */}
              {hoveredIdx !== null && (
                <line
                  x1={linePoints[hoveredIdx].x}
                  y1={20}
                  x2={linePoints[hoveredIdx].x}
                  y2={baselineY}
                  stroke="#94A3B8"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              )}

              {/* Data Points + Interactive Hit Targets */}
              {linePoints.map((pt, idx) => {
                const active = hoveredIdx === idx;
                return (
                  <g key={pt.date} onMouseEnter={() => setHoveredIdx(idx)} className="cursor-pointer">
                    <rect x={pt.x - 20} y={12} width="40" height="196" fill="transparent" />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={active ? 5 : idx === linePoints.length - 1 ? 4 : 3}
                      fill={active || idx === linePoints.length - 1 ? '#0D9488' : '#FFFFFF'}
                      stroke="#0D9488"
                      strokeWidth="2"
                    />
                  </g>
                );
              })}

              {/* X-Axis labels */}
              <g fill="#627188" fontSize="11" textAnchor="middle">
                {[0, 3, 6, 9, 12, 14].map((idx) => (
                  <text key={idx} x={linePoints[idx].x} y="218">
                    {linePoints[idx].date}
                  </text>
                ))}
              </g>
            </svg>

            {hoveredIdx !== null && (
              <div
                className="pointer-events-none absolute top-2 right-4 bg-[#0C4A6E] text-white rounded-lg px-3 py-2 text-[12px] clinical-shadow"
              >
                <p className="font-semibold mb-0.5">{linePoints[hoveredIdx].date} 2026</p>
                <p className="tabular-nums text-[#CCFBF1]">
                  Collections: {formatINR(linePoints[hoveredIdx].collections, 0)}
                </p>
                <p className="tabular-nums text-[#E0F2FE]">
                  Purchases: {formatINR(linePoints[hoveredIdx].purchases, 0)}
                </p>
              </div>
            )}
          </div>
        </article>

        {/* Quick Alerts Panel */}
        <article className="xl:col-span-4 bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow flex flex-col justify-between overflow-hidden">
          <header className="p-6 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1E293B]">Quick Alerts</h2>
              <p className="text-[13px] text-[#627188]">Expiry, par-level & IP credit actions</p>
            </div>
            <StatusLabel
              status={activeAlertCount > 0 ? `${activeAlertCount} Active` : 'All Clear'}
              variant={activeAlertCount > 0 ? 'error' : 'success'}
            />
          </header>

          <div className="divide-y divide-[#E2E8F0] flex-1">
            <button
              type="button"
              onClick={() => navigate('inventory', 'Stock Summary')}
              className="w-full text-left p-4 flex items-start justify-between gap-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-[#FFF1F2] text-[#9F1239] flex items-center justify-center shrink-0 mt-0.5">
                  <CalendarClock className="w-4 h-4" />
                </span>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-[14px] font-semibold text-[#1E293B]">Expiring Reagents Soon</span>
                  <span className="text-[13px] text-[#627188]">
                    {expiringLots[0]
                      ? `${expiringLots[0].name} (${expiringLots[0].batchNo})`
                      : 'All lots within shelf life'}
                  </span>
                </div>
              </div>
              <StatusLabel status={`${expiringLots.length} Lots`} variant="error" />
            </button>

            <button
              type="button"
              onClick={() => navigate('inventory', 'Stock Summary')}
              className="w-full text-left p-4 flex items-start justify-between gap-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-[#FFFBEB] text-[#92400E] flex items-center justify-center shrink-0 mt-0.5">
                  <AlertCircle className="w-4 h-4" />
                </span>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-[14px] font-semibold text-[#1E293B]">Low Stock Items</span>
                  <span className="text-[13px] text-[#627188]">
                    {lowStockList.slice(0, 2).map((i) => i.name.split(' ')[0]).join(' & ') || 'Stock healthy'} below par
                  </span>
                </div>
              </div>
              <StatusLabel status={`${lowStockList.length} Kits`} variant="warning" />
            </button>

            <button
              type="button"
              onClick={() => navigate('accounts', 'IP Credit Report')}
              className="w-full text-left p-4 flex items-start justify-between gap-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-[#E0F2FE] text-[#0C4A6E] flex items-center justify-center shrink-0 mt-0.5">
                  <CreditCard className="w-4 h-4" />
                </span>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-[14px] font-semibold text-[#1E293B]">Pending IP Credit Settlements</span>
                  <span className="text-[13px] text-[#627188]">Ward 3 & ICU discharge bills awaiting clearance</span>
                </div>
              </div>
              <StatusLabel status={formatINR(pendingIpCredit, 0)} variant="warning" />
            </button>
          </div>

          <footer className="px-4 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between">
            <span className="text-[12px] text-[#627188]">Synced with local register</span>
            <button
              type="button"
              onClick={() => navigate('inventory', 'Stock Summary')}
              className="text-[12px] font-semibold text-[#0C4A6E] hover:text-[#0F766E] transition-colors cursor-pointer"
            >
              Review All Alerts →
            </button>
          </footer>
        </article>
      </section>

      {/* Bottom Section: Recent Lab Transactions Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden flex flex-col">
        <div className="p-6 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#1E293B]">Recent Lab Transactions</h2>
            <p className="text-[13px] text-[#627188]">Latest OP, IP, and direct Lab diagnostic bills</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="text-[13px] font-semibold text-[#0C4A6E] hover:text-[#0F766E] transition-colors cursor-pointer"
          >
            Open Billing Register →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
              <tr>
                <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Bill No</th>
                <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Patient Name</th>
                <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Type</th>
                <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Referred Doctor</th>
                <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">Amount (₹)</th>
                <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Payment Mode</th>
                <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {bills.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      title="No patient bills yet"
                      description="Patient data is empty and ready for live entries. Create your first lab bill to get started."
                      actionLabel="+ New Lab Bill"
                      onAction={() => navigate('new-bill')}
                    />
                  </td>
                </tr>
              ) : (
                bills.slice(0, 6).map((bill) => (
                  <tr key={bill.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 px-4 font-mono text-[12px] font-medium text-[#0C4A6E] whitespace-nowrap tabular-nums">
                      {bill.billNo}
                    </td>
                    <td className="py-3 px-4 text-[14px] font-semibold text-[#1E293B] whitespace-nowrap">
                      {bill.patientName}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <VisitBadge type={bill.visitType} />
                    </td>
                    <td className="py-3 px-4 text-[13px] text-[#475569] whitespace-nowrap">
                      {bill.referredDoctor} ({bill.referredDept})
                    </td>
                    <td className="py-3 px-4 text-[14px] font-semibold text-[#1E293B] text-right tabular-nums whitespace-nowrap">
                      {formatINR(bill.netAmount)}
                    </td>
                    <td className="py-3 px-4 text-[13px] text-[#475569] whitespace-nowrap">
                      {bill.paymentMode}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusLabel status={bill.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Open lab report for bill ${bill.billNo}`}
                          title="Open / Generate Lab Report"
                          onClick={() => createReportFromBill(bill.id)}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#0F766E] hover:bg-[#CCFBF1]/70 transition-colors cursor-pointer"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit bill ${bill.billNo}`}
                          title="Edit Bill"
                          onClick={() => openEditBill(bill.id)}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#0C4A6E] hover:bg-[#E0F2FE] transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Print bill ${bill.billNo}`}
                          title="Print Receipt"
                          onClick={() => openReceipt(bill.id)}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0C4A6E] transition-colors cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete bill ${bill.billNo}`}
                          title="Delete Bill"
                          onClick={() => deleteBill(bill.id)}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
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
    </main>
  );
};
