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
  AuthSession,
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
  SheetUserProfile,
  StaffUser,
  StockMovement,
  SubscriptionNotification,
  SubscriptionSettings,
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
import { getAccessToken, googleLogout } from '../lib/googleAuth';
import { upsertUserProfileToSheet } from '../lib/sheetsUsersService';

export const DEFAULT_TRIAL_DAYS = 15;
const STORAGE_KEY = 'gmh_lab_suite_v26_18_state';
const SESSION_STORAGE_KEY = 'gmh_lab_suite_session_v1';
const ROUTE_STORAGE_KEY = 'gmh_lab_suite_route_v1';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const CLEAN_DATA_VERSION = 2;

const VALID_ROUTES = new Set<RouteId>([
  'dashboard', 'new-bill', 'overview', 'print-receipt', 'lab-reports', 'qc-entry',
  'user-profiles', 'inventory', 'accounts', 'billing-detail', 'collection-reports',
  'inventory-analytics', 'operational-reports', 'masters', 'admin',
]);

interface StoredSessionPayload {
  session: AuthSession;
  savedAt: number;
}

function loadStoredSession(initialState: PersistedState): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSessionPayload>;
    const sess = parsed?.session;
    const savedAt = Number(parsed?.savedAt);
    if (!sess || !sess.userId || !sess.username || !sess.role || !Number.isFinite(savedAt)) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    if (Date.now() - savedAt > SESSION_TTL_MS) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    // Enforce lock status on restore (never restore a locked user session)
    const emailLower = (sess.email || '').toLowerCase();
    const matchedLocal = initialState.localAccounts.find(
      (a) => a.userId === sess.userId || (emailLower && a.email.toLowerCase() === emailLower)
    );
    const matchedStaff = initialState.staffUsers.find(
      (u) => u.id === sess.userId || (emailLower && u.email.toLowerCase() === emailLower)
    );
    if (matchedLocal?.locked || matchedStaff?.locked) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    if (matchedLocal && matchedLocal.status !== 'Active' && sess.role !== 'Developer') {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return {
      userId: sess.userId,
      username: sess.username,
      fullName: sess.fullName || sess.username,
      email: sess.email || '',
      role: matchedLocal?.role ?? sess.role,
      department: matchedLocal?.department ?? sess.department ?? 'General',
      authProvider: sess.authProvider || 'local',
      isDeveloper: Boolean(sess.isDeveloper || (matchedLocal?.role ?? sess.role) === 'Developer'),
      ...(sess.phone ? { phone: sess.phone } : {}),
    };
  } catch {
    return null;
  }
}

function saveStoredSession(session: AuthSession | null) {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    const sanitized: AuthSession = {
      userId: session.userId,
      username: session.username,
      fullName: session.fullName,
      email: session.email,
      role: session.role,
      department: session.department,
      authProvider: session.authProvider,
      isDeveloper: session.isDeveloper,
      ...(session.phone ? { phone: session.phone } : {}),
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ session: sanitized, savedAt: Date.now() }));
  } catch {
    // ignore storage errors
  }
}

function loadStoredRoute(): RouteId {
  try {
    const raw = sessionStorage.getItem(ROUTE_STORAGE_KEY) as RouteId | null;
    if (raw && VALID_ROUTES.has(raw)) return raw;
  } catch {
    // ignore
  }
  return 'dashboard';
}

export const DEFAULT_SUBSCRIPTION_SETTINGS: SubscriptionSettings = {
  defaultWarningDays: 15,
  autoNotifyEnabled: true,
  autoLockOnExpiry: true,
};

export function daysUntilExpiry(isoDate?: string): number | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return null;
  const target = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24));
}

export function addDaysIso(baseIso: string | undefined, days: number): string {
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let start = todayStart;
  if (baseIso && /^\d{4}-\d{2}-\d{2}/.test(baseIso)) {
    const parsed = new Date(`${baseIso.slice(0, 10)}T00:00:00`);
    if (!Number.isNaN(parsed.getTime()) && parsed > todayStart) {
      start = parsed;
    }
  }
  const next = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
  const yyyy = next.getFullYear();
  const mm = String(next.getMonth() + 1).padStart(2, '0');
  const dd = String(next.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function normalizePhoneDigits(raw?: string): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export function matchesUserIdentifier(
  candidate: { email: string; username: string; phone?: string },
  rawInput: string
): boolean {
  const clean = rawInput.trim().toLowerCase();
  if (!clean) return false;
  if (candidate.email.toLowerCase() === clean || candidate.username.toLowerCase() === clean) return true;
  const inputDigits = normalizePhoneDigits(clean);
  const phoneDigits = normalizePhoneDigits(candidate.phone);
  return inputDigits.length >= 10 && phoneDigits.length >= 10 && inputDigits === phoneDigits;
}

function mergeIcmrDefaultTests(existing: LabTestMaster[]): { merged: LabTestMaster[]; addedCount: number } {
  const byCode = new Set(existing.map((t) => t.code.toUpperCase()));
  const missing = initialTests
    .filter((t) => !byCode.has(t.code.toUpperCase()))
    .map(attachDefaultIndianTemplate);
  return {
    merged: [...existing.map(attachDefaultIndianTemplate), ...missing],
    addedCount: missing.length,
  };
}

export interface LocalAccountRecord {
  userId: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  department: string;
  phone: string;
  passwordHash: string;
  passwordSalt: string;
  status: 'Active' | 'Pending' | 'Inactive' | 'Rejected';
  createdAt: string;
  lastLogin: string;
  approvedBy?: string;
  notes?: string;
  syncedToSheet?: boolean;
  locked?: boolean;
  lockReason?: string;
  lockedAt?: string;
  subscriptionEndDate?: string; // ISO YYYY-MM-DD
  lastNotifiedAt?: string;
  loginCount?: number;
  passwordUpdatedAt?: string;
}

interface PersistedState {
  cleanDataVersion: number;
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
  localAccounts: LocalAccountRecord[];
  subscriptionSettings: SubscriptionSettings;
  subscriptionNotifications: SubscriptionNotification[];
  totalLoginEvents: number;
}

function zeroInventoryQuantities(items: InventoryItem[]): InventoryItem[] {
  return items.map((item) => {
    const seed = initialInventory.find((s) => s.id === item.id || s.code === item.code);
    return {
      ...item,
      batchNo: '',
      opening: 0,
      purchased: 0,
      issued: 0,
      returned: 0,
      adjusted: 0,
      current: 0,
      testsPerUnit: item.testsPerUnit ?? seed?.testsPerUnit,
      usagePerTest: item.usagePerTest ?? seed?.usagePerTest,
      usageUnit: item.usageUnit ?? seed?.usageUnit,
      linkedTestCode: item.linkedTestCode ?? seed?.linkedTestCode,
    };
  });
}

function ensureDeveloperPermission(perms: RolePermission[]): RolePermission[] {
  if (perms.some((p) => p.role === 'Developer')) return perms;
  return [
    { role: 'Developer', billing: true, inventory: true, accounts: true, reports: true, masters: true, admin: true },
    ...perms,
  ];
}

function createCleanDefaultState(): PersistedState {
  const enrichedTests = initialTests.map(attachDefaultIndianTemplate);
  return {
    cleanDataVersion: CLEAN_DATA_VERSION,
    bills: [],
    inventory: zeroInventoryQuantities(initialInventory),
    purchaseOrders: [],
    stockMovements: [],
    accounts: [],
    vouchers: [],
    tests: enrichedTests,
    labReports: [],
    qcEntries: [],
    qcSettings: initialQCSettings,
    sheetsSpreadsheetId: '',
    doctors: initialDoctors,
    suppliers: initialSuppliers,
    departments: initialDepartments,
    staffUsers: [],
    rolePermissions: ensureDeveloperPermission(initialRolePermissions),
    hospitalProfile: initialHospitalProfile,
    billSeries: initialBillSeries,
    auditLogs: [],
    localAccounts: [],
    subscriptionSettings: DEFAULT_SUBSCRIPTION_SETTINGS,
    subscriptionNotifications: [],
    totalLoginEvents: 0,
  };
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const preservedTests = mergeIcmrDefaultTests(
        Array.isArray(parsed.tests) && parsed.tests.length ? parsed.tests : initialTests
      ).merged;
      const preservedInventory = (
        Array.isArray(parsed.inventory) && parsed.inventory.length ? parsed.inventory : initialInventory
      ).map((item) => {
        const seed = initialInventory.find((s) => s.id === item.id || s.code === item.code);
        return {
          ...item,
          testsPerUnit: item.testsPerUnit ?? seed?.testsPerUnit,
          usagePerTest: item.usagePerTest ?? seed?.usagePerTest,
          usageUnit: item.usageUnit ?? seed?.usageUnit,
          linkedTestCode: item.linkedTestCode ?? seed?.linkedTestCode,
        };
      });

      // One-time cleanup: empty pre-existing demo patient & reagent purchase data
      // while preserving all created masters, templates, and reagent item definitions.
      if ((parsed.cleanDataVersion ?? 0) < CLEAN_DATA_VERSION) {
        return {
          cleanDataVersion: CLEAN_DATA_VERSION,
          bills: [],
          inventory: zeroInventoryQuantities(preservedInventory),
          purchaseOrders: [],
          stockMovements: [],
          accounts: [],
          vouchers: [],
          tests: preservedTests,
          labReports: [],
          qcEntries: [],
          qcSettings: parsed.qcSettings ?? initialQCSettings,
          sheetsSpreadsheetId: typeof parsed.sheetsSpreadsheetId === 'string' ? parsed.sheetsSpreadsheetId : '',
          doctors: Array.isArray(parsed.doctors) && parsed.doctors.length ? parsed.doctors : initialDoctors,
          suppliers: Array.isArray(parsed.suppliers) && parsed.suppliers.length ? parsed.suppliers : initialSuppliers,
          departments:
            Array.isArray(parsed.departments) && parsed.departments.length ? parsed.departments : initialDepartments,
          staffUsers: [],
          rolePermissions: ensureDeveloperPermission(
            Array.isArray(parsed.rolePermissions) && parsed.rolePermissions.length
              ? parsed.rolePermissions
              : initialRolePermissions
          ),
          hospitalProfile: parsed.hospitalProfile ?? initialHospitalProfile,
          billSeries: initialBillSeries,
          auditLogs: [],
          localAccounts: Array.isArray(parsed.localAccounts) ? parsed.localAccounts : [],
          subscriptionSettings: parsed.subscriptionSettings ?? DEFAULT_SUBSCRIPTION_SETTINGS,
          subscriptionNotifications: Array.isArray(parsed.subscriptionNotifications)
            ? parsed.subscriptionNotifications
            : [],
          totalLoginEvents: typeof parsed.totalLoginEvents === 'number' ? parsed.totalLoginEvents : 0,
        };
      }

      return {
        cleanDataVersion: CLEAN_DATA_VERSION,
        bills: Array.isArray(parsed.bills) ? parsed.bills : [],
        inventory: preservedInventory,
        purchaseOrders: Array.isArray(parsed.purchaseOrders) ? parsed.purchaseOrders : [],
        stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : [],
        accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
        vouchers: Array.isArray(parsed.vouchers) ? parsed.vouchers : [],
        tests: preservedTests,
        labReports: Array.isArray(parsed.labReports) ? parsed.labReports : [],
        qcEntries: Array.isArray(parsed.qcEntries) ? parsed.qcEntries : [],
        qcSettings: parsed.qcSettings ?? initialQCSettings,
        sheetsSpreadsheetId: typeof parsed.sheetsSpreadsheetId === 'string' ? parsed.sheetsSpreadsheetId : '',
        doctors: Array.isArray(parsed.doctors) ? parsed.doctors : initialDoctors,
        suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : initialSuppliers,
        departments: Array.isArray(parsed.departments) ? parsed.departments : initialDepartments,
        staffUsers: Array.isArray(parsed.staffUsers) ? parsed.staffUsers : [],
        rolePermissions: ensureDeveloperPermission(
          Array.isArray(parsed.rolePermissions) && parsed.rolePermissions.length
            ? parsed.rolePermissions
            : initialRolePermissions
        ),
        hospitalProfile: parsed.hospitalProfile ?? initialHospitalProfile,
        billSeries: parsed.billSeries ?? initialBillSeries,
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        localAccounts: Array.isArray(parsed.localAccounts) ? parsed.localAccounts : [],
        subscriptionSettings: parsed.subscriptionSettings ?? DEFAULT_SUBSCRIPTION_SETTINGS,
        subscriptionNotifications: Array.isArray(parsed.subscriptionNotifications)
          ? parsed.subscriptionNotifications
          : [],
        totalLoginEvents: typeof parsed.totalLoginEvents === 'number' ? parsed.totalLoginEvents : 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return createCleanDefaultState();
}

interface LabSuiteContextValue extends PersistedState {
  activeRoute: RouteId;
  activeTabHint: string | null;
  selectedBillId: string;
  editingBillId: string;
  selectedReportId: string;
  currentUser: string;
  setCurrentUser: (username: string) => void;
  authSession: AuthSession | null;
  signInSession: (session: AuthSession) => void;
  signOutSession: () => Promise<void>;
  isDeveloperMode: boolean;
  isDeveloperStrict: boolean;
  setDeveloperPreview: (enabled: boolean) => void;
  addLocalAccount: (record: LocalAccountRecord) => void;
  updateLocalAccount: (userId: string, patch: Partial<LocalAccountRecord>) => void;
  deleteLocalAccount: (userId: string) => void;
  markLocalAccountsSynced: (userIds: string[]) => void;
  syncFromSheetProfiles: (profiles: SheetUserProfile[]) => void;
  recordUserLogin: (identity: { userId: string; email: string; username: string }) => void;
  updateUserPassword: (
    identifier: string,
    passwordHash: string,
    passwordSalt: string
  ) => Promise<{ updatedLocal: boolean; updatedSheet: boolean }>;
  syncAllUnsyncedToSheet: () => Promise<number>;
  lastSheetSyncAt: string;
  updateSubscriptionSettings: (settings: SubscriptionSettings) => void;
  toggleUserLock: (userId: string, locked: boolean, reason?: string) => void;
  enforceAutoLockNow: () => number;
  syncIcmrDefaultTests: () => number;
  updateUserSubscription: (userId: string, expiryDate: string) => void;
  sendSubscriptionNotification: (userId: string) => void;
  sendAllExpiringNotifications: () => number;
  acknowledgeSubscriptionNotification: (id: string) => void;
  deleteSubscriptionNotification: (id: string) => void;
  overdueQCAlerts: QCAlertItem[];
  qcPrefill: { department: string; analyzer: string } | null;
  clearQcPrefill: () => void;
  openQCForAnalyzer: (department: string, analyzer: string) => void;
  saveQCEntry: (entry: Omit<QCRunEntry, 'id' | 'zScore' | 'rule' | 'status'>) => QCRunEntry;
  bulkSaveQCEntries: (
    entries: Array<Omit<QCRunEntry, 'id' | 'zScore' | 'rule' | 'status'>>,
    sourceName?: string
  ) => QCRunEntry[];
  recordQCCorrection: (qcId: string, correction: QCCorrectionEntry) => void;
  deleteQCEntry: (qcId: string) => void;
  updateQCSettings: (settings: QCSettings) => void;
  setSheetsSpreadsheetId: (id: string) => void;
  toast: { message: string; type: 'success' | 'info' | 'error' } | null;
  navigate: (route: RouteId, tabHint?: string | null) => void;
  openReceipt: (billId: string) => void;
  openLabReport: (reportId: string) => void;
  saveLabReport: (report: LabReport) => void;
  deleteLabReport: (reportId: string) => void;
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
  updateBill: (billId: string, bill: Omit<LabBill, 'id' | 'billNo' | 'sampleId' | 'dateTime' | 'isoDate' | 'billedBy'>) => LabBill | null;
  openEditBill: (billId: string) => void;
  clearEditingBill: () => void;
  deleteBill: (billId: string) => void;
  adjustStock: (itemId: string, delta: number, remarks: string) => void;
  addStockMovement: (movement: Omit<StockMovement, 'id' | 'refNo' | 'date' | 'user'>) => void;
  updateStockMovement: (movementId: string, updates: Partial<Omit<StockMovement, 'id' | 'refNo' | 'user'>>) => void;
  deleteStockMovement: (movementId: string) => void;
  addPurchaseOrder: (po: Omit<PurchaseOrder, 'id' | 'poNo' | 'date' | 'status'>) => void;
  updatePurchaseOrder: (poId: string, updates: Partial<Omit<PurchaseOrder, 'id' | 'poNo'>>) => void;
  receivePurchaseOrder: (poId: string) => void;
  deletePurchaseOrder: (poId: string) => void;
  recordAccountPayment: (accountId: string, amount: number, paymentMode: string, reference: string) => void;
  deleteAccount: (accountId: string) => void;
  addVoucher: (v: Omit<VoucherEntry, 'id' | 'voucherNo' | 'date' | 'createdBy'>) => void;
  deleteVoucher: (voucherId: string) => void;
  saveTest: (test: Omit<LabTestMaster, 'id'> & { id?: string }) => LabTestMaster;
  deleteTest: (testId: string) => void;
  saveDoctor: (doctor: Omit<DoctorMaster, 'id'> & { id?: string }) => void;
  deleteDoctor: (doctorId: string) => void;
  saveSupplier: (supplier: Omit<SupplierMaster, 'id'> & { id?: string }) => void;
  deleteSupplier: (supplierId: string) => void;
  saveDepartment: (dept: Omit<DepartmentMaster, 'id'> & { id?: string }) => void;
  deleteDepartment: (deptId: string) => void;
  saveInventoryItem: (item: Omit<InventoryItem, 'id'> & { id?: string }) => void;
  deleteInventoryItem: (itemId: string) => void;
  addStaffUser: (user: Omit<StaffUser, 'id' | 'lastActive'>) => void;
  toggleStaffActive: (userId: string) => void;
  deleteStaffUser: (userId: string) => void;
  toggleRolePermission: (role: UserRole, key: keyof Omit<RolePermission, 'role'>) => void;
  updateHospitalProfile: (profile: HospitalProfile) => void;
  updateBillSeries: (series: BillSeriesConfig) => void;
  clearTransactionData: () => void;
  resetAllData: () => void;
}

const LabSuiteContext = createContext<LabSuiteContextValue | null>(null);

export const LabSuiteProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [initialSession] = useState<AuthSession | null>(() => loadStoredSession(loadInitialState()));
  const [activeRoute, setActiveRoute] = useState<RouteId>(() => loadStoredRoute());
  const [activeTabHint, setActiveTabHint] = useState<string | null>(null);
  const [selectedBillId, setSelectedBillId] = useState<string>('');
  const [editingBillId, setEditingBillId] = useState<string>('');
  const [selectedReportId, setSelectedReportId] = useState<string>('');
  const [qcPrefill, setQcPrefill] = useState<{ department: string; analyzer: string } | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);
  // Persist non-sensitive user profile session (never OAuth tokens/passwords/hashes) across page refreshes.
  const [authSession, setAuthSession] = useState<AuthSession | null>(initialSession);
  const [developerPreview, setDeveloperPreview] = useState<boolean>(() =>
    Boolean(initialSession && (initialSession.isDeveloper || initialSession.role === 'Developer'))
  );
  const [currentUser, setCurrentUser] = useState<string>(() => initialSession?.username ?? 'guest');
  const [lastSheetSyncAt, setLastSheetSyncAt] = useState<string>('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    try {
      if (authSession) {
        sessionStorage.setItem(ROUTE_STORAGE_KEY, activeRoute);
      }
    } catch {
      // ignore
    }
  }, [activeRoute, authSession]);

  // If the signed-in account is locked by Developer or auto-lock policy, end the session immediately.
  useEffect(() => {
    if (!authSession || authSession.role === 'Developer' || authSession.isDeveloper) return;
    const emailLower = (authSession.email || '').toLowerCase();
    const matchedLocal = state.localAccounts.find(
      (a) => a.userId === authSession.userId || (emailLower && a.email.toLowerCase() === emailLower)
    );
    const matchedStaff = state.staffUsers.find(
      (u) => u.id === authSession.userId || (emailLower && u.email.toLowerCase() === emailLower)
    );
    if (matchedLocal?.locked || matchedStaff?.locked) {
      saveStoredSession(null);
      setAuthSession(null);
      setDeveloperPreview(false);
      setCurrentUser('guest');
      setToast({
        message: matchedLocal?.lockReason || matchedStaff?.lockReason || 'Your account has been locked by the Developer.',
        type: 'error',
      });
    }
  }, [authSession, state.localAccounts, state.staffUsers]);

  const isDeveloperMode = Boolean(
    authSession && (authSession.isDeveloper || authSession.role === 'Developer' || authSession.role === 'Super Admin' || developerPreview)
  );

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3400);
  };

  const pushAudit = (prev: PersistedState, module: string, action: string, details: string): AuditLog[] => [
    {
      id: `al-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowTimestamp(),
      user: authSession?.username || currentUser,
      module,
      action,
      details,
    },
    ...prev.auditLogs.slice(0, 99),
  ];

  const signInSession = (session: AuthSession) => {
    saveStoredSession(session);
    setAuthSession(session);
    setCurrentUser(session.username);
    setDeveloperPreview(session.isDeveloper || session.role === 'Developer');
    setActiveRoute('dashboard');
    setActiveTabHint(null);
    showToast(`Signed in as ${session.fullName || session.username} (${session.role}).`);
  };

  const signOutSession = async () => {
    try {
      await googleLogout();
    } catch {
      // ignore if signed out from local/sheet session only
    }
    saveStoredSession(null);
    try {
      sessionStorage.removeItem(ROUTE_STORAGE_KEY);
    } catch {
      // ignore
    }
    setAuthSession(null);
    setDeveloperPreview(false);
    setCurrentUser('guest');
    setActiveRoute('dashboard');
    showToast('Signed out securely.', 'info');
  };

  const pushRecordToSheetInBackground = async (record: LocalAccountRecord): Promise<boolean> => {
    const token = getAccessToken();
    const sheetId = state.sheetsSpreadsheetId;
    if (!token || !sheetId) return false;
    try {
      await upsertUserProfileToSheet(token, sheetId, {
        userId: record.userId,
        username: record.username,
        email: record.email,
        fullName: record.fullName,
        role: record.role,
        department: record.department,
        phone: record.phone,
        passwordHash: record.passwordHash,
        passwordSalt: record.passwordSalt,
        status: record.status,
        createdAt: record.createdAt,
        lastLogin: record.lastLogin,
        approvedBy: record.approvedBy ?? '',
        notes: record.notes ?? '',
        locked: Boolean(record.locked),
        lockReason: record.lockReason ?? '',
        subscriptionEndDate: record.subscriptionEndDate ?? '',
        passwordUpdatedAt: record.passwordUpdatedAt ?? '',
        loginCount: record.loginCount ?? 0,
      });
      setState((prev) => ({
        ...prev,
        localAccounts: prev.localAccounts.map((a) =>
          a.userId === record.userId || a.email.toLowerCase() === record.email.toLowerCase()
            ? { ...a, syncedToSheet: true }
            : a
        ),
      }));
      setLastSheetSyncAt(nowTimestamp());
      return true;
    } catch {
      return false;
    }
  };

  const syncAllUnsyncedToSheet = async (): Promise<number> => {
    const token = getAccessToken();
    const sheetId = state.sheetsSpreadsheetId;
    if (!token || !sheetId) return 0;
    const pending = state.localAccounts.filter((a) => !a.syncedToSheet);
    if (pending.length === 0) return 0;
    let syncedCount = 0;
    for (const record of pending) {
      const ok = await pushRecordToSheetInBackground(record);
      if (ok) syncedCount += 1;
    }
    return syncedCount;
  };

  const addLocalAccount = (record: LocalAccountRecord) => {
    const withTrial: LocalAccountRecord = {
      ...record,
      subscriptionEndDate:
        record.subscriptionEndDate ||
        (record.role === 'Developer' ? '' : addDaysIso(undefined, DEFAULT_TRIAL_DAYS)),
      loginCount: record.loginCount ?? 0,
      passwordUpdatedAt: record.passwordUpdatedAt ?? record.createdAt,
    };
    setState((prev) => {
      const nextStaff: StaffUser[] = [
        {
          id: withTrial.userId,
          username: withTrial.username,
          fullName: withTrial.fullName,
          role: withTrial.role,
          department: withTrial.department,
          email: withTrial.email,
          lastActive: withTrial.lastLogin || withTrial.status,
          active: withTrial.status === 'Active',
          locked: Boolean(withTrial.locked),
          lockReason: withTrial.lockReason ?? '',
          subscriptionEndDate: withTrial.subscriptionEndDate ?? '',
          loginCount: withTrial.loginCount ?? 0,
          passwordUpdatedAt: withTrial.passwordUpdatedAt,
        },
        ...prev.staffUsers.filter(
          (u) => u.id !== withTrial.userId && u.email.toLowerCase() !== withTrial.email.toLowerCase()
        ),
      ];
      return {
        ...prev,
        localAccounts: [
          withTrial,
          ...prev.localAccounts.filter((a) => a.email.toLowerCase() !== withTrial.email.toLowerCase()),
        ],
        staffUsers: nextStaff,
        auditLogs: pushAudit(
          prev,
          'Auth',
          'User Registered',
          `${withTrial.fullName} (${withTrial.email}) — ${withTrial.status}${withTrial.subscriptionEndDate ? ` · Trial until ${withTrial.subscriptionEndDate}` : ''}`
        ),
      };
    });
    void pushRecordToSheetInBackground(withTrial);
  };

  const updateLocalAccount = (userId: string, patch: Partial<LocalAccountRecord>) => {
    let updatedRecord: LocalAccountRecord | null = null;
    setState((prev) => {
      const targetEmail =
        prev.localAccounts.find((a) => a.userId === userId)?.email?.toLowerCase() ??
        prev.staffUsers.find((u) => u.id === userId)?.email?.toLowerCase() ??
        patch.email?.toLowerCase() ??
        '';
      const nextLocal = prev.localAccounts.map((a) => {
        const match =
          a.userId === userId || (Boolean(targetEmail) && a.email.toLowerCase() === targetEmail);
        if (!match) return a;
        const merged: LocalAccountRecord = {
          ...a,
          ...patch,
          syncedToSheet: patch.syncedToSheet ?? false,
        };
        updatedRecord = merged;
        return merged;
      });
      const nextStaff = prev.staffUsers.map((u) => {
        const match =
          u.id === userId || (Boolean(targetEmail) && u.email.toLowerCase() === targetEmail);
        if (!match) return u;
        return {
          ...u,
          fullName: patch.fullName ?? u.fullName,
          username: patch.username ?? u.username,
          email: patch.email ?? u.email,
          role: patch.role ?? u.role,
          department: patch.department ?? u.department,
          active: patch.status !== undefined ? patch.status === 'Active' : u.active,
          locked: patch.locked !== undefined ? patch.locked : u.locked,
          lockReason: patch.lockReason !== undefined ? patch.lockReason : u.lockReason,
          subscriptionEndDate:
            patch.subscriptionEndDate !== undefined ? patch.subscriptionEndDate : u.subscriptionEndDate,
          lastActive: patch.lastLogin ?? u.lastActive,
          loginCount: patch.loginCount ?? u.loginCount,
          passwordUpdatedAt: patch.passwordUpdatedAt ?? u.passwordUpdatedAt,
        };
      });
      return {
        ...prev,
        localAccounts: nextLocal,
        staffUsers: nextStaff,
      };
    });
    if (updatedRecord) {
      void pushRecordToSheetInBackground(updatedRecord);
    }
  };

  const recordUserLogin = (identity: { userId: string; email: string; username: string }) => {
    const stamp = nowTimestamp();
    const targetEmail = identity.email.toLowerCase();
    let updatedRecord: LocalAccountRecord | null = null;
    setState((prev) => {
      const nextLocal = prev.localAccounts.map((a) => {
        const match =
          a.userId === identity.userId ||
          (Boolean(targetEmail) && a.email.toLowerCase() === targetEmail) ||
          a.username.toLowerCase() === identity.username.toLowerCase();
        if (!match) return a;
        const merged: LocalAccountRecord = {
          ...a,
          lastLogin: stamp,
          loginCount: (a.loginCount ?? 0) + 1,
          syncedToSheet: false,
        };
        updatedRecord = merged;
        return merged;
      });
      const nextStaff = prev.staffUsers.map((u) => {
        const match =
          u.id === identity.userId ||
          (Boolean(targetEmail) && u.email.toLowerCase() === targetEmail) ||
          u.username.toLowerCase() === identity.username.toLowerCase();
        if (!match) return u;
        return {
          ...u,
          lastActive: stamp,
          loginCount: (u.loginCount ?? 0) + 1,
        };
      });
      return {
        ...prev,
        localAccounts: nextLocal,
        staffUsers: nextStaff,
        totalLoginEvents: (prev.totalLoginEvents ?? 0) + 1,
        auditLogs: pushAudit(prev, 'Auth', 'User Signed In', `${identity.username} (${identity.email})`),
      };
    });
    if (updatedRecord) {
      void pushRecordToSheetInBackground(updatedRecord);
    }
  };

  const updateUserPassword = async (
    identifier: string,
    passwordHash: string,
    passwordSalt: string
  ): Promise<{ updatedLocal: boolean; updatedSheet: boolean }> => {
    const stamp = nowTimestamp();
    let matchedLocal: LocalAccountRecord | null = null;

    setState((prev) => {
      const nextLocal = prev.localAccounts.map((a) => {
        if (a.userId === identifier || matchesUserIdentifier(a, identifier)) {
          const merged: LocalAccountRecord = {
            ...a,
            passwordHash,
            passwordSalt,
            passwordUpdatedAt: stamp,
            syncedToSheet: false,
          };
          matchedLocal = merged;
          return merged;
        }
        return a;
      });
      const nextStaff = prev.staffUsers.map((u) => {
        if (u.id === identifier || matchesUserIdentifier(u, identifier)) {
          return { ...u, passwordUpdatedAt: stamp };
        }
        return u;
      });
      return {
        ...prev,
        localAccounts: nextLocal,
        staffUsers: nextStaff,
        auditLogs: pushAudit(prev, 'Auth', 'Password Updated', `Updated password hash for ${identifier}`),
      };
    });

    let updatedSheet = false;
    const token = getAccessToken();
    const sheetId = state.sheetsSpreadsheetId;
    if (token && sheetId) {
      const recordToPush: LocalAccountRecord = matchedLocal ?? {
        userId: authSession?.userId || identifier,
        username: authSession?.username || identifier,
        email: authSession?.email || (identifier.includes('@') ? identifier : ''),
        fullName: authSession?.fullName || identifier,
        role: authSession?.role || 'Lab Tech',
        department: authSession?.department || 'General',
        phone: authSession?.phone || '',
        passwordHash,
        passwordSalt,
        status: 'Active',
        createdAt: stamp,
        lastLogin: stamp,
        passwordUpdatedAt: stamp,
        syncedToSheet: false,
      };
      updatedSheet = await pushRecordToSheetInBackground(recordToPush);
    }

    return { updatedLocal: Boolean(matchedLocal), updatedSheet };
  };

  const deleteLocalAccount = (userId: string) => {
    setState((prev) => {
      const targetEmail = prev.localAccounts.find((a) => a.userId === userId)?.email?.toLowerCase();
      return {
        ...prev,
        localAccounts: prev.localAccounts.filter((a) => a.userId !== userId),
        staffUsers: prev.staffUsers.filter(
          (u) => u.id !== userId && (!targetEmail || u.email.toLowerCase() !== targetEmail)
        ),
        auditLogs: pushAudit(prev, 'Auth', 'Removed Local User', `Deleted user ID ${userId}`),
      };
    });
    showToast('User removed.', 'info');
  };

  const markLocalAccountsSynced = (userIds: string[]) => {
    const idSet = new Set(userIds);
    setState((prev) => ({
      ...prev,
      localAccounts: prev.localAccounts.map((a) => (idSet.has(a.userId) ? { ...a, syncedToSheet: true } : a)),
    }));
    setLastSheetSyncAt(nowTimestamp());
  };

  const syncFromSheetProfiles = (profiles: SheetUserProfile[]) => {
    setLastSheetSyncAt(nowTimestamp());
    setState((prev) => {
      const sheetUsers: StaffUser[] = profiles.map((p) => {
        const prevLocal = prev.localAccounts.find(
          (u) => u.userId === p.userId || u.email.toLowerCase() === p.email.toLowerCase()
        );
        return {
          id: p.userId,
          username: p.username,
          fullName: p.fullName || p.username,
          role: p.role,
          department: p.department,
          email: p.email,
          lastActive: p.lastLogin || prevLocal?.lastLogin || p.status,
          active: p.status === 'Active',
          locked: Boolean(p.locked),
          lockReason: p.lockReason ?? '',
          subscriptionEndDate: p.subscriptionEndDate || prevLocal?.subscriptionEndDate || '',
          lastNotifiedAt: p.lastNotifiedAt || prevLocal?.lastNotifiedAt,
          loginCount: Math.max(p.loginCount ?? 0, prevLocal?.loginCount ?? 0),
          passwordUpdatedAt: p.passwordUpdatedAt || prevLocal?.passwordUpdatedAt,
        };
      });

      // Merge live Google Sheet rows back into localAccounts so every page reflects real-time Sheet changes
      const mergedLocalByEmail = new Map<string, LocalAccountRecord>();
      prev.localAccounts.forEach((a) => {
        mergedLocalByEmail.set(a.email.toLowerCase(), a);
      });
      profiles.forEach((p) => {
        const key = p.email.toLowerCase();
        const existing = mergedLocalByEmail.get(key);
        // Preserve pending local edits (e.g., offline password change) until pushed
        if (existing && existing.syncedToSheet === false && existing.passwordUpdatedAt && existing.passwordUpdatedAt > (p.passwordUpdatedAt || '')) {
          return;
        }
        mergedLocalByEmail.set(key, {
          userId: p.userId,
          username: p.username,
          email: p.email,
          fullName: p.fullName || p.username,
          role: p.role,
          department: p.department,
          phone: p.phone || existing?.phone || '',
          passwordHash: p.passwordHash || existing?.passwordHash || '',
          passwordSalt: p.passwordSalt || existing?.passwordSalt || '',
          status: p.status,
          createdAt: p.createdAt || existing?.createdAt || nowTimestamp(),
          lastLogin: p.lastLogin || existing?.lastLogin || '',
          approvedBy: p.approvedBy ?? existing?.approvedBy,
          notes: p.notes ?? existing?.notes,
          syncedToSheet: true,
          locked: Boolean(p.locked),
          lockReason: p.lockReason ?? '',
          subscriptionEndDate: p.subscriptionEndDate || existing?.subscriptionEndDate || '',
          lastNotifiedAt: p.lastNotifiedAt || existing?.lastNotifiedAt,
          loginCount: Math.max(p.loginCount ?? 0, existing?.loginCount ?? 0),
          passwordUpdatedAt: p.passwordUpdatedAt || existing?.passwordUpdatedAt,
        });
      });

      return {
        ...prev,
        staffUsers: sheetUsers,
        localAccounts: Array.from(mergedLocalByEmail.values()),
      };
    });
  };

  const buildSubNotification = (
    u: { userId: string; username: string; fullName: string; email: string; expiryDate: string },
    daysLeft: number,
    autoSent: boolean
  ): SubscriptionNotification => {
    const severity: SubscriptionNotification['severity'] =
      daysLeft < 0 ? 'expired' : daysLeft <= 5 ? 'critical' : 'warning';
    const message =
      daysLeft < 0
        ? `Subscription expired ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? '' : 's'} ago (${u.expiryDate}). Renew immediately to restore uninterrupted access.`
        : daysLeft === 0
          ? `Subscription expires today (${u.expiryDate}). Renew now to prevent account lock.`
          : `Subscription ends in ${daysLeft} day${daysLeft === 1 ? '' : 's'} (on ${u.expiryDate}). Please renew before expiry.`;
    return {
      id: `subn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: u.userId,
      username: u.username,
      fullName: u.fullName || u.username,
      email: u.email,
      expiryDate: u.expiryDate,
      daysRemaining: daysLeft,
      severity,
      sentAt: nowTimestamp(),
      autoSent,
      acknowledged: false,
      message,
    };
  };

  // Automatically dispatch default reminder notifications (default: 15 days before expiry)
  useEffect(() => {
    if (!state.subscriptionSettings.autoNotifyEnabled) return;
    const warningDays = Math.max(1, state.subscriptionSettings.defaultWarningDays || 15);
    const todayIso = new Date().toISOString().slice(0, 10);

    const unified = new Map<string, { userId: string; username: string; fullName: string; email: string; expiryDate: string }>();
    state.localAccounts.forEach((a) => {
      if (a.subscriptionEndDate) {
        unified.set(a.email.toLowerCase(), {
          userId: a.userId,
          username: a.username,
          fullName: a.fullName,
          email: a.email,
          expiryDate: a.subscriptionEndDate,
        });
      }
    });
    state.staffUsers.forEach((u) => {
      if (u.subscriptionEndDate && !unified.has(u.email.toLowerCase())) {
        unified.set(u.email.toLowerCase(), {
          userId: u.id,
          username: u.username,
          fullName: u.fullName,
          email: u.email,
          expiryDate: u.subscriptionEndDate,
        });
      }
    });

    const toCreate: SubscriptionNotification[] = [];
    unified.forEach((u) => {
      const daysLeft = daysUntilExpiry(u.expiryDate);
      if (daysLeft === null || daysLeft > warningDays) return;
      const alreadySent = state.subscriptionNotifications.some(
        (n) =>
          n.email.toLowerCase() === u.email.toLowerCase() &&
          n.expiryDate === u.expiryDate &&
          (n.sentAt.startsWith(todayIso) || !n.acknowledged)
      );
      if (!alreadySent) {
        toCreate.push(buildSubNotification(u, daysLeft, true));
      }
    });

    if (toCreate.length > 0) {
      setState((prev) => ({
        ...prev,
        subscriptionNotifications: [...toCreate, ...prev.subscriptionNotifications].slice(0, 200),
      }));
    }
  }, [state.localAccounts, state.staffUsers, state.subscriptionSettings, state.subscriptionNotifications]);

  // Auto-lock any non-Developer account whose full subscription period has ended
  useEffect(() => {
    if (!state.subscriptionSettings.autoLockOnExpiry) return;
    const expiredLocalIds = state.localAccounts
      .filter((a) => {
        if (a.role === 'Developer' || a.locked) return false;
        const dl = daysUntilExpiry(a.subscriptionEndDate);
        return dl !== null && dl < 0;
      })
      .map((a) => a.userId);
    const expiredStaffIds = state.staffUsers
      .filter((u) => {
        if (u.role === 'Developer' || u.locked) return false;
        const dl = daysUntilExpiry(u.subscriptionEndDate);
        return dl !== null && dl < 0;
      })
      .map((u) => u.id);

    if (expiredLocalIds.length === 0 && expiredStaffIds.length === 0) return;

    const stamp = nowTimestamp();
    const localSet = new Set(expiredLocalIds);
    const staffSet = new Set(expiredStaffIds);
    setState((prev) => ({
      ...prev,
      localAccounts: prev.localAccounts.map((a) =>
        localSet.has(a.userId)
          ? {
              ...a,
              locked: true,
              lockedAt: stamp,
              lockReason: `Subscription ended on ${a.subscriptionEndDate} — Auto-locked by Developer policy`,
            }
          : a
      ),
      staffUsers: prev.staffUsers.map((u) =>
        staffSet.has(u.id)
          ? {
              ...u,
              locked: true,
              lockedAt: stamp,
              lockReason: `Subscription ended on ${u.subscriptionEndDate} — Auto-locked by Developer policy`,
            }
          : u
      ),
      auditLogs: pushAudit(
        prev,
        'Masters',
        'Auto-Locked Expired Accounts',
        `Locked ${new Set([...expiredLocalIds, ...expiredStaffIds]).size} account(s) after subscription end`
      ),
    }));
  }, [state.localAccounts, state.staffUsers, state.subscriptionSettings.autoLockOnExpiry]);

  const isDeveloperStrict = Boolean(
    authSession && (authSession.isDeveloper || authSession.role === 'Developer')
  );

  const enforceAutoLockNow = (): number => {
    if (!isDeveloperStrict) {
      showToast('Only Developer accounts can enforce auto-lock rules.', 'error');
      return 0;
    }
    const stamp = nowTimestamp();
    let count = 0;
    const lockedEmails = new Set<string>();
    const nextLocal = state.localAccounts.map((a) => {
      if (a.role === 'Developer' || a.locked) return a;
      const dl = daysUntilExpiry(a.subscriptionEndDate);
      if (dl !== null && dl < 0) {
        count += 1;
        lockedEmails.add(a.email.toLowerCase());
        return {
          ...a,
          locked: true,
          lockedAt: stamp,
          lockReason: `Subscription ended on ${a.subscriptionEndDate} — Auto-locked by Developer policy`,
        };
      }
      return a;
    });
    const nextStaff = state.staffUsers.map((u) => {
      if (u.role === 'Developer' || u.locked) return u;
      const dl = daysUntilExpiry(u.subscriptionEndDate);
      if (dl !== null && dl < 0) {
        if (!lockedEmails.has(u.email.toLowerCase())) count += 1;
        return {
          ...u,
          locked: true,
          lockedAt: stamp,
          lockReason: `Subscription ended on ${u.subscriptionEndDate} — Auto-locked by Developer policy`,
        };
      }
      return u;
    });
    if (count === 0) {
      showToast('No unlocked expired user accounts found.', 'info');
      return 0;
    }
    setState((prev) => ({
      ...prev,
      localAccounts: nextLocal,
      staffUsers: nextStaff,
      auditLogs: pushAudit(prev, 'Masters', 'Enforced Auto-Lock', `Auto-locked ${count} expired account(s)`),
    }));
    showToast(`Auto-locked ${count} expired user account${count === 1 ? '' : 's'}.`, 'info');
    return count;
  };

  const syncIcmrDefaultTests = (): number => {
    const { merged, addedCount } = mergeIcmrDefaultTests(state.tests);
    setState((prev) => ({
      ...prev,
      tests: merged,
      auditLogs: pushAudit(
        prev,
        'Masters',
        'Synced ICMR Test Catalog',
        addedCount > 0
          ? `Added ${addedCount} missing ICMR test(s); kept existing customized reference ranges.`
          : 'All ICMR default tests are already present.'
      ),
    }));
    if (addedCount > 0) {
      showToast(`Added ${addedCount} default ICMR test${addedCount === 1 ? '' : 's'}. Existing reference edits were kept.`);
    } else {
      showToast(`All ${merged.length} ICMR default tests are already loaded.`, 'info');
    }
    return addedCount;
  };

  const updateSubscriptionSettings = (settings: SubscriptionSettings) => {
    if (!isDeveloperStrict && settings.autoLockOnExpiry !== state.subscriptionSettings.autoLockOnExpiry) {
      showToast('Only the Developer can change the Auto-Lock on Expiry policy.', 'error');
      return;
    }
    setState((prev) => ({
      ...prev,
      subscriptionSettings: {
        ...settings,
        defaultWarningDays: Math.max(1, Math.min(90, Number(settings.defaultWarningDays) || 15)),
      },
      auditLogs: pushAudit(
        prev,
        'Masters',
        'Updated Subscription Policy',
        `Default reminder: ${settings.defaultWarningDays}d before expiry · Auto-notify: ${settings.autoNotifyEnabled ? 'ON' : 'OFF'} · Auto-lock on expiry: ${settings.autoLockOnExpiry ? 'ON' : 'OFF'}`
      ),
    }));
    showToast(`Default subscription reminder set to ${settings.defaultWarningDays} days before expiry.`);
  };

  const toggleUserLock = (userId: string, locked: boolean, reason = '') => {
    if (!locked && !isDeveloperStrict) {
      showToast('Only the Developer has permission to unlock a locked user account.', 'error');
      return;
    }
    const lockedAt = locked ? nowTimestamp() : '';
    const cleanReason = locked ? reason.trim() || 'Locked by Developer from Masters' : '';
    let matchedName = userId;
    let updatedRecord: LocalAccountRecord | null = null;
    setState((prev) => {
      const targetEmail =
        prev.localAccounts.find((a) => a.userId === userId)?.email?.toLowerCase() ??
        prev.staffUsers.find((u) => u.id === userId)?.email?.toLowerCase() ??
        '';
      const nextLocal = prev.localAccounts.map((a) => {
        if (a.userId === userId || (Boolean(targetEmail) && a.email.toLowerCase() === targetEmail)) {
          matchedName = a.fullName || a.username;
          const merged: LocalAccountRecord = { ...a, locked, lockReason: cleanReason, lockedAt, syncedToSheet: false };
          updatedRecord = merged;
          return merged;
        }
        return a;
      });
      const nextStaff = prev.staffUsers.map((u) => {
        if (u.id === userId || (Boolean(targetEmail) && u.email.toLowerCase() === targetEmail)) {
          matchedName = u.fullName || u.username;
          return { ...u, locked, lockReason: cleanReason, lockedAt };
        }
        return u;
      });
      return {
        ...prev,
        localAccounts: nextLocal,
        staffUsers: nextStaff,
        auditLogs: pushAudit(
          prev,
          'Masters',
          locked ? 'Locked User Account' : 'Developer Unlocked Account',
          `${matchedName}${cleanReason ? ` — ${cleanReason}` : ''}`
        ),
      };
    });
    if (updatedRecord) {
      void pushRecordToSheetInBackground(updatedRecord);
    }
    showToast(locked ? `User locked: ${matchedName}` : `User unlocked by Developer: ${matchedName}`, locked ? 'info' : 'success');
  };

  const updateUserSubscription = (userId: string, expiryDate: string) => {
    let matchedName = userId;
    let updatedRecord: LocalAccountRecord | null = null;
    setState((prev) => {
      const targetEmail =
        prev.localAccounts.find((a) => a.userId === userId)?.email?.toLowerCase() ??
        prev.staffUsers.find((u) => u.id === userId)?.email?.toLowerCase() ??
        '';
      const nextLocal = prev.localAccounts.map((a) => {
        if (a.userId === userId || (Boolean(targetEmail) && a.email.toLowerCase() === targetEmail)) {
          matchedName = a.fullName || a.username;
          const merged: LocalAccountRecord = { ...a, subscriptionEndDate: expiryDate, syncedToSheet: false };
          updatedRecord = merged;
          return merged;
        }
        return a;
      });
      const nextStaff = prev.staffUsers.map((u) => {
        if (u.id === userId || (Boolean(targetEmail) && u.email.toLowerCase() === targetEmail)) {
          matchedName = u.fullName || u.username;
          return { ...u, subscriptionEndDate: expiryDate };
        }
        return u;
      });
      return {
        ...prev,
        localAccounts: nextLocal,
        staffUsers: nextStaff,
        auditLogs: pushAudit(
          prev,
          'Masters',
          'Updated Subscription Expiry',
          `${matchedName} → ${expiryDate || 'Cleared'}`
        ),
      };
    });
    if (updatedRecord) {
      void pushRecordToSheetInBackground(updatedRecord);
    }
    showToast(expiryDate ? `Subscription expiry updated to ${expiryDate}.` : 'Subscription expiry date cleared.');
  };

  const sendSubscriptionNotification = (userId: string) => {
    const localMatch = state.localAccounts.find((a) => a.userId === userId);
    const staffMatch = state.staffUsers.find((u) => u.id === userId);
    const target = localMatch
      ? {
          userId: localMatch.userId,
          username: localMatch.username,
          fullName: localMatch.fullName,
          email: localMatch.email,
          expiryDate: localMatch.subscriptionEndDate ?? '',
        }
      : staffMatch
        ? {
            userId: staffMatch.id,
            username: staffMatch.username,
            fullName: staffMatch.fullName,
            email: staffMatch.email,
            expiryDate: staffMatch.subscriptionEndDate ?? '',
          }
        : null;
    if (!target || !target.expiryDate) {
      showToast('Set a subscription expiry date for this user first.', 'error');
      return;
    }
    const daysLeft = daysUntilExpiry(target.expiryDate) ?? 0;
    const notif = buildSubNotification(target, daysLeft, false);
    const stamp = nowTimestamp();
    setState((prev) => ({
      ...prev,
      subscriptionNotifications: [notif, ...prev.subscriptionNotifications].slice(0, 200),
      localAccounts: prev.localAccounts.map((a) => (a.userId === userId ? { ...a, lastNotifiedAt: stamp } : a)),
      staffUsers: prev.staffUsers.map((u) => (u.id === userId ? { ...u, lastNotifiedAt: stamp } : u)),
      auditLogs: pushAudit(
        prev,
        'Users',
        'Sent Subscription Reminder',
        `Notified ${target.fullName} (${target.email}) — expiry ${target.expiryDate}`
      ),
    }));
    showToast(`Expiry notification sent to ${target.fullName}.`);
  };

  const sendAllExpiringNotifications = (): number => {
    const warningDays = Math.max(1, state.subscriptionSettings.defaultWarningDays || 15);
    const map = new Map<string, { userId: string; username: string; fullName: string; email: string; expiryDate: string }>();
    state.localAccounts.forEach((a) => {
      if (a.subscriptionEndDate) {
        map.set(a.email.toLowerCase(), {
          userId: a.userId,
          username: a.username,
          fullName: a.fullName,
          email: a.email,
          expiryDate: a.subscriptionEndDate,
        });
      }
    });
    state.staffUsers.forEach((u) => {
      if (u.subscriptionEndDate && !map.has(u.email.toLowerCase())) {
        map.set(u.email.toLowerCase(), {
          userId: u.id,
          username: u.username,
          fullName: u.fullName,
          email: u.email,
          expiryDate: u.subscriptionEndDate,
        });
      }
    });
    const sent: SubscriptionNotification[] = [];
    map.forEach((u) => {
      const daysLeft = daysUntilExpiry(u.expiryDate);
      if (daysLeft !== null && daysLeft <= warningDays) {
        sent.push(buildSubNotification(u, daysLeft, false));
      }
    });
    if (sent.length === 0) {
      showToast(`No users are expiring within the next ${warningDays} days.`, 'info');
      return 0;
    }
    const stamp = nowTimestamp();
    const sentEmails = new Set(sent.map((n) => n.email.toLowerCase()));
    setState((prev) => ({
      ...prev,
      subscriptionNotifications: [...sent, ...prev.subscriptionNotifications].slice(0, 200),
      localAccounts: prev.localAccounts.map((a) =>
        sentEmails.has(a.email.toLowerCase()) ? { ...a, lastNotifiedAt: stamp } : a
      ),
      staffUsers: prev.staffUsers.map((u) =>
        sentEmails.has(u.email.toLowerCase()) ? { ...u, lastNotifiedAt: stamp } : u
      ),
      auditLogs: pushAudit(
        prev,
        'Masters',
        'Bulk Subscription Reminders',
        `Sent ${sent.length} expiry notification(s) (≤${warningDays}d window)`
      ),
    }));
    showToast(`Sent ${sent.length} subscription expiry notification${sent.length === 1 ? '' : 's'}.`);
    return sent.length;
  };

  const acknowledgeSubscriptionNotification = (id: string) => {
    setState((prev) => ({
      ...prev,
      subscriptionNotifications: prev.subscriptionNotifications.map((n) =>
        n.id === id ? { ...n, acknowledged: true } : n
      ),
    }));
  };

  const deleteSubscriptionNotification = (id: string) => {
    setState((prev) => ({
      ...prev,
      subscriptionNotifications: prev.subscriptionNotifications.filter((n) => n.id !== id),
    }));
  };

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
      isoDate: new Date().toISOString().slice(0, 10),
      billedBy: authSession?.username || currentUser,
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
          dueDate: 'Next 7 days',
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
        auditLogs: pushAudit(
          prev,
          'Billing',
          newBill.status === 'Draft' ? 'Saved Draft Bill' : 'Created Lab Bill',
          `${billNo} for ${newBill.patientName} (₹${newBill.netAmount.toLocaleString('en-IN')})`
        ),
      };
    });
    setSelectedBillId(newBill.id);
    return newBill;
  };

  const openEditBill = (billId: string) => {
    setEditingBillId(billId);
    setActiveRoute('new-bill');
    setActiveTabHint(null);
  };

  const clearEditingBill = () => {
    setEditingBillId('');
  };

  const updateBill: LabSuiteContextValue['updateBill'] = (billId, payload) => {
    let updatedBill: LabBill | null = null;
    setState((prev) => {
      const existing = prev.bills.find((b) => b.id === billId);
      if (!existing) return prev;
      updatedBill = {
        ...existing,
        ...payload,
        id: existing.id,
        billNo: existing.billNo,
        sampleId: existing.sampleId,
        dateTime: existing.dateTime,
        isoDate: existing.isoDate,
        billedBy: existing.billedBy,
      };
      const bills = prev.bills.map((b) => (b.id === billId ? updatedBill! : b));
      const matchedAcc = prev.accounts.find((a) => a.notes?.includes(existing.billNo));
      let nextAccounts = prev.accounts;
      if (updatedBill.balanceDue > 0 || updatedBill.paymentMode === 'IP Credit' || updatedBill.paymentMode === 'TPA Credit') {
        const acctType = updatedBill.visitType === 'IP' ? ('IP Credit' as const) : ('Receivable' as const);
        const acctStatus = updatedBill.balanceDue === 0 ? ('Paid' as const) : updatedBill.paidAmount > 0 ? ('Partial' as const) : ('Pending' as const);
        if (matchedAcc) {
          nextAccounts = prev.accounts.map((a) =>
            a.id === matchedAcc.id
              ? {
                  ...a,
                  partyName: updatedBill!.patientName,
                  accountType: acctType,
                  total: updatedBill!.netAmount,
                  paid: updatedBill!.paidAmount,
                  balanceDue: updatedBill!.balanceDue,
                  status: acctStatus,
                }
              : a
          );
        } else {
          nextAccounts = [
            {
              id: `acc-${Date.now()}`,
              docNo: existing.billNo,
              date: todayFormatted(),
              partyName: updatedBill.patientName,
              accountType: acctType,
              total: updatedBill.netAmount,
              paid: updatedBill.paidAmount,
              balanceDue: updatedBill.balanceDue,
              dueDate: 'Due on discharge / 15 days',
              status: acctStatus,
              notes: `Linked to ${existing.billNo}`,
            },
            ...prev.accounts,
          ];
        }
      } else if (matchedAcc && updatedBill.balanceDue === 0) {
        nextAccounts = prev.accounts.map((a) =>
          a.id === matchedAcc.id
            ? { ...a, partyName: updatedBill!.patientName, total: updatedBill!.netAmount, paid: updatedBill!.paidAmount, balanceDue: 0, status: 'Paid' as const }
            : a
        );
      }

      const nextReports = prev.labReports.map((r) =>
        r.billId === billId || r.billNo === existing.billNo
          ? {
              ...r,
              patientName: updatedBill!.patientName,
              uhid: updatedBill!.uhid,
              age: updatedBill!.age,
              sex: updatedBill!.sex,
              phone: updatedBill!.phone,
              referredDoctor: updatedBill!.referredDoctor,
              referredDept: updatedBill!.referredDept,
            }
          : r
      );

      return {
        ...prev,
        bills,
        accounts: nextAccounts,
        labReports: nextReports,
        auditLogs: pushAudit(
          prev,
          'Billing',
          'Updated Lab Bill',
          `${existing.billNo} for ${updatedBill.patientName} (₹${updatedBill.netAmount.toLocaleString('en-IN')})`
        ),
      };
    });
    setSelectedBillId(billId);
    setEditingBillId('');
    return updatedBill;
  };

  const deleteBill = (billId: string) => {
    setState((prev) => {
      const target = prev.bills.find((b) => b.id === billId);
      if (!target) return prev;
      return {
        ...prev,
        bills: prev.bills.filter((b) => b.id !== billId),
        accounts: prev.accounts.filter((a) => !a.notes?.includes(target.billNo)),
        auditLogs: pushAudit(prev, 'Billing', 'Deleted Lab Bill', `${target.billNo} (${target.patientName})`),
      };
    });
    setSelectedBillId((prev) => (prev === billId ? '' : prev));
    setEditingBillId((prev) => (prev === billId ? '' : prev));
    showToast('Lab bill deleted.', 'info');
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
        user: authSession?.username || currentUser,
        remarks: remarks || 'Manual stock adjustment',
      };
      return {
        ...prev,
        inventory: updated,
        stockMovements: [movement, ...prev.stockMovements],
        auditLogs: pushAudit(
          prev,
          'Inventory',
          'Stock Adjusted',
          `${target.code} (${delta >= 0 ? '+' : ''}${delta}) — ${remarks || 'Manual adjustment'}`
        ),
      };
    });
    showToast('Stock quantity adjusted and saved.');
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
        user: authSession?.username || currentUser,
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
    showToast(`${payload.type} saved successfully.`);
  };

  const updateStockMovement: LabSuiteContextValue['updateStockMovement'] = (movementId, updates) => {
    setState((prev) => {
      const old = prev.stockMovements.find((m) => m.id === movementId);
      if (!old) return prev;
      const next: StockMovement = {
        ...old,
        ...updates,
        id: old.id,
        refNo: old.refNo,
        user: old.user,
      };
      // Reverse old stock impact
      let inv = prev.inventory.map((item) => {
        if (item.code !== old.itemCode) return item;
        if (old.type === 'Purchase Entry') {
          return { ...item, purchased: Math.max(0, item.purchased - old.qty), current: Math.max(0, item.current - old.qty) };
        }
        if (old.type === 'Issue / Sales') {
          return { ...item, issued: Math.max(0, item.issued - old.qty), current: item.current + old.qty };
        }
        if (old.type === 'Purchase Return') {
          return { ...item, returned: Math.max(0, item.returned - old.qty), current: item.current + old.qty };
        }
        if (old.type === 'Issue Return') {
          return { ...item, returned: Math.max(0, item.returned - old.qty), current: Math.max(0, item.current - old.qty) };
        }
        if (old.type === 'Opening Stock') {
          return { ...item, opening: Math.max(0, item.opening - old.qty), current: Math.max(0, item.current - old.qty) };
        }
        return { ...item, adjusted: item.adjusted - old.qty, current: Math.max(0, item.current - old.qty) };
      });
      // Apply new stock impact
      inv = inv.map((item) => {
        if (item.code !== next.itemCode) return item;
        if (next.type === 'Purchase Entry') {
          return { ...item, purchased: item.purchased + next.qty, current: item.current + next.qty };
        }
        if (next.type === 'Issue / Sales') {
          return { ...item, issued: item.issued + next.qty, current: Math.max(0, item.current - next.qty) };
        }
        if (next.type === 'Purchase Return') {
          return { ...item, returned: item.returned + next.qty, current: Math.max(0, item.current - next.qty) };
        }
        if (next.type === 'Issue Return') {
          return { ...item, returned: item.returned + next.qty, current: item.current + next.qty };
        }
        if (next.type === 'Opening Stock') {
          return { ...item, opening: item.opening + next.qty, current: item.current + next.qty };
        }
        return { ...item, adjusted: item.adjusted + next.qty, current: Math.max(0, item.current + next.qty) };
      });

      return {
        ...prev,
        inventory: inv,
        stockMovements: prev.stockMovements.map((m) => (m.id === movementId ? next : m)),
        auditLogs: pushAudit(prev, 'Inventory', `Updated ${next.type}`, `${next.refNo}: ${next.itemCode} (Qty ${next.qty})`),
      };
    });
    showToast('Stock movement updated successfully.');
  };

  const deleteStockMovement = (movementId: string) => {
    setState((prev) => {
      const target = prev.stockMovements.find((m) => m.id === movementId);
      if (!target) return prev;
      const updatedInv = prev.inventory.map((item) => {
        if (item.code !== target.itemCode) return item;
        if (target.type === 'Purchase Entry') {
          return { ...item, purchased: Math.max(0, item.purchased - target.qty), current: Math.max(0, item.current - target.qty) };
        }
        if (target.type === 'Issue / Sales') {
          return { ...item, issued: Math.max(0, item.issued - target.qty), current: item.current + target.qty };
        }
        if (target.type === 'Opening Stock') {
          return { ...item, opening: Math.max(0, item.opening - target.qty), current: Math.max(0, item.current - target.qty) };
        }
        return { ...item, adjusted: item.adjusted - target.qty, current: Math.max(0, item.current - target.qty) };
      });
      return {
        ...prev,
        inventory: updatedInv,
        stockMovements: prev.stockMovements.filter((m) => m.id !== movementId),
        auditLogs: pushAudit(prev, 'Inventory', 'Deleted Stock Movement', `${target.refNo} (${target.itemCode})`),
      };
    });
    showToast('Stock movement entry deleted.', 'info');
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
    showToast('Purchase Order saved successfully.');
  };

  const updatePurchaseOrder: LabSuiteContextValue['updatePurchaseOrder'] = (poId, updates) => {
    setState((prev) => {
      const old = prev.purchaseOrders.find((p) => p.id === poId);
      if (!old) return prev;
      const next: PurchaseOrder = {
        ...old,
        ...updates,
        id: old.id,
        poNo: old.poNo,
      };
      return {
        ...prev,
        purchaseOrders: prev.purchaseOrders.map((p) => (p.id === poId ? next : p)),
        auditLogs: pushAudit(
          prev,
          'Inventory',
          'Purchase Order Updated',
          `${next.poNo} — ${next.supplier} (${next.itemName} x ${next.qty})`
        ),
      };
    });
    showToast('Purchase Order updated and saved.');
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
        user: authSession?.username || currentUser,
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
        dueDate: 'Next 30 days',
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

  const deletePurchaseOrder = (poId: string) => {
    setState((prev) => {
      const target = prev.purchaseOrders.find((p) => p.id === poId);
      if (!target) return prev;
      return {
        ...prev,
        purchaseOrders: prev.purchaseOrders.filter((p) => p.id !== poId),
        auditLogs: pushAudit(prev, 'Inventory', 'Deleted Purchase Order', `${target.poNo} (${target.itemName})`),
      };
    });
    showToast('Purchase Order deleted.', 'info');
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
        createdBy: authSession?.username || currentUser,
      };
      return {
        ...prev,
        accounts: updatedAccounts,
        vouchers: [voucher, ...prev.vouchers],
        billSeries: { ...prev.billSeries, voucherNextNo: prev.billSeries.voucherNextNo + 1 },
        auditLogs: pushAudit(
          prev,
          'Accounts',
          `${voucher.voucherType} Posted`,
          `${voucherNo} for ${target.partyName} (₹${clamped.toLocaleString('en-IN')})`
        ),
      };
    });
    showToast('Settlement saved and voucher generated.');
  };

  const deleteAccount = (accountId: string) => {
    setState((prev) => {
      const target = prev.accounts.find((a) => a.id === accountId);
      if (!target) return prev;
      return {
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== accountId),
        auditLogs: pushAudit(prev, 'Accounts', 'Deleted Account Entry', `${target.docNo} (${target.partyName})`),
      };
    });
    showToast('Account entry deleted.', 'info');
  };

  const addVoucher: LabSuiteContextValue['addVoucher'] = (payload) => {
    setState((prev) => {
      const voucherNo = `${prev.billSeries.voucherPrefix}${prev.billSeries.voucherNextNo}`;
      const voucher: VoucherEntry = {
        ...payload,
        id: `v-${Date.now()}`,
        voucherNo,
        date: todayFormatted(),
        createdBy: authSession?.username || currentUser,
      };
      return {
        ...prev,
        vouchers: [voucher, ...prev.vouchers],
        billSeries: { ...prev.billSeries, voucherNextNo: prev.billSeries.voucherNextNo + 1 },
        auditLogs: pushAudit(prev, 'Accounts', 'Voucher Entry', `${voucherNo} (${payload.voucherType}) — ${payload.partyName}`),
      };
    });
    showToast('Voucher entry saved.');
  };

  const deleteVoucher = (voucherId: string) => {
    setState((prev) => {
      const target = prev.vouchers.find((v) => v.id === voucherId);
      if (!target) return prev;
      return {
        ...prev,
        vouchers: prev.vouchers.filter((v) => v.id !== voucherId),
        auditLogs: pushAudit(prev, 'Accounts', 'Deleted Voucher', `${target.voucherNo} (${target.partyName})`),
      };
    });
    showToast('Voucher deleted.', 'info');
  };

  const saveTest: LabSuiteContextValue['saveTest'] = (test) => {
    const saved: LabTestMaster = {
      ...test,
      id: test.id && state.tests.some((t) => t.id === test.id) ? test.id : `t-${Date.now()}`,
    } as LabTestMaster;
    setState((prev) => {
      const exists = prev.tests.some((t) => t.id === saved.id);
      const tests = exists ? prev.tests.map((t) => (t.id === saved.id ? saved : t)) : [saved, ...prev.tests];
      return {
        ...prev,
        tests,
        auditLogs: pushAudit(
          prev,
          'Masters',
          exists ? 'Updated Test Master' : 'Added Test Master',
          `${saved.code} — ${saved.name}`
        ),
      };
    });
    showToast(`Test ${saved.code} saved to catalog & report templates.`);
    return saved;
  };

  const deleteTest = (testId: string) => {
    setState((prev) => {
      const target = prev.tests.find((t) => t.id === testId);
      if (!target) return prev;
      return {
        ...prev,
        tests: prev.tests.filter((t) => t.id !== testId),
        auditLogs: pushAudit(prev, 'Masters', 'Deleted Test', `${target.code} — ${target.name}`),
      };
    });
    showToast('Lab test deleted.', 'info');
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

  const deleteDoctor = (doctorId: string) => {
    setState((prev) => {
      const target = prev.doctors.find((d) => d.id === doctorId);
      if (!target) return prev;
      return {
        ...prev,
        doctors: prev.doctors.filter((d) => d.id !== doctorId),
        auditLogs: pushAudit(prev, 'Masters', 'Deleted Doctor', target.name),
      };
    });
    showToast('Doctor deleted.', 'info');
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

  const deleteSupplier = (supplierId: string) => {
    setState((prev) => {
      const target = prev.suppliers.find((s) => s.id === supplierId);
      if (!target) return prev;
      return {
        ...prev,
        suppliers: prev.suppliers.filter((s) => s.id !== supplierId),
        auditLogs: pushAudit(prev, 'Masters', 'Deleted Supplier', target.name),
      };
    });
    showToast('Supplier deleted.', 'info');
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

  const deleteDepartment = (deptId: string) => {
    setState((prev) => {
      const target = prev.departments.find((d) => d.id === deptId);
      if (!target) return prev;
      return {
        ...prev,
        departments: prev.departments.filter((d) => d.id !== deptId),
        auditLogs: pushAudit(prev, 'Masters', 'Deleted Department', target.name),
      };
    });
    showToast('Department deleted.', 'info');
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
        auditLogs: pushAudit(
          prev,
          'Masters',
          exists ? 'Updated Reagent Item' : 'Added Reagent Item',
          `${item.code} — ${item.name}`
        ),
      };
    });
    showToast(`Reagent ${item.code} saved.`);
  };

  const deleteInventoryItem = (itemId: string) => {
    setState((prev) => {
      const target = prev.inventory.find((i) => i.id === itemId);
      if (!target) return prev;
      return {
        ...prev,
        inventory: prev.inventory.filter((i) => i.id !== itemId),
        auditLogs: pushAudit(prev, 'Masters', 'Deleted Reagent', `${target.code} — ${target.name}`),
      };
    });
    showToast('Reagent removed from master catalog.', 'info');
  };

  const addStaffUser: LabSuiteContextValue['addStaffUser'] = (user) => {
    const trialEnd =
      user.subscriptionEndDate || (user.role === 'Developer' ? '' : addDaysIso(undefined, DEFAULT_TRIAL_DAYS));
    setState((prev) => ({
      ...prev,
      staffUsers: [
        { ...user, id: `u-${Date.now()}`, lastActive: 'Just added', subscriptionEndDate: trialEnd, loginCount: 0 },
        ...prev.staffUsers,
      ],
      auditLogs: pushAudit(prev, 'Admin', 'Added Staff User', `${user.username} (${user.role})`),
    }));
    showToast(`Staff account ${user.username} saved${trialEnd ? ` (15-day trial until ${trialEnd})` : ''}.`);
  };

  const toggleStaffActive = (userId: string) => {
    setState((prev) => ({
      ...prev,
      staffUsers: prev.staffUsers.map((u) => (u.id === userId ? { ...u, active: !u.active } : u)),
      auditLogs: pushAudit(prev, 'Admin', 'Toggled User Status', `Updated account status for ID ${userId}`),
    }));
    showToast('User account status updated.');
  };

  const deleteStaffUser = (userId: string) => {
    setState((prev) => {
      const target = prev.staffUsers.find((u) => u.id === userId);
      return {
        ...prev,
        staffUsers: prev.staffUsers.filter((u) => u.id !== userId),
        auditLogs: pushAudit(prev, 'Admin', 'Deleted Staff User', target ? target.username : userId),
      };
    });
    showToast('Staff user deleted.', 'info');
  };

  const toggleRolePermission = (role: UserRole, key: keyof Omit<RolePermission, 'role'>) => {
    if ((role === 'Super Admin' || role === 'Developer') && key === 'admin') return;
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
    showToast('Hospital profile & GSTIN saved.');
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
        : `Report ${report.reportNo} saved.`
    );
  };

  const deleteLabReport = (reportId: string) => {
    setState((prev) => {
      const target = prev.labReports.find((r) => r.id === reportId);
      if (!target) return prev;
      return {
        ...prev,
        labReports: prev.labReports.filter((r) => r.id !== reportId),
        auditLogs: pushAudit(prev, 'Lab Reports', 'Deleted Lab Report', `${target.reportNo} (${target.patientName})`),
      };
    });
    setSelectedReportId((prev) => (prev === reportId ? '' : prev));
    showToast('Lab report deleted.', 'info');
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
      patientName: payload.patientName.trim() || 'Patient Report',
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

    // Only flag overdue once at least one QC entry exists, or keep baseline reminders gentle.
    if (state.qcEntries.length === 0) return alerts;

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
            severity: 'warning',
            department: dept.name,
            analyzer: dept.analyzer,
            title: `No QC Recorded — ${dept.name}`,
            message: `${dept.analyzer} has no IQC entry on record. Perform baseline control run.`,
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
    showToast('QC entry deleted.', 'info');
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
    showToast('QC overdue notification threshold saved.');
  };

  const setSheetsSpreadsheetId = (id: string) => {
    setState((prev) => ({
      ...prev,
      sheetsSpreadsheetId: id.trim(),
    }));
  };

  const clearTransactionData = () => {
    setState((prev) => ({
      ...prev,
      bills: [],
      labReports: [],
      purchaseOrders: [],
      stockMovements: [],
      accounts: [],
      vouchers: [],
      qcEntries: [],
      auditLogs: [],
      inventory: zeroInventoryQuantities(prev.inventory),
      billSeries: initialBillSeries,
    }));
    setSelectedBillId('');
    setSelectedReportId('');
    showToast('Patient data and reagent purchase history cleared. All masters and templates kept.', 'info');
  };

  const resetAllData = () => {
    const enrichedTests = initialTests.map(attachDefaultIndianTemplate);
    const demoState: PersistedState = {
      cleanDataVersion: CLEAN_DATA_VERSION,
      bills: initialBills,
      inventory: initialInventory.map((i) => ({ ...i })),
      purchaseOrders: initialPurchaseOrders,
      stockMovements: initialStockMovements,
      accounts: initialAccounts,
      vouchers: initialVouchers,
      tests: enrichedTests,
      labReports: createInitialLabReports(enrichedTests),
      qcEntries: createInitialQCEntries(),
      qcSettings: initialQCSettings,
      sheetsSpreadsheetId: state.sheetsSpreadsheetId,
      doctors: initialDoctors,
      suppliers: initialSuppliers,
      departments: initialDepartments,
      staffUsers: initialStaffUsers,
      rolePermissions: ensureDeveloperPermission(initialRolePermissions),
      hospitalProfile: initialHospitalProfile,
      billSeries: initialBillSeries,
      auditLogs: initialAuditLogs,
      localAccounts: state.localAccounts,
      subscriptionSettings: state.subscriptionSettings,
      subscriptionNotifications: state.subscriptionNotifications,
      totalLoginEvents: state.totalLoginEvents,
    };
    setState(demoState);
    setSelectedBillId(demoState.bills[0]?.id ?? '');
    setSelectedReportId(demoState.labReports[0]?.id ?? '');
    setActiveRoute('dashboard');
    showToast('Sample hospital data loaded for testing.', 'info');
  };

  return (
    <LabSuiteContext.Provider
      value={{
        ...state,
        activeRoute,
        activeTabHint,
        selectedBillId,
        editingBillId,
        selectedReportId,
        currentUser,
        setCurrentUser,
        authSession,
        signInSession,
        signOutSession,
        isDeveloperMode,
        isDeveloperStrict,
        setDeveloperPreview,
        addLocalAccount,
        updateLocalAccount,
        deleteLocalAccount,
        markLocalAccountsSynced,
        syncFromSheetProfiles,
        recordUserLogin,
        updateUserPassword,
        syncAllUnsyncedToSheet,
        lastSheetSyncAt,
        updateSubscriptionSettings,
        toggleUserLock,
        enforceAutoLockNow,
        syncIcmrDefaultTests,
        updateUserSubscription,
        sendSubscriptionNotification,
        sendAllExpiringNotifications,
        acknowledgeSubscriptionNotification,
        deleteSubscriptionNotification,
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
        deleteLabReport,
        createReportFromBill,
        createReportForTests,
        showToast,
        clearToast: () => setToast(null),
        addBill,
        updateBill,
        openEditBill,
        clearEditingBill,
        deleteBill,
        adjustStock,
        addStockMovement,
        updateStockMovement,
        deleteStockMovement,
        addPurchaseOrder,
        updatePurchaseOrder,
        receivePurchaseOrder,
        deletePurchaseOrder,
        recordAccountPayment,
        deleteAccount,
        addVoucher,
        deleteVoucher,
        saveTest,
        deleteTest,
        saveDoctor,
        deleteDoctor,
        saveSupplier,
        deleteSupplier,
        saveDepartment,
        deleteDepartment,
        saveInventoryItem,
        deleteInventoryItem,
        addStaffUser,
        toggleStaffActive,
        deleteStaffUser,
        toggleRolePermission,
        updateHospitalProfile,
        updateBillSeries,
        clearTransactionData,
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
