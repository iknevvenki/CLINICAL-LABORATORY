import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  initialAccounts,
  initialAuditLogs,
  initialBills,
  initialBillSeries,
  initialDepartments,
  initialDoctors,
  initialHospitalProfile,
  initialInventory,
  initialPurchaseOrders,
  initialRolePermissions,
  initialStaffUsers,
  initialStockMovements,
  initialSuppliers,
  initialTests,
  initialVouchers,
} from '../data/seedData';
import type {
  AccountEntry,
  AuditLog,
  BillSeriesConfig,
  DepartmentMaster,
  DoctorMaster,
  HospitalProfile,
  InventoryItem,
  LabBill,
  LabReport,
  LabTestMaster,
  PurchaseOrder,
  QCAlertItem,
  QCCorrectionEntry,
  QCRunEntry,
  QCSettings,
  RolePermission,
  RouteId,
  StaffUser,
  StockMovement,
  SupplierMaster,
  UserRole,
  VoucherEntry,
} from '../types/lab';
import {
  attachDefaultIndianTemplate,
  buildResultsForTest,
  createInitialLabReports,
} from '../data/indianLabTemplates';
import {
  createInitialQCEntries,
  daysSinceIso,
  evaluateQCStatus,
  initialQCSettings,
} from '../data/qcSeedData';
import { nowTimestamp, todayFormatted } from '../utils/format';

const STORAGE_KEY = 'gmh_lab_suite_v26_18_state';

interface PersistedState {
  bills: LabBill[];
  inventory: InventoryItem[];
  purchaseOrders: PurchaseOrder[];
  stockMovements: StockMovement[];
  accounts: AccountEntry[];
  vouchers: VoucherEntry[];
  tests: LabTestMaster[];
  labReports: LabReport[];
  qcEntries: QCRunEntry[];
  qcSettings: QCSettings;
  sheetsSpreadsheetId: string;
  doctors: DoctorMaster[];
  suppliers: SupplierMaster[];
  departments: DepartmentMaster[];
  staffUsers: StaffUser[];
  rolePermissions: RolePermission[];
  hospitalProfile: HospitalProfile;
  billSeries: BillSeriesConfig;
  auditLogs: AuditLog[];
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        bills: parsed.bills?.length ? parsed.bills : initialBills,
        inventory: parsed.inventory?.length
          ? parsed.inventory.map((item) => {
              const seed = initialInventory.find((s) => s.id === item.id || s.code === item.code);
              return {
                ...item,
                testsPerUnit: item.testsPerUnit ?? seed?.testsPerUnit,
                usagePerTest: item.usagePerTest ?? seed?.usagePerTest,
                usageUnit: item.usageUnit ?? seed?.usageUnit,
                linkedTestCode: item.linkedTestCode ?? seed?.linkedTestCode,
              };
            })
          : initialInventory,
        purchaseOrders: parsed.purchaseOrders?.length ? parsed.purchaseOrders : initialPurchaseOrders,
        stockMovements: parsed.stockMovements?.length ? parsed.stockMovements : initialStockMovements,
        accounts: parsed.accounts?.length ? parsed.accounts : initialAccounts,
        vouchers: parsed.vouchers?.length ? parsed.vouchers : initialVouchers,
        tests: (parsed.tests?.length ? parsed.tests : initialTests).map(attachDefaultIndianTemplate),
        labReports: parsed.labReports?.length
          ? parsed.labReports
          : createInitialLabReports((parsed.tests?.length ? parsed.tests : initialTests).map(attachDefaultIndianTemplate)),
        qcEntries: parsed.qcEntries?.length ? parsed.qcEntries : createInitialQCEntries(),
        qcSettings: parsed.qcSettings ?? initialQCSettings,
        sheetsSpreadsheetId: typeof parsed.sheetsSpreadsheetId === 'string' ? parsed.sheetsSpreadsheetId : '',
        doctors: parsed.doctors?.length ? parsed.doctors : initialDoctors,
        suppliers: parsed.suppliers?.length ? parsed.suppliers : initialSuppliers,
        departments: parsed.departments?.length ? parsed.departments : initialDepartments,
        staffUsers: parsed.staffUsers?.length ? parsed.staffUsers : initialStaffUsers,
        rolePermissions: parsed.rolePermissions?.length ? parsed.rolePermissions : initialRolePermissions,
        hospitalProfile: parsed.hospitalProfile ?? initialHospitalProfile,
        billSeries: parsed.billSeries ?? initialBillSeries,
        auditLogs: parsed.auditLogs?.length ? parsed.auditLogs : initialAuditLogs,
      };
    }
  } catch {
    // ignore storage errors
  }
  const enrichedTests = initialTests.map(attachDefaultIndianTemplate);
  return {
    bills: initialBills,
    inventory: initialInventory,
    purchaseOrders: initialPurchaseOrders,
    stockMovements: initialStockMovements,
    accounts: initialAccounts,
    vouchers: initialVouchers,
    tests: enrichedTests,
    labReports: createInitialLabReports(enrichedTests),
    qcEntries: createInitialQCEntries(),
    qcSettings: initialQCSettings,
    sheetsSpreadsheetId: '',
    doctors: initialDoctors,
    suppliers: initialSuppliers,
    departments: initialDepartments,
    staffUsers: initialStaffUsers,
    rolePermissions: initialRolePermissions,
    hospitalProfile: initialHospitalProfile,
    billSeries: initialBillSeries,
    auditLogs: initialAuditLogs,
  };
}

interface LabSuiteContextValue extends PersistedState {
  activeRoute: RouteId;
  activeTabHint: string | null;
  selectedBillId: string;
  selectedReportId: string;
  currentUser: string;
  setCurrentUser: (username: string) => void;
  overdueQCAlerts: QCAlertItem[];
  qcPrefill: { department: string; analyzer: string } | null;
  clearQcPrefill: () => void;
  openQCForAnalyzer: (department: string, analyzer: string) => void;
  saveQCEntry: (entry: Omit<QCRunEntry, 'id' | 'zScore' | 'rule' | 'status'>) => QCRunEntry;
  bulkSaveQCEntries: (entries: Array<Omit<QCRunEntry, 'id' | 'zScore' | 'rule' | 'status'>>, sourceName?: string) => QCRunEntry[];
  recordQCCorrection: (qcId: string, correction: QCCorrectionEntry) => void;
  deleteQCEntry: (qcId: string) => void;
  updateQCSettings: (settings: QCSettings) => void;
  setSheetsSpreadsheetId: (id: string) => void;
  toast: { message: string; type: 'success' | 'info' | 'error' } | null;
  navigate: (route: RouteId, tabHint?: string | null) => void;
  openReceipt: (billId: string) => void;
  openLabReport: (reportId: string) => void;
  saveLabReport: (report: LabReport) => void;
  createReportFromBill: (billId: string) => LabReport | null;
  createReportForTests: (payload: {
    patientName: string;
    uhid?: string;
    age: number;
    sex: 'Male' | 'Female' | 'Other';
    phone?: string;
    referredDoctor?: string;
    referredDept?: string;
    testIds: string[];
  }) => LabReport;
  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
  clearToast: () => void;
  addBill: (bill: Omit<LabBill, 'id' | 'billNo' | 'sampleId' | 'dateTime' | 'isoDate' | 'billedBy'>) => LabBill;
  adjustStock: (itemId: string, delta: number, remarks: string) => void;
  addStockMovement: (movement: Omit<StockMovement, 'id' | 'refNo' | 'date' | 'user'>) => void;
  addPurchaseOrder: (po: Omit<PurchaseOrder, 'id' | 'poNo' | 'date' | 'status'>) => void;
  receivePurchaseOrder: (poId: string) => void;
  recordAccountPayment: (accountId: string, amount: number, paymentMode: string, reference: string) => void;
  addVoucher: (v: Omit<VoucherEntry, 'id' | 'voucherNo' | 'date' | 'createdBy'>) => void;
  saveTest: (test: Omit<LabTestMaster, 'id'> & { id?: string }) => LabTestMaster;
  saveDoctor: (doctor: Omit<DoctorMaster, 'id'> & { id?: string }) => void;
  saveSupplier: (supplier: Omit<SupplierMaster, 'id'> & { id?: string }) => void;
  saveDepartment: (dept: Omit<DepartmentMaster, 'id'> & { id?: string }) => void;
  saveInventoryItem: (item: Omit<InventoryItem, 'id'> & { id?: string }) => void;
  addStaffUser: (user: Omit<StaffUser, 'id' | 'lastActive'>) => void;
  toggleStaffActive: (userId: string) => void;
  toggleRolePermission: (role: UserRole, key: keyof Omit<RolePermission, 'role'>) => void;
  updateHospitalProfile: (profile: HospitalProfile) => void;
  updateBillSeries: (series: BillSeriesConfig) => void;
  resetAllData: () => void;
}

const LabSuiteContext = createContext<LabSuiteContextValue | null>(null);

export const LabSuiteProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [activeRoute, setActiveRoute] = useState<RouteId>('dashboard');
  const [activeTabHint, setActiveTabHint] = useState<string | null>(null);
  const [selectedBillId, setSelectedBillId] = useState<string>(state.bills[0]?.id ?? 'bill-1');
  const [selectedReportId, setSelectedReportId] = useState<string>(state.labReports[0]?.id ?? 'rpt-1');
  const [qcPrefill, setQcPrefill] = useState<{ department: string; analyzer: string } | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);
  const [currentUser, setCurrentUser] = useState<string>('gmhhospital');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  };

  const pushAudit = (prev: PersistedState, module: string, action: string, details: string): AuditLog[] => [
    {
      id: `al-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowTimestamp(),
      user: currentUser,
      module,
      action,
      details,
    },
    ...prev.auditLogs.slice(0, 49),
  ];

  const navigate = (route: RouteId, tabHint: string | null = null) => {
    setActiveRoute(route);
    setActiveTabHint(tabHint);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openReceipt = (billId: string) => {
    setSelectedBillId(billId);
    setActiveRoute('print-receipt');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const addBill: LabSuiteContextValue['addBill'] = (payload) => {
    const billNo = `${state.billSeries.labBillPrefix}${state.billSeries.labBillNextNo}`;
    const sampleId = `${state.billSeries.samplePrefix}${state.billSeries.sampleNextNo}`;
    const newBill: LabBill = {
      ...payload,
      id: `bill-${Date.now()}`,
      billNo,
      sampleId,
      dateTime: nowTimestamp(),
      isoDate: '2026-12-28',
      billedBy: currentUser,
    };
    setState((prev) => {
      const nextAccounts = [...prev.accounts];
      if (newBill.balanceDue > 0 && newBill.status !== 'Draft') {
        nextAccounts.unshift({
          id: `acc-${Date.now()}`,
          docNo: newBill.visitType === 'IP' ? `IPC-${billNo.slice(-6)}` : `REC-${billNo.slice(-6)}`,
          date: todayFormatted(),
          partyName: newBill.patientName + (newBill.wardBed ? ` (${newBill.wardBed})` : ''),
          accountType: newBill.visitType === 'IP' ? 'IP Credit' : 'Receivable',
          total: newBill.netAmount,
          paid: newBill.paidAmount,
          balanceDue: newBill.balanceDue,
          dueDate: '04 Jan 2027',
          status: newBill.paidAmount > 0 ? 'Partial' : 'Pending',
          notes: `Auto-linked from Lab Bill ${billNo}`,
        });
      }
      return {
        ...prev,
        bills: [newBill, ...prev.bills],
        accounts: nextAccounts,
        billSeries: {
          ...prev.billSeries,
          labBillNextNo: prev.billSeries.labBillNextNo + 1,
          sampleNextNo: prev.billSeries.sampleNextNo + 1,
        },
        auditLogs: pushAudit(prev, 'Billing', newBill.status === 'Draft' ? 'Saved Draft Bill' : 'Created Lab Bill', `${billNo} for ${newBill.patientName} (₹${newBill.netAmount.toLocaleString('en-IN')})`),
      };
    });
    setSelectedBillId(newBill.id);
    return newBill;
  };

  const adjustStock = (itemId: string, delta: number, remarks: string) => {
    setState((prev) => {
      const target = prev.inventory.find((i) => i.id === itemId);
      if (!target) return prev;
      const updated = prev.inventory.map((item) =>
        item.id === itemId
          ? {
              ...item,
              adjusted: item.adjusted + delta,
              current: Math.max(0, item.current + delta),
            }
          : item
      );
      const movement: StockMovement = {
        id: `sm-${Date.now()}`,
        refNo: `ADJ-26-${Math.floor(100 + Math.random() * 899)}`,
        date: todayFormatted(),
        type: 'Adjustment',
        itemCode: target.code,
        itemName: target.name,
        batchNo: target.batchNo,
        qty: delta,
        partyOrSection: 'Store Audit',
        unitRate: target.unitValue,
        totalValue: Math.abs(delta) * target.unitValue,
        user: currentUser,
        remarks: remarks || 'Manual stock adjustment',
      };
      return {
        ...prev,
        inventory: updated,
        stockMovements: [movement, ...prev.stockMovements],
        auditLogs: pushAudit(prev, 'Inventory', 'Stock Adjusted', `${target.code} (${delta >= 0 ? '+' : ''}${delta}) — ${remarks || 'Manual adjustment'}`),
      };
    });
    showToast('Stock quantity adjusted and logged.');
  };

  const addStockMovement: LabSuiteContextValue['addStockMovement'] = (payload) => {
    setState((prev) => {
      const prefixMap: Record<StockMovement['type'], string> = {
        'Purchase Entry': 'GRN-26-',
        'Issue / Sales': 'ISS-26-',
        'Purchase Return': 'PRN-26-',
        'Issue Return': 'IRN-26-',
        'Opening Stock': 'OPN-26-',
        Adjustment: 'ADJ-26-',
      };
      const refNo = `${prefixMap[payload.type]}${Math.floor(100 + Math.random() * 899)}`;
      const movement: StockMovement = {
        ...payload,
        id: `sm-${Date.now()}`,
        refNo,
        date: todayFormatted(),
        user: currentUser,
      };
      const updatedInv = prev.inventory.map((item) => {
        if (item.code !== payload.itemCode) return item;
        if (payload.type === 'Purchase Entry') {
          return { ...item, purchased: item.purchased + payload.qty, current: item.current + payload.qty };
        }
        if (payload.type === 'Issue / Sales') {
          return { ...item, issued: item.issued + payload.qty, current: Math.max(0, item.current - payload.qty) };
        }
        if (payload.type === 'Purchase Return') {
          return { ...item, returned: item.returned + payload.qty, current: Math.max(0, item.current - payload.qty) };
        }
        if (payload.type === 'Issue Return') {
          return { ...item, returned: item.returned + payload.qty, current: item.current + payload.qty };
        }
        if (payload.type === 'Opening Stock') {
          return { ...item, opening: item.opening + payload.qty, current: item.current + payload.qty };
        }
        return { ...item, adjusted: item.adjusted + payload.qty, current: Math.max(0, item.current + payload.qty) };
      });
      return {
        ...prev,
        inventory: updatedInv,
        stockMovements: [movement, ...prev.stockMovements],
        auditLogs: pushAudit(prev, 'Inventory', payload.type, `${refNo}: ${payload.itemCode} (${payload.qty})`),
      };
    });
    showToast(`${payload.type} recorded successfully.`);
  };

  const addPurchaseOrder: LabSuiteContextValue['addPurchaseOrder'] = (payload) => {
    setState((prev) => {
      const poNo = `${prev.billSeries.poPrefix}${prev.billSeries.poNextNo}`;
      const po: PurchaseOrder = {
        ...payload,
        id: `po-${Date.now()}`,
        poNo,
        date: todayFormatted(),
        status: 'Open',
      };
      return {
        ...prev,
        purchaseOrders: [po, ...prev.purchaseOrders],
        billSeries: { ...prev.billSeries, poNextNo: prev.billSeries.poNextNo + 1 },
        auditLogs: pushAudit(prev, 'Inventory', 'Purchase Order Created', `${poNo} to ${po.supplier} (${po.itemName} x ${po.qty})`),
      };
    });
    showToast('Purchase Order raised successfully.');
  };

  const receivePurchaseOrder = (poId: string) => {
    setState((prev) => {
      const po = prev.purchaseOrders.find((p) => p.id === poId);
      if (!po || po.status === 'Received') return prev;
      const updatedPOs = prev.purchaseOrders.map((p) => (p.id === poId ? { ...p, status: 'Received' as const } : p));
      const updatedInv = prev.inventory.map((i) =>
        i.code === po.itemCode ? { ...i, purchased: i.purchased + po.qty, current: i.current + po.qty } : i
      );
      const movement: StockMovement = {
        id: `sm-${Date.now()}`,
        refNo: `GRN-26-${Math.floor(450 + Math.random() * 500)}`,
        date: todayFormatted(),
        type: 'Purchase Entry',
        itemCode: po.itemCode,
        itemName: po.itemName,
        batchNo: `LOT-${Math.floor(1000 + Math.random() * 8999)}-R`,
        qty: po.qty,
        partyOrSection: po.supplier,
        unitRate: po.unitRate,
        totalValue: po.totalAmount,
        user: currentUser,
        remarks: `Received against ${po.poNo}`,
      };
      const payable: AccountEntry = {
        id: `acc-${Date.now()}`,
        docNo: `PAY-26-${Math.floor(900 + Math.random() * 99)}`,
        date: todayFormatted(),
        partyName: po.supplier,
        accountType: 'Payable',
        total: po.totalAmount,
        paid: 0,
        balanceDue: po.totalAmount,
        dueDate: '27 Jan 2027',
        status: 'Pending',
        notes: `Supplier GRN from ${po.poNo}`,
      };
      return {
        ...prev,
        purchaseOrders: updatedPOs,
        inventory: updatedInv,
        stockMovements: [movement, ...prev.stockMovements],
        accounts: [payable, ...prev.accounts],
        auditLogs: pushAudit(prev, 'Inventory', 'PO Received (GRN)', `${po.poNo} received — stock updated (+${po.qty})`),
      };
    });
    showToast('Purchase Order received into stock and payable ledger.');
  };

  const recordAccountPayment = (accountId: string, amount: number, paymentMode: string, reference: string) => {
    setState((prev) => {
      const target = prev.accounts.find((a) => a.id === accountId);
      if (!target) return prev;
      const clamped = Math.min(amount, target.balanceDue);
      const updatedAccounts = prev.accounts.map((a) => {
        if (a.id !== accountId) return a;
        const paid = a.paid + clamped;
        const due = Math.max(0, a.total - paid);
        return {
          ...a,
          paid,
          balanceDue: due,
          status: due === 0 ? ('Paid' as const) : ('Partial' as const),
        };
      });
      const voucherNo = `${prev.billSeries.voucherPrefix}${prev.billSeries.voucherNextNo}`;
      const voucher: VoucherEntry = {
        id: `v-${Date.now()}`,
        voucherNo,
        date: todayFormatted(),
        voucherType: target.accountType === 'Payable' ? 'Payment' : 'Receipt',
        partyName: target.partyName,
        paymentMode,
        amount: clamped,
        reference: reference || `REF-${Math.floor(100000 + Math.random() * 899999)}`,
        narration: `Settlement against ${target.docNo}`,
        createdBy: currentUser,
      };
      return {
        ...prev,
        accounts: updatedAccounts,
        vouchers: [voucher, ...prev.vouchers],
        billSeries: { ...prev.billSeries, voucherNextNo: prev.billSeries.voucherNextNo + 1 },
        auditLogs: pushAudit(prev, 'Accounts', `${voucher.voucherType} Posted`, `${voucherNo} for ${target.partyName} (₹${clamped.toLocaleString('en-IN')})`),
      };
    });
    showToast('Settlement posted and voucher generated.');
  };

  const addVoucher: LabSuiteContextValue['addVoucher'] = (payload) => {
    setState((prev) => {
      const voucherNo = `${prev.billSeries.voucherPrefix}${prev.billSeries.voucherNextNo}`;
      const voucher: VoucherEntry = {
        ...payload,
        id: `v-${Date.now()}`,
        voucherNo,
        date: todayFormatted(),
        createdBy: currentUser,
      };
      return {
        ...prev,
        vouchers: [voucher, ...prev.vouchers],
        billSeries: { ...prev.billSeries, voucherNextNo: prev.billSeries.voucherNextNo + 1 },
        auditLogs: pushAudit(prev, 'Accounts', 'Voucher Entry', `${voucherNo} (${payload.voucherType}) — ${payload.partyName}`),
      };
    });
    showToast('Voucher entry posted.');
  };

  const saveTest: LabSuiteContextValue['saveTest'] = (test) => {
    const saved: LabTestMaster = {
      ...test,
      id: test.id && state.tests.some((t) => t.id === test.id) ? test.id : `t-${Date.now()}`,
    } as LabTestMaster;
    setState((prev) => {
      const exists = prev.tests.some((t) => t.id === saved.id);
      const tests = exists
        ? prev.tests.map((t) => (t.id === saved.id ? saved : t))
        : [saved, ...prev.tests];
      return {
        ...prev,
        tests,
        auditLogs: pushAudit(prev, 'Masters', exists ? 'Updated Test Master' : 'Added Test Master', `${saved.code} — ${saved.name}`),
      };
    });
    showToast(`Test ${saved.code} saved to catalog & report templates.`);
    return saved;
  };

  const saveDoctor: LabSuiteContextValue['saveDoctor'] = (doctor) => {
    setState((prev) => {
      const exists = Boolean(doctor.id && prev.doctors.some((d) => d.id === doctor.id));
      const doctors = exists
        ? prev.doctors.map((d) => (d.id === doctor.id ? ({ ...doctor, id: d.id } as DoctorMaster) : d))
        : [{ ...doctor, id: `d-${Date.now()}` }, ...prev.doctors];
      return {
        ...prev,
        doctors,
        auditLogs: pushAudit(prev, 'Masters', exists ? 'Updated Doctor' : 'Added Doctor', `${doctor.name} (${doctor.department})`),
      };
    });
    showToast(`${doctor.name} saved.`);
  };

  const saveSupplier: LabSuiteContextValue['saveSupplier'] = (supplier) => {
    setState((prev) => {
      const exists = Boolean(supplier.id && prev.suppliers.some((s) => s.id === supplier.id));
      const suppliers = exists
        ? prev.suppliers.map((s) => (s.id === supplier.id ? ({ ...supplier, id: s.id } as SupplierMaster) : s))
        : [{ ...supplier, id: `s-${Date.now()}` }, ...prev.suppliers];
      return {
        ...prev,
        suppliers,
        auditLogs: pushAudit(prev, 'Masters', exists ? 'Updated Supplier' : 'Added Supplier', supplier.name),
      };
    });
    showToast(`${supplier.name} saved.`);
  };

  const saveDepartment: LabSuiteContextValue['saveDepartment'] = (dept) => {
    setState((prev) => {
      const exists = Boolean(dept.id && prev.departments.some((d) => d.id === dept.id));
      const departments = exists
        ? prev.departments.map((d) => (d.id === dept.id ? ({ ...dept, id: d.id } as DepartmentMaster) : d))
        : [{ ...dept, id: `dept-${Date.now()}` }, ...prev.departments];
      return {
        ...prev,
        departments,
        auditLogs: pushAudit(prev, 'Masters', exists ? 'Updated Department' : 'Added Department', dept.name),
      };
    });
    showToast(`Department ${dept.name} saved.`);
  };

  const saveInventoryItem: LabSuiteContextValue['saveInventoryItem'] = (item) => {
    setState((prev) => {
      const exists = Boolean(item.id && prev.inventory.some((i) => i.id === item.id));
      const inventory = exists
        ? prev.inventory.map((i) => (i.id === item.id ? ({ ...item, id: i.id } as InventoryItem) : i))
        : [{ ...item, id: `inv-${Date.now()}` }, ...prev.inventory];
      return {
        ...prev,
        inventory,
        auditLogs: pushAudit(prev, 'Masters', exists ? 'Updated Reagent Item' : 'Added Reagent Item', `${item.code} — ${item.name}`),
      };
    });
    showToast(`Item ${item.code} saved.`);
  };

  const addStaffUser: LabSuiteContextValue['addStaffUser'] = (user) => {
    setState((prev) => ({
      ...prev,
      staffUsers: [{ ...user, id: `u-${Date.now()}`, lastActive: 'Just added' }, ...prev.staffUsers],
      auditLogs: pushAudit(prev, 'Admin', 'Added Staff User', `${user.username} (${user.role})`),
    }));
    showToast(`Staff account ${user.username} created.`);
  };

  const toggleStaffActive = (userId: string) => {
    setState((prev) => ({
      ...prev,
      staffUsers: prev.staffUsers.map((u) => (u.id === userId ? { ...u, active: !u.active } : u)),
      auditLogs: pushAudit(prev, 'Admin', 'Toggled User Status', `Updated account status for ID ${userId}`),
    }));
    showToast('User account status updated.');
  };

  const toggleRolePermission = (role: UserRole, key: keyof Omit<RolePermission, 'role'>) => {
    if (role === 'Super Admin' && key === 'admin') return;
    setState((prev) => ({
      ...prev,
      rolePermissions: prev.rolePermissions.map((rp) => (rp.role === role ? { ...rp, [key]: !rp[key] } : rp)),
      auditLogs: pushAudit(prev, 'Admin', 'Updated Role Permission', `${role}: toggled ${key}`),
    }));
  };

  const updateHospitalProfile = (hospitalProfile: HospitalProfile) => {
    setState((prev) => ({
      ...prev,
      hospitalProfile,
      auditLogs: pushAudit(prev, 'Admin', 'Updated Hospital Profile', `${hospitalProfile.name} · GSTIN ${hospitalProfile.gstin}`),
    }));
    showToast('Hospital profile & GSTIN updated.');
  };

  const updateBillSeries = (billSeries: BillSeriesConfig) => {
    setState((prev) => ({
      ...prev,
      billSeries,
      auditLogs: pushAudit(prev, 'Admin', 'Updated Bill Series', `Lab Prefix ${billSeries.labBillPrefix} (next #${billSeries.labBillNextNo})`),
    }));
    showToast('Bill numbering series saved.');
  };

  const openLabReport = (reportId: string) => {
    setSelectedReportId(reportId);
    setActiveRoute('lab-reports');
    setActiveTabHint('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveLabReport = (report: LabReport) => {
    setState((prev) => {
      const exists = prev.labReports.some((r) => r.id === report.id);
      const labReports = exists
        ? prev.labReports.map((r) => (r.id === report.id ? report : r))
        : [report, ...prev.labReports];
      return {
        ...prev,
        labReports,
        auditLogs: pushAudit(
          prev,
          'Lab Reports',
          report.status === 'Verified' ? 'Verified Lab Report' : 'Saved Report Draft',
          `${report.reportNo} for ${report.patientName}`
        ),
      };
    });
    showToast(
      report.status === 'Verified'
        ? `Report ${report.reportNo} verified and ready to print.`
        : `Report ${report.reportNo} saved as draft.`
    );
  };

  const createReportFromBill = (billId: string): LabReport | null => {
    const existing = state.labReports.find((r) => r.billId === billId);
    if (existing) {
      setSelectedReportId(existing.id);
      setActiveRoute('lab-reports');
      setActiveTabHint('editor');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return existing;
    }
    const bill = state.bills.find((b) => b.id === billId);
    if (!bill) return null;
    const sections = bill.items.map((item) => {
      const master =
        state.tests.find((t) => t.id === item.testId || t.code === item.code) ??
        attachDefaultIndianTemplate({
          id: item.testId,
          code: item.code,
          name: item.name,
          section: item.section,
          sampleType: 'Serum / Whole Blood',
          tat: '4 hrs',
          opRate: item.rate,
          ipRate: item.rate,
          gstPercent: 0,
          active: true,
        });
      const enriched = attachDefaultIndianTemplate(master);
      return {
        testCode: enriched.code,
        testName: enriched.name,
        section: enriched.section,
        sampleType: enriched.sampleType,
        results: buildResultsForTest(enriched, bill.sex),
        interpretationNote: enriched.interpretationNote,
      };
    });
    const newReport: LabReport = {
      id: `rpt-${Date.now()}`,
      reportNo: `RPT-${bill.billNo.replace(/\D/g, '').slice(-5) || Math.floor(10000 + Math.random() * 89999)}`,
      billId: bill.id,
      billNo: bill.billNo,
      sampleId: bill.sampleId,
      uhid: bill.uhid,
      patientName: bill.patientName,
      age: bill.age,
      sex: bill.sex,
      phone: bill.phone,
      referredDoctor: bill.referredDoctor,
      referredDept: bill.referredDept,
      sampleCollectedAt: bill.dateTime,
      reportedAt: nowTimestamp(),
      status: 'Pending',
      verifiedBy: 'Dr. S. Padmavathi, MD (Pathology)',
      tests: sections,
      remarks: bill.provisionalNotes ?? '',
    };
    setState((prev) => ({
      ...prev,
      labReports: [newReport, ...prev.labReports],
      auditLogs: pushAudit(prev, 'Lab Reports', 'Generated Report', `${newReport.reportNo} from bill ${bill.billNo}`),
    }));
    setSelectedReportId(newReport.id);
    setActiveRoute('lab-reports');
    setActiveTabHint('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`Report page ${newReport.reportNo} generated from bill ${bill.billNo}.`);
    return newReport;
  };

  const createReportForTests: LabSuiteContextValue['createReportForTests'] = (payload) => {
    const selectedMasters = payload.testIds
      .map((id) => state.tests.find((t) => t.id === id))
      .filter((t): t is LabTestMaster => Boolean(t))
      .map(attachDefaultIndianTemplate);
    const numSuffix = Math.floor(30000 + Math.random() * 60000);
    const newReport: LabReport = {
      id: `rpt-${Date.now()}`,
      reportNo: `RPT-${numSuffix}`,
      billNo: `DRAFT-${numSuffix}`,
      sampleId: `SMP-${numSuffix}`,
      uhid: payload.uhid?.trim() || `UHID-${Math.floor(10500 + Math.random() * 400)}`,
      patientName: payload.patientName.trim() || 'Sample Patient (Template Preview)',
      age: payload.age || 35,
      sex: payload.sex,
      phone: payload.phone?.trim() || '—',
      referredDoctor: payload.referredDoctor?.trim() || 'Self / Walk-in',
      referredDept: payload.referredDept?.trim() || 'Direct Lab',
      sampleCollectedAt: nowTimestamp(),
      reportedAt: nowTimestamp(),
      status: 'Draft',
      verifiedBy: 'Dr. S. Padmavathi, MD (Pathology)',
      tests: selectedMasters.map((m) => ({
        testCode: m.code,
        testName: m.name,
        section: m.section,
        sampleType: m.sampleType,
        results: buildResultsForTest(m, payload.sex),
        interpretationNote: m.interpretationNote,
      })),
      remarks: '',
    };
    setState((prev) => ({
      ...prev,
      labReports: [newReport, ...prev.labReports],
      auditLogs: pushAudit(
        prev,
        'Lab Reports',
        'Created Basic Report',
        `${newReport.reportNo} (${selectedMasters.map((t) => t.code).join(', ')})`
      ),
    }));
    setSelectedReportId(newReport.id);
    setActiveRoute('lab-reports');
    setActiveTabHint('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`Generated ${newReport.reportNo} using Indian guideline templates.`);
    return newReport;
  };

  const overdueQCAlerts = useMemo<QCAlertItem[]>(() => {
    const alerts: QCAlertItem[] = [];
    const { overdueThresholdDays, criticalThresholdDays } = state.qcSettings;

    // 1. Overdue analyzers / departments
    state.departments
      .filter((d) => d.active)
      .forEach((dept) => {
        const runs = state.qcEntries
          .filter((e) => e.department === dept.name || e.analyzer === dept.analyzer)
          .sort((a, b) => b.date.localeCompare(a.date));
        const latest = runs[0];
        if (!latest) {
          alerts.push({
            id: `alert-missing-${dept.id}`,
            type: 'overdue',
            severity: 'critical',
            department: dept.name,
            analyzer: dept.analyzer,
            title: `No QC Recorded — ${dept.name}`,
            message: `${dept.analyzer} has no IQC entry on record. Perform baseline control run immediately.`,
            lastDate: 'Never',
            daysElapsed: 99,
          });
          return;
        }
        const elapsed = daysSinceIso(latest.date);
        if (elapsed > overdueThresholdDays) {
          const severity =
            elapsed >= criticalThresholdDays
              ? 'critical'
              : elapsed >= overdueThresholdDays + 2
                ? 'high'
                : 'warning';
          alerts.push({
            id: `alert-overdue-${dept.id}`,
            type: 'overdue',
            severity,
            department: dept.name,
            analyzer: dept.analyzer,
            title: `QC Overdue (${elapsed}d) — ${dept.name}`,
            message: `Last QC on ${dept.analyzer} was ${latest.date} (${elapsed} day${elapsed === 1 ? '' : 's'} ago). Threshold: ${overdueThresholdDays}d.`,
            lastDate: latest.date,
            daysElapsed: elapsed,
          });
        }
      });

    // 2. Uncorrected Warning / Out of Control runs
    state.qcEntries
      .filter((e) => e.status !== 'In Control' && !e.correction?.verified)
      .forEach((e) => {
        const elapsed = daysSinceIso(e.date);
        alerts.push({
          id: `alert-fix-${e.id}`,
          type: 'pending-correction',
          severity: e.status === 'Out of Control' ? 'critical' : 'high',
          department: e.department,
          analyzer: e.analyzer,
          title: `Correction Pending — ${e.analyte} (${e.controlLevel})`,
          message: `${e.status} (${e.rule}, Z=${e.zScore}) on ${e.date}. Document root cause & corrective action.`,
          lastDate: e.date,
          daysElapsed: elapsed,
          qcEntryId: e.id,
        });
      });

    const rank = { critical: 0, high: 1, warning: 2 };
    return alerts.sort((a, b) => rank[a.severity] - rank[b.severity] || b.daysElapsed - a.daysElapsed);
  }, [state.departments, state.qcEntries, state.qcSettings]);

  const openQCForAnalyzer = (department: string, analyzer: string) => {
    setQcPrefill({ department, analyzer });
    setActiveRoute('qc-entry');
    setActiveTabHint('QC Entry & Runs');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveQCEntry = (entry: Omit<QCRunEntry, 'id' | 'zScore' | 'rule' | 'status'>): QCRunEntry => {
    const evalRes = evaluateQCStatus(entry.observedValue, entry.expectedMean, entry.sd);
    const created: QCRunEntry = {
      ...entry,
      id: `qc-${Date.now()}`,
      zScore: evalRes.zScore,
      rule: evalRes.rule,
      status: evalRes.status,
    };
    setState((prev) => ({
      ...prev,
      qcEntries: [created, ...prev.qcEntries],
      auditLogs: pushAudit(
        prev,
        'QC Entry',
        'Logged IQC Run',
        `${created.analyte} (${created.controlLevel}) = ${created.observedValue} ${created.unit} [${created.status}]`
      ),
    }));
    showToast(
      `QC saved: ${created.analyte} (${created.controlLevel}) — ${created.status} (${created.rule}).`,
      created.status === 'In Control' ? 'success' : 'error'
    );
    return created;
  };

  const bulkSaveQCEntries = (
    entries: Array<Omit<QCRunEntry, 'id' | 'zScore' | 'rule' | 'status'>>,
    sourceName = 'Imported File'
  ): QCRunEntry[] => {
    const now = Date.now();
    const created: QCRunEntry[] = entries.map((entry, idx) => {
      const evalRes = evaluateQCStatus(entry.observedValue, entry.expectedMean, entry.sd);
      return {
        ...entry,
        id: `qc-${now}-${idx}`,
        zScore: evalRes.zScore,
        rule: evalRes.rule,
        status: evalRes.status,
      };
    });
    const flagged = created.filter((c) => c.status !== 'In Control').length;
    setState((prev) => ({
      ...prev,
      qcEntries: [...created, ...prev.qcEntries],
      auditLogs: pushAudit(
        prev,
        'QC Entry',
        'Imported QC File',
        `Imported ${created.length} runs from ${sourceName} (${flagged} flagged)`
      ),
    }));
    showToast(
      `Imported ${created.length} QC run${created.length === 1 ? '' : 's'} (${flagged} flagged for review).`,
      flagged > 0 ? 'info' : 'success'
    );
    return created;
  };

  const recordQCCorrection = (qcId: string, correction: QCCorrectionEntry) => {
    setState((prev) => ({
      ...prev,
      qcEntries: prev.qcEntries.map((e) => (e.id === qcId ? { ...e, correction } : e)),
      auditLogs: pushAudit(
        prev,
        'QC Entry',
        'Correction Logged',
        `Corrective action recorded on ${correction.correctedDate} (${correction.verified ? 'Verified' : 'Pending Verification'})`
      ),
    }));
    showToast('Corrective action saved date-wise.');
  };

  const deleteQCEntry = (qcId: string) => {
    setState((prev) => ({
      ...prev,
      qcEntries: prev.qcEntries.filter((e) => e.id !== qcId),
      auditLogs: pushAudit(prev, 'QC Entry', 'Deleted QC Run', `Removed QC record ${qcId}`),
    }));
    showToast('QC entry removed.', 'info');
  };

  const updateQCSettings = (settings: QCSettings) => {
    setState((prev) => ({
      ...prev,
      qcSettings: settings,
      auditLogs: pushAudit(
        prev,
        'QC Entry',
        'Updated QC Alert Rules',
        `Overdue: >${settings.overdueThresholdDays}d, Critical: >=${settings.criticalThresholdDays}d`
      ),
    }));
    showToast('QC overdue notification threshold updated.');
  };

  const setSheetsSpreadsheetId = (id: string) => {
    setState((prev) => ({
      ...prev,
      sheetsSpreadsheetId: id.trim(),
    }));
  };

  const resetAllData = () => {
    localStorage.removeItem(STORAGE_KEY);
    const fresh = loadInitialState();
    setState(fresh);
    setSelectedBillId(fresh.bills[0]?.id ?? 'bill-1');
    setSelectedReportId(fresh.labReports[0]?.id ?? 'rpt-1');
    setActiveRoute('dashboard');
    showToast('Sample hospital data restored.', 'info');
  };

  return (
    <LabSuiteContext.Provider
      value={{
        ...state,
        activeRoute,
        activeTabHint,
        selectedBillId,
        selectedReportId,
        currentUser,
        setCurrentUser,
        overdueQCAlerts,
        qcPrefill,
        clearQcPrefill: () => setQcPrefill(null),
        openQCForAnalyzer,
        saveQCEntry,
        bulkSaveQCEntries,
        recordQCCorrection,
        deleteQCEntry,
        updateQCSettings,
        setSheetsSpreadsheetId,
        toast,
        navigate,
        openReceipt,
        openLabReport,
        saveLabReport,
        createReportFromBill,
        createReportForTests,
        showToast,
        clearToast: () => setToast(null),
        addBill,
        adjustStock,
        addStockMovement,
        addPurchaseOrder,
        receivePurchaseOrder,
        recordAccountPayment,
        addVoucher,
        saveTest,
        saveDoctor,
        saveSupplier,
        saveDepartment,
        saveInventoryItem,
        addStaffUser,
        toggleStaffActive,
        toggleRolePermission,
        updateHospitalProfile,
        updateBillSeries,
        resetAllData,
      }}
    >
      {children}
    </LabSuiteContext.Provider>
  );
};

export function useLabSuite(): LabSuiteContextValue {
  const ctx = useContext(LabSuiteContext);
  if (!ctx) {
    throw new Error('useLabSuite must be used inside LabSuiteProvider');
  }
  return ctx;
}
