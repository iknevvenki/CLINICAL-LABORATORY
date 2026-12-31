import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  ChevronRight,
  KeyRound,
  Menu,
  Plus,
  Search,
  ShieldAlert,
  UserCircle2,
} from 'lucide-react';
import { useLabSuite } from '../../context/LabSuiteContext';
import { ROUTE_META } from './Sidebar';
import { ChangePasswordModal } from '../users/ChangePasswordModal';

interface TopHeaderProps {
  onOpenMobile: () => void;
  onOpenSearch: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({ onOpenMobile, onOpenSearch }) => {
  const {
    activeRoute,
    activeTabHint,
    currentUser,
    authSession,
    isDeveloperMode,
    overdueQCAlerts,
    subscriptionNotifications,
    navigate,
    openQCForAnalyzer,
  } = useLabSuite();
  const [notifOpen, setNotifOpen] = useState(false);
  const [changePwdOpen, setChangePwdOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const visibleSubNotifs = subscriptionNotifications.filter(
    (n) =>
      !n.acknowledged &&
      (isDeveloperMode ||
        n.email.toLowerCase() === (authSession?.email ?? '').toLowerCase() ||
        n.username.toLowerCase() === (authSession?.username ?? '').toLowerCase())
  );
  const totalAlertCount = overdueQCAlerts.length + visibleSubNotifs.length;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const meta = ROUTE_META[activeRoute] ?? { title: 'Dashboard', section: 'Workspace' };
  const subLabel =
    activeRoute === 'lab-reports' && activeTabHint === 'builder'
      ? 'Report Page Builder'
      : activeRoute === 'lab-reports' && activeTabHint === 'templates'
        ? 'Test Templates'
        : meta.title;

  return (
    <header className="no-print sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      {/* Left: Mobile drawer trigger + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Open navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] min-w-0">
          <span className="hidden sm:inline text-slate-400 font-medium whitespace-nowrap">
            {meta.section}
          </span>
          <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-slate-300 shrink-0" />
          <span className="font-semibold text-slate-900 truncate whitespace-nowrap">
            {subLabel}
          </span>
        </nav>
      </div>

      {/* Right: Quick Search + Alerts + User + Primary CTA */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex items-center gap-2 h-9 px-3 rounded-lg bg-slate-50 border border-slate-200/90 text-[12px] text-slate-500 hover:bg-white hover:border-slate-300 hover:text-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="hidden md:inline">Quick search...</span>
          <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono text-slate-400">
            Ctrl K
          </kbd>
        </button>

        {/* Notification Centre Bell (QC + Subscription Expiry) */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            aria-label="Notification Centre"
            onClick={() => setNotifOpen((v) => !v)}
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200/90 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
          >
            <Bell className="w-4 h-4" />
            {totalAlertCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {totalAlertCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-xl py-2 z-50 text-slate-900">
              <div className="px-3.5 py-2 border-b border-slate-100 flex items-center justify-between">
                <span className="text-[13px] font-semibold">Notification Centre</span>
                <span className="text-[11px] font-semibold text-rose-700 tabular-nums">
                  {totalAlertCount} alert{totalAlertCount === 1 ? '' : 's'}
                </span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {totalAlertCount === 0 ? (
                  <p className="px-4 py-6 text-center text-[12px] text-slate-500">
                    All QC runs and user subscriptions are up to date.
                  </p>
                ) : (
                  <>
                    {visibleSubNotifs.slice(0, 4).map((sn) => (
                      <button
                        key={sn.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('user-profiles');
                        }}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 flex items-start gap-2.5 cursor-pointer"
                      >
                        <span
                          className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                            sn.severity === 'expired'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[12px] font-semibold text-slate-800 truncate">
                            {sn.daysRemaining < 0 ? 'Subscription Expired' : `Subscription Ending (${sn.daysRemaining}d)`} — {sn.fullName}
                          </p>
                          <p className="text-[11px] text-slate-500 line-clamp-2">{sn.message}</p>
                        </div>
                      </button>
                    ))}
                    {overdueQCAlerts.slice(0, 4).map((alert) => (
                      <button
                        key={alert.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          if (alert.type === 'overdue') {
                            openQCForAnalyzer(alert.department, alert.analyzer);
                          } else {
                            navigate('qc-entry', 'notifications');
                          }
                        }}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 flex items-start gap-2.5 cursor-pointer"
                      >
                        <span
                          className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                            alert.severity === 'critical'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {alert.type === 'overdue' ? (
                            <ShieldAlert className="w-3.5 h-3.5" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[12px] font-semibold text-slate-800 truncate">{alert.title}</p>
                          <p className="text-[11px] text-slate-500 line-clamp-2">{alert.message}</p>
                        </div>
                      </button>
                    ))}
                  </>
                )}
              </div>
              <div className="px-3.5 pt-2 border-t border-slate-100 flex justify-between items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    navigate('user-profiles');
                  }}
                  className="text-[12px] font-semibold text-[#92400E] hover:text-[#78350F] cursor-pointer"
                >
                  User Alerts →
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    navigate('qc-entry', 'notifications');
                  }}
                  className="text-[12px] font-semibold text-[#0C4A6E] hover:text-[#0F766E] cursor-pointer"
                >
                  QC Alerts →
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setChangePwdOpen(true)}
          title="Change your password"
          aria-label="Change Password"
          className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200/90 bg-white text-slate-600 hover:bg-slate-50 hover:text-[#0C4A6E] transition-colors cursor-pointer shrink-0"
        >
          <KeyRound className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => navigate('user-profiles')}
          title="User Access & Profiles"
          className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border border-slate-200/90 bg-white hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
        >
          <UserCircle2 className="w-4 h-4 text-[#0C4A6E]" />
          <span className="font-mono text-[12px] text-slate-700 whitespace-nowrap">{currentUser}</span>
        </button>

        {activeRoute !== 'new-bill' && (
          <button
            type="button"
            onClick={() => navigate('new-bill')}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0F766E] text-white text-[12px] font-semibold hover:bg-[#0C4A6E] transition-colors shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">New Bill</span>
          </button>
        )}
      </div>

      <ChangePasswordModal open={changePwdOpen} onClose={() => setChangePwdOpen(false)} />
    </header>
  );
};
