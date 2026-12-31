import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  Lock,
  Save,
  Send,
  ShieldAlert,
  Unlock,
  Users,
} from 'lucide-react';
import { addDaysIso, daysUntilExpiry, useLabSuite } from '../../context/LabSuiteContext';
import { KpiCard, Modal, StatusLabel } from '../ui/CommonUI';

interface UnifiedUserRow {
  userId: string;
  username: string;
  fullName: string;
  email: string;
  role: string;
  department: string;
  source: 'Local' | 'Sheet';
  locked: boolean;
  lockReason: string;
  subscriptionEndDate: string;
  lastNotifiedAt?: string;
}

interface UserLockSubscriptionTabProps {
  search: string;
}

export const UserLockSubscriptionTab: React.FC<UserLockSubscriptionTabProps> = ({ search }) => {
  const {
    localAccounts,
    staffUsers,
    subscriptionSettings,
    subscriptionNotifications,
    isDeveloperStrict,
    updateSubscriptionSettings,
    toggleUserLock,
    enforceAutoLockNow,
    updateUserSubscription,
    sendSubscriptionNotification,
    sendAllExpiringNotifications,
    navigate,
  } = useLabSuite();

  const [warningDaysInput, setWarningDaysInput] = useState(String(subscriptionSettings.defaultWarningDays));
  const [autoNotify, setAutoNotify] = useState(subscriptionSettings.autoNotifyEnabled);
  const [autoLockOnExpiry, setAutoLockOnExpiry] = useState(subscriptionSettings.autoLockOnExpiry);

  // Lock reason modal state
  const [lockTarget, setLockTarget] = useState<UnifiedUserRow | null>(null);
  const [lockReason, setLockReason] = useState('');

  useEffect(() => {
    setWarningDaysInput(String(subscriptionSettings.defaultWarningDays));
    setAutoNotify(subscriptionSettings.autoNotifyEnabled);
    setAutoLockOnExpiry(subscriptionSettings.autoLockOnExpiry);
  }, [subscriptionSettings]);

  const users = useMemo<UnifiedUserRow[]>(() => {
    const byEmail = new Map<string, UnifiedUserRow>();
    localAccounts.forEach((a) => {
      byEmail.set(a.email.toLowerCase(), {
        userId: a.userId,
        username: a.username,
        fullName: a.fullName || a.username,
        email: a.email,
        role: a.role,
        department: a.department,
        source: a.syncedToSheet ? 'Sheet' : 'Local',
        locked: Boolean(a.locked),
        lockReason: a.lockReason ?? '',
        subscriptionEndDate: a.subscriptionEndDate ?? '',
        lastNotifiedAt: a.lastNotifiedAt,
      });
    });
    staffUsers.forEach((u) => {
      const key = u.email.toLowerCase();
      const existing = byEmail.get(key);
      byEmail.set(key, {
        userId: existing?.userId || u.id,
        username: u.username || existing?.username || '',
        fullName: u.fullName || existing?.fullName || u.username,
        email: u.email,
        role: u.role || existing?.role || 'Lab Tech',
        department: u.department || existing?.department || 'General',
        source: existing?.source === 'Local' ? 'Local' : 'Sheet',
        locked: Boolean(u.locked ?? existing?.locked),
        lockReason: u.lockReason || existing?.lockReason || '',
        subscriptionEndDate: u.subscriptionEndDate || existing?.subscriptionEndDate || '',
        lastNotifiedAt: u.lastNotifiedAt || existing?.lastNotifiedAt,
      });
    });
    return Array.from(byEmail.values());
  }, [localAccounts, staffUsers]);

  const warningWindow = subscriptionSettings.defaultWarningDays;
  const lockedCount = users.filter((u) => u.locked).length;
  const expiringSoonCount = users.filter((u) => {
    const d = daysUntilExpiry(u.subscriptionEndDate);
    return d !== null && d >= 0 && d <= warningWindow;
  }).length;
  const expiredCount = users.filter((u) => {
    const d = daysUntilExpiry(u.subscriptionEndDate);
    return d !== null && d < 0;
  }).length;

  const q = search.trim().toLowerCase();
  const filteredUsers = users.filter(
    (u) =>
      !q ||
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
  );

  const handleSavePolicy = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDays = Math.max(1, Math.min(90, Number(warningDaysInput) || 15));
    updateSubscriptionSettings({
      defaultWarningDays: parsedDays,
      autoNotifyEnabled: autoNotify,
      autoLockOnExpiry,
    });
  };

  const handleConfirmLock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lockTarget) return;
    toggleUserLock(lockTarget.userId, true, lockReason);
    setLockTarget(null);
    setLockReason('');
  };

  const unackCount = subscriptionNotifications.filter((n) => !n.acknowledged).length;

  return (
    <div className="flex flex-col gap-5">
      {/* KPI Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="Managed Users"
          value={`${users.length}`}
          badgeText="Local & Sheet"
          badgeVariant="primary"
          subtitle="Active access control directory"
          icon={<Users className="w-4 h-4" />}
          iconBg="bg-[#E0F2FE]"
          iconColor="text-[#0C4A6E]"
        />
        <KpiCard
          title="Locked Accounts"
          value={`${lockedCount}`}
          badgeText={lockedCount > 0 ? 'Restricted' : 'All open'}
          badgeVariant={lockedCount > 0 ? 'error' : 'success'}
          subtitle="Login blocked until unlocked"
          icon={<Lock className="w-4 h-4" />}
          iconBg="bg-[#FFF1F2]"
          iconColor="text-[#9F1239]"
        />
        <KpiCard
          title={`Expiring (≤${warningWindow} Days)`}
          value={`${expiringSoonCount}`}
          badgeText="Reminder window"
          badgeVariant={expiringSoonCount > 0 ? 'warning' : 'neutral'}
          subtitle={`Default notify: ${warningWindow} days before end`}
          icon={<CalendarClock className="w-4 h-4" />}
          iconBg="bg-[#FEF3C7]"
          iconColor="text-[#92400E]"
        />
        <KpiCard
          title="Expired Subscriptions"
          value={`${expiredCount}`}
          badgeText={`${unackCount} unread alert${unackCount === 1 ? '' : 's'}`}
          badgeVariant={expiredCount > 0 ? 'error' : 'success'}
          subtitle="Auto-notify & renewal alerts"
          icon={<ShieldAlert className="w-4 h-4" />}
          iconBg="bg-[#F1F5F9]"
          iconColor="text-[#475569]"
        />
      </section>

      {/* Default Notification Policy Card */}
      <form
        onSubmit={handleSavePolicy}
        className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[#1E293B] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#0F766E]" />
              <span>Default Subscription Expiry Notification Rules</span>
            </h2>
            <p className="text-[12px] text-[#627188]">
              Automatically notify users before their subscription ends (default: 15 days prior) and optionally lock expired accounts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isDeveloperStrict && (
              <button
                type="button"
                onClick={() => enforceAutoLockNow()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FFF1F2] border border-[#FECDD3] text-[#9F1239] text-[12px] font-semibold hover:bg-[#FFE4E6] cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Enforce Auto-Lock Now</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => sendAllExpiringNotifications()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#92400E] text-[12px] font-semibold hover:bg-[#FDE68A] cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Notify All Expiring Soon</span>
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[12px] font-semibold hover:bg-[#0C4A6E] cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Policy</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
            <label className="block text-[12px] font-semibold text-[#1E293B] mb-1">
              Default Reminder Before Expiry (Days)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={90}
                value={warningDaysInput}
                onChange={(e) => setWarningDaysInput(e.target.value)}
                className="w-24 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[13px] font-mono tabular-nums font-semibold"
              />
              <span className="text-[12px] text-[#627188]">days before subscription end</span>
            </div>
            <p className="text-[11px] text-[#627188] mt-1.5">Default is <strong>15 days</strong>.</p>
          </div>

          <label className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={autoNotify}
              onChange={(e) => setAutoNotify(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#0F766E]"
            />
            <div>
              <span className="block text-[12px] font-semibold text-[#1E293B]">Auto-Send Expiry Notifications</span>
              <span className="block text-[11px] text-[#627188] mt-0.5">
                Automatically creates alerts in Users & Notification Centre when a user enters the {warningDaysInput || 15}-day window.
              </span>
            </div>
          </label>

          <label className={`p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-start gap-3 ${isDeveloperStrict ? 'cursor-pointer' : 'opacity-70 cursor-not-allowed'}`}>
            <input
              type="checkbox"
              checked={autoLockOnExpiry}
              disabled={!isDeveloperStrict}
              onChange={(e) => setAutoLockOnExpiry(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#0F766E]"
            />
            <div>
              <span className="block text-[12px] font-semibold text-[#1E293B]">
                Auto-Lock Account on Expiry {isDeveloperStrict ? '(Developer Control)' : '(Developer Only)'}
              </span>
              <span className="block text-[11px] text-[#627188] mt-0.5">
                Automatically locks non-Developer accounts once subscription ends. Only the Developer can unlock them.
              </span>
            </div>
          </label>
        </div>
      </form>

      {/* Users Lock & Subscription Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
        <div className="p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[#1E293B]">User Lock & Subscription Control</h2>
            <p className="text-[12px] text-[#627188]">
              Lock/unlock individual user access, set expiry dates, extend subscriptions, and trigger expiry reminders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('user-profiles')}
            className="text-[12px] font-semibold text-[#0C4A6E] hover:text-[#0F766E] cursor-pointer"
          >
            Open User Profiles & Notifications →
          </button>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2">
            <Users className="w-8 h-8 text-[#94A3B8] mx-auto" />
            <p className="text-[15px] font-semibold text-[#1E293B]">No Users Found Yet</p>
            <p className="text-[13px] text-[#627188]">
              Register staff on the Login page or connect Google Sheets in <strong>User Profiles</strong> to manage locks and subscriptions here.
            </p>
            <button
              type="button"
              onClick={() => navigate('user-profiles')}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer"
            >
              Go to User Profiles
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">User & Role</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Access Lock</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Subscription Expiry Date</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Quick Extend</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Subscription Status</th>
                  <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredUsers.map((u) => {
                  const daysLeft = daysUntilExpiry(u.subscriptionEndDate);
                  const isExpired = daysLeft !== null && daysLeft < 0;
                  const isExpiringSoon = daysLeft !== null && daysLeft >= 0 && daysLeft <= warningWindow;
                  return (
                    <tr key={`${u.source}-${u.userId}`} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4">
                        <p className="text-[13px] font-semibold text-[#1E293B]">{u.fullName}</p>
                        <p className="text-[11px] font-mono text-[#627188]">{u.email}</p>
                        <p className="text-[11px] text-[#475569] mt-0.5">
                          {u.role} · {u.department} · <span className="font-mono text-[#0C4A6E]">{u.source}</span>
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        {u.locked ? (
                          <div className="space-y-1">
                            <StatusLabel status="Locked" variant="error" />
                            {u.lockReason && (
                              <p className="text-[11px] text-[#9F1239] max-w-[180px] truncate" title={u.lockReason}>
                                {u.lockReason}
                              </p>
                            )}
                          </div>
                        ) : (
                          <StatusLabel status="Unlocked" variant="success" />
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="date"
                          value={u.subscriptionEndDate}
                          onChange={(e) => updateUserSubscription(u.userId, e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[12px] font-mono tabular-nums"
                        />
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {[
                            { label: '+30d', days: 30 },
                            { label: '+90d', days: 90 },
                            { label: '+1yr', days: 365 },
                          ].map((opt) => (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => updateUserSubscription(u.userId, addDaysIso(u.subscriptionEndDate, opt.days))}
                              className="px-2 py-1 rounded border border-[#CBD5E1] bg-white text-[11px] font-semibold text-[#0C4A6E] hover:bg-[#E0F2FE] cursor-pointer"
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {daysLeft === null ? (
                          <span className="text-[12px] text-[#627188]">No expiry set</span>
                        ) : isExpired ? (
                          <StatusLabel status={`Expired ${Math.abs(daysLeft)}d ago`} variant="error" />
                        ) : isExpiringSoon ? (
                          <StatusLabel
                            status={daysLeft === 0 ? 'Expires today' : `${daysLeft}d left`}
                            variant="warning"
                          />
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#047857] tabular-nums">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {daysLeft}d remaining
                          </span>
                        )}
                        {u.lastNotifiedAt && (
                          <span className="block text-[10px] text-[#627188] mt-0.5 font-mono">
                            Notified: {u.lastNotifiedAt.slice(0, 16)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => sendSubscriptionNotification(u.userId)}
                            disabled={!u.subscriptionEndDate}
                            title="Send expiry notification to user"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FEF3C7] text-[#92400E] text-[11px] font-semibold hover:bg-[#FDE68A] disabled:opacity-40 cursor-pointer"
                          >
                            <Bell className="w-3.5 h-3.5" />
                            <span>Notify</span>
                          </button>
                          {u.locked ? (
                            isDeveloperStrict ? (
                              <button
                                type="button"
                                onClick={() => toggleUserLock(u.userId, false)}
                                title="Developer permission: Unlock user account"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#ECFDF5] border border-[#10B981]/30 text-[#065F46] text-[11px] font-semibold hover:bg-[#D1FAE5] cursor-pointer"
                              >
                                <Unlock className="w-3.5 h-3.5" />
                                <span>Unlock</span>
                              </button>
                            ) : (
                              <span
                                title="Only the Developer can unlock locked accounts"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F1F5F9] border border-[#CBD5E1] text-[#64748B] text-[11px] font-semibold"
                              >
                                <Lock className="w-3 h-3" />
                                <span>Dev Unlock</span>
                              </span>
                            )
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setLockTarget(u);
                                setLockReason('');
                              }}
                              disabled={u.role === 'Developer'}
                              title={u.role === 'Developer' ? 'Primary Developer account cannot be locked' : 'Lock user account'}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FFF1F2] border border-[#FECDD3] text-[#9F1239] text-[11px] font-semibold hover:bg-[#FFE4E6] disabled:opacity-40 cursor-pointer"
                            >
                              <Lock className="w-3.5 h-3.5" />
                              <span>Lock</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Lock User Modal */}
      <Modal
        open={Boolean(lockTarget)}
        onClose={() => setLockTarget(null)}
        title={`Lock User Account — ${lockTarget?.fullName ?? ''}`}
        subtitle={lockTarget ? `This immediately blocks login access for ${lockTarget.email}.` : undefined}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirmLock} className="space-y-4">
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">
              Lock Reason (shown on Login screen)
            </label>
            <input
              value={lockReason}
              onChange={(e) => setLockReason(e.target.value)}
              placeholder="e.g., Subscription overdue / Administrative hold"
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setLockTarget(null)}
              className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#BE123C] text-white text-[13px] font-semibold hover:bg-[#9F1239] cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Confirm Lock</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
