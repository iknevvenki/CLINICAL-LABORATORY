import React from 'react';
import {
  BarChart3,
  Building2,
  ClipboardCheck,
  Database,
  FileBarChart2,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Phone,
  Printer,
  Receipt,
  Settings,
  ShieldCheck,
  UserCircle2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useLabSuite } from '../../context/LabSuiteContext';
import type { RouteId } from '../../types/lab';

export interface NavEntry {
  id: string;
  label: string;
  route: RouteId;
  tabHint?: string | null;
  icon: React.ReactNode;
  section: string;
  description: string;
  badgeCount?: number;
}

export interface NavSection {
  title: string;
  items: NavEntry[];
}

export const ROUTE_META: Record<RouteId, { title: string; section: string }> = {
  dashboard: { title: 'Dashboard', section: 'Workspace' },
  'new-bill': { title: 'New Lab Bill', section: 'Workspace' },
  overview: { title: 'Billing Overview', section: 'Workspace' },
  'lab-reports': { title: 'Lab Reports', section: 'Clinical & Lab' },
  'qc-entry': { title: 'QC Entry & Summary', section: 'Clinical & Lab' },
  'print-receipt': { title: 'Print Receipt', section: 'Clinical & Lab' },
  inventory: { title: 'Lab Inventory', section: 'Operations' },
  accounts: { title: 'Accounts & Finance', section: 'Operations' },
  'billing-detail': { title: 'Billing Detail Reports', section: 'Analytics' },
  'collection-reports': { title: 'Collection Reports', section: 'Analytics' },
  'inventory-analytics': { title: 'Inventory & GST Reports', section: 'Analytics' },
  'operational-reports': { title: 'Regulatory Reports', section: 'Analytics' },
  masters: { title: 'Masters', section: 'Configuration' },
  'user-profiles': { title: 'User Login Profiles', section: 'Configuration' },
  admin: { title: 'Admin & Settings', section: 'Configuration' },
};

export function useNavSections(): NavSection[] {
  const { overdueQCAlerts, localAccounts } = useLabSuite();
  const pendingUsersCount = localAccounts.filter((a) => a.status === 'Pending').length;
  return [
    {
      title: 'Workspace',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard',
          route: 'dashboard',
          icon: <LayoutDashboard className="w-[18px] h-[18px]" />,
          section: 'Workspace',
          description: 'KPIs, cashflow & recent bills',
        },
        {
          id: 'new-bill',
          label: 'New Lab Bill',
          route: 'new-bill',
          icon: <Receipt className="w-[18px] h-[18px]" />,
          section: 'Workspace',
          description: 'OP, IP & walk-in test billing',
        },
        {
          id: 'overview',
          label: 'Billing Overview',
          route: 'overview',
          icon: <FileSpreadsheet className="w-[18px] h-[18px]" />,
          section: 'Workspace',
          description: 'Shift ledger & stock watchlist',
        },
      ],
    },
    {
      title: 'Clinical & Lab',
      items: [
        {
          id: 'lab-reports',
          label: 'Lab Reports',
          route: 'lab-reports',
          tabHint: null,
          icon: <FileText className="w-[18px] h-[18px]" />,
          section: 'Clinical & Lab',
          description: 'Results entry, verify & print',
        },
        {
          id: 'report-builder',
          label: 'Report Page Builder',
          route: 'lab-reports',
          tabHint: 'builder',
          icon: <FilePlus2 className="w-[18px] h-[18px]" />,
          section: 'Clinical & Lab',
          description: 'Create or edit test report pages',
        },
        {
          id: 'report-templates',
          label: 'Test Templates',
          route: 'lab-reports',
          tabHint: 'templates',
          icon: <FlaskConical className="w-[18px] h-[18px]" />,
          section: 'Clinical & Lab',
          description: 'Indian-guideline report formats',
        },
        {
          id: 'qc-entry',
          label: 'QC Entry',
          route: 'qc-entry',
          tabHint: null,
          icon: <ClipboardCheck className="w-[18px] h-[18px]" />,
          section: 'Clinical & Lab',
          description: 'Daily IQC, import & Levey-Jennings',
          badgeCount: overdueQCAlerts.length,
        },
        {
          id: 'print-receipt',
          label: 'Print Receipt',
          route: 'print-receipt',
          icon: <Printer className="w-[18px] h-[18px]" />,
          section: 'Clinical & Lab',
          description: 'Clinical invoice letterhead',
        },
      ],
    },
    {
      title: 'Operations',
      items: [
        {
          id: 'inventory',
          label: 'Lab Inventory',
          route: 'inventory',
          icon: <Package className="w-[18px] h-[18px]" />,
          section: 'Operations',
          description: 'Reagent stock, POs & GRNs',
        },
        {
          id: 'accounts',
          label: 'Accounts & Finance',
          route: 'accounts',
          icon: <Wallet className="w-[18px] h-[18px]" />,
          section: 'Operations',
          description: 'Receivables, vouchers & IP credit',
        },
      ],
    },
    {
      title: 'Analytics',
      items: [
        {
          id: 'billing-detail',
          label: 'Billing Details',
          route: 'billing-detail',
          icon: <FileBarChart2 className="w-[18px] h-[18px]" />,
          section: 'Analytics',
          description: 'Line-item OP, IP & Lab registers',
        },
        {
          id: 'collection-reports',
          label: 'Collections',
          route: 'collection-reports',
          icon: <BarChart3 className="w-[18px] h-[18px]" />,
          section: 'Analytics',
          description: 'Mode, user & doctor wise summary',
        },
        {
          id: 'inventory-analytics',
          label: 'Inventory & GST',
          route: 'inventory-analytics',
          icon: <ShieldCheck className="w-[18px] h-[18px]" />,
          section: 'Analytics',
          description: 'GSTR-1/2, margins & valuation',
        },
        {
          id: 'operational-reports',
          label: 'Regulatory Reports',
          route: 'operational-reports',
          icon: <FileText className="w-[18px] h-[18px]" />,
          section: 'Analytics',
          description: 'Form 25, Part D & IP lists',
        },
      ],
    },
    {
      title: 'Configuration',
      items: [
        {
          id: 'masters',
          label: 'Masters',
          route: 'masters',
          icon: <Database className="w-[18px] h-[18px]" />,
          section: 'Configuration',
          description: 'Tests, reagents, doctors & vendors',
        },
        {
          id: 'user-profiles',
          label: 'User Access & Sheets',
          route: 'user-profiles',
          icon: <Users className="w-[18px] h-[18px]" />,
          section: 'Configuration',
          description: 'Developer approvals & Google Sheets',
          badgeCount: pendingUsersCount,
        },
        {
          id: 'admin',
          label: 'Admin & Settings',
          route: 'admin',
          icon: <Settings className="w-[18px] h-[18px]" />,
          section: 'Configuration',
          description: 'Roles, hospital profile & backups',
        },
      ],
    },
  ];
}

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenSupport: () => void;
  onOpenLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenSupport,
  onOpenLogout,
}) => {
  const { activeRoute, activeTabHint, currentUser, authSession, navigate } = useLabSuite();
  const sections = useNavSections();

  const isItemActive = (item: NavEntry) => {
    if (activeRoute !== item.route) return false;
    if (item.route === 'lab-reports') {
      if (item.tabHint === 'builder') return activeTabHint === 'builder';
      if (item.tabHint === 'templates') return activeTabHint === 'templates';
      return activeTabHint !== 'builder' && activeTabHint !== 'templates';
    }
    return true;
  };

  const handleNavClick = (item: NavEntry) => {
    navigate(item.route, item.tabHint ?? null);
    onCloseMobile();
  };

  const renderContent = (isMobile: boolean) => {
    const isCollapsed = isMobile ? false : collapsed;
    return (
      <div className="flex flex-col h-full bg-white border-r border-slate-200/80 select-none">
        {/* Top Mark & Collapse Control */}
        <div
          className={`h-16 px-4 border-b border-slate-100 flex items-center shrink-0 ${
            isCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              navigate('dashboard');
              onCloseMobile();
            }}
            aria-label="Go to Dashboard"
            className="flex items-center gap-2.5 min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C4A6E] rounded-lg"
          >
            <div className="w-9 h-9 rounded-xl bg-[#0C4A6E] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Building2 className="w-[18px] h-[18px]" />
            </div>
            {!isCollapsed && (
              <span className="text-[15px] font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
                Lab Suite
              </span>
            )}
          </button>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {/* Navigation Sections */}
        <nav
          aria-label="Primary Navigation"
          className="flex-1 overflow-y-auto px-3 py-4 space-y-5 web-scroll"
        >
          {sections.map((section) => (
            <div key={section.title} className="space-y-1">
              {!isCollapsed && (
                <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  {section.title}
                </p>
              )}
              {section.items.map((item) => {
                const active = isItemActive(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item)}
                    title={isCollapsed ? item.label : undefined}
                    className={`w-full flex items-center rounded-lg text-[13px] transition-colors cursor-pointer group ${
                      isCollapsed ? 'justify-center px-0 py-2.5' : 'justify-between gap-2.5 px-3 py-2'
                    } ${
                      active
                        ? 'bg-[#F0F9FF] text-[#0C4A6E] font-semibold'
                        : 'text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`shrink-0 transition-colors ${
                          active ? 'text-[#0D9488]' : 'text-slate-400 group-hover:text-slate-600'
                        }`}
                      >
                        {item.icon}
                      </span>
                      {!isCollapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
                    </span>

                    {!isCollapsed && item.badgeCount !== undefined && item.badgeCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[11px] font-semibold tabular-nums shrink-0">
                        {item.badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer Utility Actions */}
        <div className="border-t border-slate-100 p-3 space-y-1.5 shrink-0">
          {!isMobile && isCollapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="w-full flex items-center justify-center py-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              navigate('user-profiles');
              onCloseMobile();
            }}
            title={isCollapsed ? `Signed in as ${currentUser}` : undefined}
            className={`w-full flex items-center rounded-lg py-2 px-2.5 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer ${
              isCollapsed ? 'justify-center' : 'gap-2.5'
            }`}
          >
            <div className="w-7 h-7 rounded-full bg-[#E0F2FE] text-[#0C4A6E] flex items-center justify-center shrink-0">
              <UserCircle2 className="w-4 h-4" />
            </div>
            {!isCollapsed && (
              <div className="min-w-0 text-left flex-1">
                <p className="text-[12px] font-semibold text-slate-800 truncate">{currentUser}</p>
                <p className="text-[11px] text-slate-400 truncate">{authSession?.role ?? 'Staff'}</p>
              </div>
            )}
          </button>

          <div className={`flex items-center gap-1 ${isCollapsed ? 'flex-col' : ''}`}>
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onOpenSupport();
              }}
              title="Hospital IT & Lab Support"
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg text-[12px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer ${
                isCollapsed ? 'w-9 h-9' : 'flex-1 py-1.5 px-2'
              }`}
            >
              <Phone className="w-3.5 h-3.5 shrink-0" />
              {!isCollapsed && <span className="whitespace-nowrap">Support</span>}
            </button>
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onOpenLogout();
              }}
              title="Sign out"
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg text-[12px] font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer ${
                isCollapsed ? 'w-9 h-9' : 'flex-1 py-1.5 px-2'
              }`}
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              {!isCollapsed && <span className="whitespace-nowrap">Sign out</span>}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`no-print hidden lg:block sticky top-0 h-screen shrink-0 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[72px]' : 'w-[252px]'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] h-full shadow-2xl">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
