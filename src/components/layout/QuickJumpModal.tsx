import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, FileText, FlaskConical, Receipt, Search, X } from 'lucide-react';
import { useLabSuite } from '../../context/LabSuiteContext';
import { useNavSections } from './Sidebar';

interface QuickJumpModalProps {
  open: boolean;
  onClose: () => void;
}

export const QuickJumpModal: React.FC<QuickJumpModalProps> = ({ open, onClose }) => {
  const { navigate, bills, tests, labReports, openReceipt, openLabReport, createReportForTests } = useLabSuite();
  const sections = useNavSections();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      const timer = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(timer);
    }
  }, [open]);

  const allNavItems = useMemo(() => sections.flatMap((s) => s.items), [sections]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages = allNavItems.filter(
      (item) =>
        !q ||
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q)
    );
    const matchingBills = q
      ? bills
          .filter(
            (b) =>
              b.billNo.toLowerCase().includes(q) ||
              b.patientName.toLowerCase().includes(q) ||
              b.uhid.toLowerCase().includes(q)
          )
          .slice(0, 4)
      : bills.slice(0, 3);
    const matchingTests = q
      ? tests
          .filter((t) => t.name.toLowerCase().includes(q) || t.code.toLowerCase().includes(q))
          .slice(0, 4)
      : [];
    const matchingReports = q
      ? labReports
          .filter(
            (r) =>
              r.reportNo.toLowerCase().includes(q) ||
              r.patientName.toLowerCase().includes(q) ||
              r.uhid.toLowerCase().includes(q)
          )
          .slice(0, 4)
      : [];
    return {
      pages: q ? pages.slice(0, 6) : pages.slice(0, 8),
      bills: matchingBills,
      tests: matchingTests,
      reports: matchingReports,
    };
  }, [query, allNavItems, bills, tests, labReports]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[2px] flex items-start justify-center pt-[10vh] p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, patients, bills, reports, or lab tests..."
            className="flex-1 text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none bg-transparent"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3 web-scroll">
          {results.pages.length > 0 && (
            <div>
              <p className="px-3 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Pages
              </p>
              {results.pages.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    navigate(item.route, item.tabHint ?? null);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left hover:bg-slate-50 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-slate-400 group-hover:text-[#0D9488] shrink-0">{item.icon}</span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-slate-800 truncate">{item.label}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {item.section} · {item.description}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {results.reports.length > 0 && (
            <div>
              <p className="px-3 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Lab Reports
              </p>
              {results.reports.map((report) => (
                <button
                  key={report.id}
                  type="button"
                  onClick={() => {
                    openLabReport(report.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-[#0D9488] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-slate-800 truncate">{report.patientName}</p>
                      <p className="text-[11px] text-slate-400 font-mono truncate">
                        {report.reportNo} · {report.status}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] text-[#0C4A6E] font-medium shrink-0">Open Report</span>
                </button>
              ))}
            </div>
          )}

          {results.bills.length > 0 && (
            <div>
              <p className="px-3 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Recent Bills
              </p>
              {results.bills.map((bill) => (
                <button
                  key={bill.id}
                  type="button"
                  onClick={() => {
                    openReceipt(bill.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Receipt className="w-4 h-4 text-[#0C4A6E] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-slate-800 truncate">{bill.patientName}</p>
                      <p className="text-[11px] text-slate-400 font-mono truncate">
                        {bill.billNo} · {bill.visitType} · {bill.status}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] text-[#0C4A6E] font-medium shrink-0">Receipt</span>
                </button>
              ))}
            </div>
          )}

          {results.tests.length > 0 && (
            <div>
              <p className="px-3 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Lab Tests
              </p>
              {results.tests.map((test) => (
                <button
                  key={test.id}
                  type="button"
                  onClick={() => {
                    createReportForTests({
                      patientName: 'Walk-in Patient',
                      uhid: '',
                      age: 35,
                      sex: 'Male',
                      referredDoctor: 'Dr. K. Raghavan',
                      testIds: [test.id],
                    });
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FlaskConical className="w-4 h-4 text-[#0F766E] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-slate-800 truncate">{test.name}</p>
                      <p className="text-[11px] text-slate-400 font-mono truncate">
                        {test.code} · {test.section}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] text-[#0F766E] font-medium shrink-0">New Report</span>
                </button>
              ))}
            </div>
          )}

          {results.pages.length === 0 &&
            results.bills.length === 0 &&
            results.tests.length === 0 &&
            results.reports.length === 0 && (
              <p className="text-center text-[13px] text-slate-400 py-8">
                No matching pages, bills, reports, or tests found.
              </p>
            )}
        </div>

        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
          <span>Click any result to jump straight there</span>
          <span className="font-mono">ESC to close</span>
        </div>
      </div>
    </div>
  );
};
