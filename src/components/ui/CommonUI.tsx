import React from 'react';
import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { useLabSuite } from '../../context/LabSuiteContext';

export const StatusLabel: React.FC<{
  status: string;
  variant?: 'success' | 'warning' | 'error' | 'primary' | 'secondary' | 'neutral';
}> = ({ status, variant }) => {
  const autoVariant = (): NonNullable<typeof variant> => {
    if (variant) return variant;
    const s = status.toLowerCase();
    if (['paid', 'active', 'in stock', 'verified', 'received', 'approved'].includes(s)) return 'success';
    if (['pending', 'partial', 'low stock', 'in process', 'open', 'draft'].includes(s)) return 'warning';
    if (['overdue', 'expiring soon', 'out of stock', 'cancelled', 'inactive'].includes(s)) return 'error';
    if (s === 'op' || s === 'receivable') return 'primary';
    if (s === 'ip' || s === 'ip credit') return 'secondary';
    return 'neutral';
  };

  const styles: Record<NonNullable<typeof variant>, string> = {
    success: 'bg-[#ECFDF5] text-[#065F46]',
    warning: 'bg-[#FFFBEB] text-[#92400E]',
    error: 'bg-[#FFF1F2] text-[#9F1239]',
    primary: 'bg-[#E0F2FE] text-[#0C4A6E]',
    secondary: 'bg-[#CCFBF1] text-[#115E59]',
    neutral: 'bg-[#F1F5F9] text-[#475569]',
  };

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap ${styles[autoVariant()]}`}>
      {status}
    </span>
  );
};

export const VisitBadge: React.FC<{ type: string }> = ({ type }) => {
  const map: Record<string, string> = {
    OP: 'bg-[#E0F2FE] text-[#0C4A6E]',
    IP: 'bg-[#CCFBF1] text-[#115E59]',
    Lab: 'bg-slate-100 text-slate-700',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap ${map[type] ?? map.Lab}`}>
      {type}
    </span>
  );
};

export const KpiCard: React.FC<{
  title: string;
  value: string;
  badgeText?: string;
  badgeVariant?: 'success' | 'warning' | 'error' | 'primary' | 'secondary' | 'neutral';
  subtitle: string;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
}> = ({ title, value, badgeText, badgeVariant = 'primary', subtitle, icon, iconBg, iconColor }) => (
  <article className="h-full bg-white border border-slate-200/80 rounded-xl p-5 clinical-shadow flex flex-col justify-between gap-2.5 transition-colors hover:border-slate-300/90">
    <header className="flex items-center justify-between gap-2">
      <h2 className="text-[13px] font-medium text-slate-500">{title}</h2>
      <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${iconBg} ${iconColor}`}>
        {icon}
      </span>
    </header>
    <div className="flex items-center justify-between gap-2 min-w-0">
      <p className="text-[24px] font-bold tracking-tight text-slate-900 tabular-nums whitespace-nowrap">{value}</p>
      {badgeText && <StatusLabel status={badgeText} variant={badgeVariant} />}
    </div>
    <p className="text-[12px] text-slate-500 tabular-nums">{subtitle}</p>
  </article>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'max-w-lg', children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className={`bg-white border border-slate-200 rounded-2xl shadow-xl w-full ${maxWidth} overflow-hidden my-auto`}>
        <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="text-[13px] text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto web-scroll">{children}</div>
      </div>
    </div>
  );
};

export const PageTabs: React.FC<{
  tabs: string[];
  activeTab: string;
  onChange: (tab: string) => void;
}> = ({ tabs, activeTab, onChange }) => (
  <div role="tablist" className="flex items-center gap-1 overflow-x-auto border-b border-slate-200/80 web-scroll">
    {tabs.map((tab) => {
      const selected = tab === activeTab;
      return (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={selected}
          onClick={() => onChange(tab)}
          className={`px-3.5 py-2.5 text-[13px] border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            selected
              ? 'border-[#0D9488] text-[#0C4A6E] font-semibold'
              : 'border-transparent text-slate-500 font-medium hover:text-slate-800 hover:border-slate-300'
          }`}
        >
          {tab}
        </button>
      );
    })}
  </div>
);

export const ToastBanner: React.FC = () => {
  const { toast, clearToast } = useLabSuite();
  if (!toast) return null;
  const styles = {
    success: 'bg-[#065F46] text-white border-[#047857]',
    info: 'bg-[#0C4A6E] text-white border-[#0C4A6E]',
    error: 'bg-[#9F1239] text-white border-[#BE123C]',
  };
  const icon =
    toast.type === 'success' ? (
      <CheckCircle2 className="w-4 h-4 shrink-0" />
    ) : toast.type === 'error' ? (
      <AlertCircle className="w-4 h-4 shrink-0" />
    ) : (
      <Info className="w-4 h-4 shrink-0" />
    );

  return (
    <div className="no-print fixed bottom-5 right-5 z-50">
      <div className={`flex items-center gap-2.5 px-4 py-3 rounded-lg border clinical-shadow text-[13px] font-medium ${styles[toast.type]}`}>
        {icon}
        <span>{toast.message}</span>
        <button type="button" onClick={clearToast} className="ml-2 opacity-80 hover:opacity-100 cursor-pointer">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{ title: string; description: string; actionLabel?: string; onAction?: () => void }> = ({
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="py-12 px-4 text-center flex flex-col items-center justify-center gap-2">
    <p className="text-[15px] font-semibold text-[#1E293B]">{title}</p>
    <p className="text-[13px] text-[#627188] max-w-sm">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-2 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-medium hover:bg-[#0C4A6E] transition-colors cursor-pointer"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
