import React from 'react';
import { Bell, CalendarClock, Check, Send, Settings2, Trash2 } from 'lucide-react';
import { useLabSuite } from '../../context/LabSuiteContext';

export const SubscriptionNotificationsPanel: React.FC = () => {
  const {
    subscriptionSettings,
    subscriptionNotifications,
    authSession,
    isDeveloperMode,
    sendAllExpiringNotifications,
    acknowledgeSubscriptionNotification,
    deleteSubscriptionNotification,
    navigate,
  } = useLabSuite();

  const visibleNotifications = isDeveloperMode
    ? subscriptionNotifications
    : subscriptionNotifications.filter(
        (n) =>
          n.email.toLowerCase() === (authSession?.email ?? '').toLowerCase() ||
          n.username.toLowerCase() === (authSession?.username ?? '').toLowerCase()
      );

  const unreadCount = visibleNotifications.filter((n) => !n.acknowledged).length;

  return (
    <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
      <div className="p-4 border-b border-[#E2E8F0] bg-[#FFFBEB]/60 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#FEF3C7] text-[#92400E] flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-[15px] font-semibold text-[#1E293B] flex items-center gap-2">
              <span>Subscription Expiry Notifications</span>
              {unreadCount > 0 && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#BE123C] text-white text-[10px] font-bold tabular-nums">
                  {unreadCount} new
                </span>
              )}
            </h2>
            <p className="text-[12px] text-[#627188]">
              Default reminder sent automatically <strong>{subscriptionSettings.defaultWarningDays} days</strong> before subscription expiry
              {subscriptionSettings.autoNotifyEnabled ? ' · Auto-notify ON' : ' · Auto-notify OFF'}.
            </p>
          </div>
        </div>

        {isDeveloperMode && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => sendAllExpiringNotifications()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#92400E] text-[12px] font-semibold hover:bg-[#FDE68A] cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send {subscriptionSettings.defaultWarningDays}-Day Reminders</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('masters', 'User Lock & Subscriptions')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-[#0C4A6E] text-[12px] font-semibold hover:bg-[#F8FAFC] cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>Manage in Masters</span>
            </button>
          </div>
        )}
      </div>

      {visibleNotifications.length === 0 ? (
        <div className="px-5 py-6 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#627188]">
          <span className="inline-flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-[#94A3B8]" />
            <span>
              No subscription expiry alerts right now. Reminders trigger automatically {subscriptionSettings.defaultWarningDays} days before any user&apos;s expiry date.
            </span>
          </span>
        </div>
      ) : (
        <div className="divide-y divide-[#E2E8F0] max-h-72 overflow-y-auto">
          {visibleNotifications.slice(0, 20).map((n) => (
            <div
              key={n.id}
              className={`p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                n.acknowledged ? 'bg-white opacity-75' : 'bg-[#FFFBEB]/25'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      n.severity === 'expired'
                        ? 'bg-[#FFE4E6] text-[#9F1239]'
                        : n.severity === 'critical'
                          ? 'bg-[#FEE2E2] text-[#B91C1C]'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                    }`}
                  >
                    {n.daysRemaining < 0
                      ? 'Expired'
                      : n.daysRemaining === 0
                        ? 'Today'
                        : `${n.daysRemaining}d left`}
                  </span>
                  <span className="text-[13px] font-semibold text-[#1E293B] truncate">{n.fullName}</span>
                  <span className="text-[11px] font-mono text-[#627188]">{n.email}</span>
                  {n.autoSent && (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#E0F2FE] text-[#0C4A6E]">
                      Auto ({subscriptionSettings.defaultWarningDays}d rule)
                    </span>
                  )}
                </div>
                <p className="text-[12px] text-[#475569] mt-1">{n.message}</p>
                <p className="text-[10px] font-mono text-[#64748B] mt-0.5">
                  Expiry: {n.expiryDate} · Sent: {n.sentAt}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {!n.acknowledged && (
                  <button
                    type="button"
                    onClick={() => acknowledgeSubscriptionNotification(n.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] border border-[#10B981]/30 text-[#065F46] text-[11px] font-semibold hover:bg-[#D1FAE5] cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    <span>Mark Read</span>
                  </button>
                )}
                {isDeveloperMode && (
                  <button
                    type="button"
                    onClick={() => deleteSubscriptionNotification(n.id)}
                    title="Dismiss notification"
                    className="p-1.5 rounded-lg text-[#627188] hover:bg-[#FFF1F2] hover:text-[#9F1239] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
