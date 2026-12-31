import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { LabSuiteProvider, useLabSuite } from './context/LabSuiteContext';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { QuickJumpModal } from './components/layout/QuickJumpModal';
import { ToastBanner } from './components/ui/CommonUI';
import { DashboardPage } from './pages/DashboardPage';
import { NewLabBillPage } from './pages/NewLabBillPage';
import { OverviewPage } from './pages/OverviewPage';
import { PrintReceiptPage } from './pages/PrintReceiptPage';
import { LabReportsPage } from './pages/LabReportsPage';
import { QCEntryPage } from './pages/QCEntryPage';
import { UserProfilesPage } from './pages/UserProfilesPage';
import { InventoryPage } from './pages/InventoryPage';
import { AccountsPage } from './pages/AccountsPage';
import { BillingDetailReportsPage } from './pages/BillingDetailReportsPage';
import { CollectionReportsPage } from './pages/CollectionReportsPage';
import { InventoryAnalyticsPage } from './pages/InventoryAnalyticsPage';
import { OperationalReportsPage } from './pages/OperationalReportsPage';
import { MastersPage } from './pages/MastersPage';
import { AdminPage } from './pages/AdminPage';

import { LoginPage } from './pages/LoginPage';

const LabSuiteShell: React.FC = () => {
  const { activeRoute, hospitalProfile, currentUser, authSession, signOutSession } = useLabSuite();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  useEffect(() => {
    if (!authSession) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authSession]);

  if (!authSession) {
    return (
      <>
        <LoginPage />
        <ToastBanner />
      </>
    );
  }

  const renderPage = () => {
    switch (activeRoute) {
      case 'dashboard':
        return <DashboardPage />;
      case 'new-bill':
        return <NewLabBillPage />;
      case 'overview':
        return <OverviewPage />;
      case 'print-receipt':
        return <PrintReceiptPage />;
      case 'lab-reports':
        return <LabReportsPage />;
      case 'qc-entry':
        return <QCEntryPage />;
      case 'user-profiles':
        return <UserProfilesPage />;
      case 'inventory':
        return <InventoryPage />;
      case 'accounts':
        return <AccountsPage />;
      case 'billing-detail':
        return <BillingDetailReportsPage />;
      case 'collection-reports':
        return <CollectionReportsPage />;
      case 'inventory-analytics':
        return <InventoryAnalyticsPage />;
      case 'operational-reports':
        return <OperationalReportsPage />;
      case 'masters':
        return <MastersPage />;
      case 'admin':
        return <AdminPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#1E293B]">
      {/* Left Responsive Web Sidebar */}
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenSupport={() => setSupportOpen(true)}
        onOpenLogout={() => setLogoutOpen(true)}
      />

      {/* Fluid Right Content Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <TopHeader
          onOpenMobile={() => setMobileMenuOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
        />

        <div className="flex-1 min-w-0 flex flex-col">{renderPage()}</div>

        <footer className="no-print border-t border-slate-200/80 bg-white mt-auto">
          <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-500">
            <span>
              {hospitalProfile.name} · {hospitalProfile.tagline}
            </span>
            <span className="font-mono text-slate-400">NABL · {hospitalProfile.nablCertNo}</span>
          </div>
        </footer>
      </div>

      {/* Global Quick Search Modal (Ctrl/Cmd + K) */}
      <QuickJumpModal open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Support Dialog */}
      {supportOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E0F2FE] text-[#0C4A6E] flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-[16px] font-semibold text-slate-900">Hospital IT &amp; Lab Support</h2>
                  <p className="text-[12px] text-slate-500">24x7 diagnostic suite helpdesk</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSupportOpen(false)}
                aria-label="Close support dialog"
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-[13px] border-t border-b border-slate-100 py-4">
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Facility</span>
                <span className="font-medium text-slate-900 text-right">{hospitalProfile.name}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Helpdesk Phone</span>
                <span className="font-mono text-[#0C4A6E] tabular-nums">{hospitalProfile.phone}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Email</span>
                <span className="font-mono text-slate-800">{hospitalProfile.email}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">NABL Certificate</span>
                <span className="font-mono text-emerald-700">{hospitalProfile.nablCertNo}</span>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setSupportOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-medium hover:bg-[#0F766E] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sign Out Dialog */}
      {logoutOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-sm w-full p-6">
            <h2 className="text-[16px] font-semibold text-slate-900 mb-1">Sign out of Lab Suite?</h2>
            <p className="text-[13px] text-slate-600 mb-5">
              All saved lab reports, bills, and master data are kept safe. You are signed in as{' '}
              <span className="font-mono text-[#0C4A6E]">{currentUser}</span> ({authSession.role}).
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLogoutOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-[13px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoutOpen(false);
                  void signOutSession();
                }}
                className="px-4 py-2 rounded-lg bg-[#BE123C] text-white text-[13px] font-medium hover:bg-[#9F1239] cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastBanner />
    </div>
  );
};

export default function App() {
  return (
    <LabSuiteProvider>
      <LabSuiteShell />
    </LabSuiteProvider>
  );
}
