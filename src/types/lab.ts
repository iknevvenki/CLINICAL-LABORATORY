export type RouteId =
  | 'dashboard'
  | 'new-bill'
  | 'overview'
  | 'print-receipt'
  | 'lab-reports'
  | 'qc-entry'
  | 'user-profiles'
  | 'inventory'
  | 'accounts'
  | 'billing-detail'
  | 'collection-reports'
  | 'inventory-analytics'
  | 'operational-reports'
  | 'masters'
  | 'admin';

export type VisitType = 'OP' | 'IP' | 'Lab';
export type PaymentMode = 'Cash' | 'UPI' | 'Card' | 'IP Credit' | 'TPA Credit';
export type BillStatus = 'Paid' | 'Pending' | 'Overdue' | 'Draft';
export type PriorityType = 'Routine' | 'Urgent' | 'STAT';

export interface LabTestParameter {
  id: string;
  name: string;
  unit: string;
  refRangeMale: string;
  refRangeFemale: string;
  lowNormal?: number;
  highNormal?: number;
  lowNormalFemale?: number;
  highNormalFemale?: number;
  method?: string;
}

export interface LabTestMaster {
  id: string;
  code: string;
  name: string;
  section: string;
  sampleType: string;
  specimenContainer?: string;
  tat: string;
  opRate: number;
  ipRate: number;
  gstPercent: number;
  active: boolean;
  parameters?: LabTestParameter[];
  interpretationNote?: string;
}

export type ResultFlag = 'Normal' | 'Low' | 'High' | 'Abnormal' | 'Pending';

export interface LabReportResultItem {
  paramId: string;
  name: string;
  value: string;
  unit: string;
  refRange: string;
  lowNormal?: number;
  highNormal?: number;
  flag: ResultFlag;
  method?: string;
}

export interface LabReportTestSection {
  testCode: string;
  testName: string;
  section: string;
  sampleType: string;
  results: LabReportResultItem[];
  interpretationNote?: string;
}

export interface LabReport {
  id: string;
  reportNo: string;
  billId?: string;
  billNo: string;
  sampleId: string;
  uhid: string;
  patientName: string;
  age: number;
  sex: 'Male' | 'Female' | 'Other';
  phone: string;
  referredDoctor: string;
  referredDept: string;
  sampleCollectedAt: string;
  reportedAt: string;
  status: 'Pending' | 'Draft' | 'Verified';
  verifiedBy: string;
  tests: LabReportTestSection[];
  remarks?: string;
}

export interface DoctorMaster {
  id: string;
  code: string;
  name: string;
  department: string;
  qualification: string;
  phone: string;
  referralCommissionPercent: number;
  active: boolean;
}

export interface SupplierMaster {
  id: string;
  code: string;
  name: string;
  gstin: string;
  contactPerson: string;
  phone: string;
  email: string;
  creditDays: number;
  active: boolean;
}

export interface DepartmentMaster {
  id: string;
  code: string;
  name: string;
  headOfDept: string;
  analyzer: string;
  active: boolean;
}

export interface BillItem {
  testId: string;
  code: string;
  name: string;
  section: string;
  qty: number;
  rate: number;
  discount: number;
  net: number;
}

export interface LabBill {
  id: string;
  billNo: string;
  sampleId: string;
  uhid: string;
  dateTime: string;
  isoDate: string;
  patientName: string;
  age: number;
  sex: 'Male' | 'Female' | 'Other';
  phone: string;
  visitType: VisitType;
  wardBed?: string;
  priority: PriorityType;
  referredDoctor: string;
  referredDept: string;
  items: BillItem[];
  grossAmount: number;
  totalDiscount: number;
  netAmount: number;
  paidAmount: number;
  balanceDue: number;
  paymentMode: PaymentMode;
  paymentRef?: string;
  status: BillStatus;
  billedBy: string;
  provisionalNotes?: string;
}

export type StockStatus = 'In Stock' | 'Low Stock' | 'Expiring Soon' | 'Out of Stock';

export interface InventoryItem {
  id: string;
  code: string;
  name: string;
  category: string;
  hsnCode: string;
  gstPercent: number;
  batchNo: string;
  expiryDate: string;
  supplier: string;
  unit: string;
  reorderLevel: number;
  opening: number;
  purchased: number;
  issued: number;
  returned: number;
  adjusted: number;
  current: number;
  unitValue: number;
  testsPerUnit?: number;
  usagePerTest?: number;
  usageUnit?: string;
  linkedTestCode?: string;
}

export interface PurchaseOrder {
  id: string;
  poNo: string;
  date: string;
  supplier: string;
  itemsCount: number;
  itemCode: string;
  itemName: string;
  qty: number;
  unitRate: number;
  gstPercent: number;
  totalAmount: number;
  status: 'Open' | 'Approved' | 'Received' | 'Cancelled';
}

export interface StockMovement {
  id: string;
  refNo: string;
  date: string;
  type: 'Purchase Entry' | 'Issue / Sales' | 'Purchase Return' | 'Issue Return' | 'Opening Stock' | 'Adjustment';
  itemCode: string;
  itemName: string;
  batchNo: string;
  qty: number;
  partyOrSection: string;
  unitRate: number;
  totalValue: number;
  user: string;
  remarks: string;
}

export type AccountType = 'Receivable' | 'Payable' | 'IP Credit';
export type AccountStatus = 'Paid' | 'Partial' | 'Overdue' | 'Pending';

export interface AccountEntry {
  id: string;
  docNo: string;
  date: string;
  partyName: string;
  accountType: AccountType;
  total: number;
  paid: number;
  balanceDue: number;
  dueDate: string;
  status: AccountStatus;
  notes?: string;
}

export interface VoucherEntry {
  id: string;
  voucherNo: string;
  date: string;
  voucherType: 'Receipt' | 'Payment' | 'Journal' | 'Contra';
  partyName: string;
  paymentMode: string;
  amount: number;
  reference: string;
  narration: string;
  createdBy: string;
}

export type UserRole =
  | 'Developer'
  | 'Super Admin'
  | 'Billing Lead'
  | 'Lab Tech'
  | 'Accountant'
  | 'Pharmacist / Store';

export interface StaffUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  department: string;
  email: string;
  lastActive: string;
  active: boolean;
  locked?: boolean;
  lockReason?: string;
  lockedAt?: string;
  subscriptionEndDate?: string; // ISO YYYY-MM-DD
  lastNotifiedAt?: string;
  loginCount?: number;
  passwordUpdatedAt?: string;
}

export interface RolePermission {
  role: UserRole;
  billing: boolean;
  inventory: boolean;
  accounts: boolean;
  reports: boolean;
  masters: boolean;
  admin: boolean;
}

export interface HospitalProfile {
  name: string;
  tagline: string;
  accreditation: string;
  address: string;
  gstin: string;
  phone: string;
  email: string;
  nablCertNo: string;
  reportReadyHours: number;
}

export interface BillSeriesConfig {
  labBillPrefix: string;
  labBillNextNo: number;
  samplePrefix: string;
  sampleNextNo: number;
  poPrefix: string;
  poNextNo: number;
  voucherPrefix: string;
  voucherNextNo: number;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  user: string;
  module: string;
  action: string;
  details: string;
}

export type QCStatus = 'In Control' | 'Warning' | 'Out of Control';

export interface QCCorrectionEntry {
  correctedDate: string;
  rootCause: string;
  actionTaken: string;
  correctedBy: string;
  verified: boolean;
}

export interface QCRunEntry {
  id: string;
  date: string; // YYYY-MM-DD
  time: string;
  department: string;
  analyzer: string;
  analyte: string;
  unit: string;
  controlLevel: 'L1' | 'L2' | 'L3';
  lotNo: string;
  expectedMean: number;
  sd: number;
  observedValue: number;
  zScore: number;
  rule: string;
  status: QCStatus;
  performedBy: string;
  remarks: string;
  correction?: QCCorrectionEntry;
}

export interface QCSettings {
  overdueThresholdDays: number;
  criticalThresholdDays: number;
}

export interface QCAlertItem {
  id: string;
  type: 'overdue' | 'pending-correction';
  severity: 'critical' | 'high' | 'warning';
  department: string;
  analyzer: string;
  title: string;
  message: string;
  lastDate: string;
  daysElapsed: number;
  qcEntryId?: string;
}

export type SheetUserStatus = 'Active' | 'Pending' | 'Inactive' | 'Rejected';

export interface SheetUserProfile {
  rowIndex: number; // 1-based Google Sheet row number (row 1 is headers)
  userId: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  department: string;
  phone: string;
  passwordHash: string; // salted PBKDF2-SHA256 hex (never plaintext)
  passwordSalt: string; // 16-byte random salt hex
  status: SheetUserStatus;
  createdAt: string;
  lastLogin: string;
  approvedBy?: string;
  notes?: string;
  locked?: boolean;
  lockReason?: string;
  subscriptionEndDate?: string; // ISO YYYY-MM-DD
  lastNotifiedAt?: string;
  passwordUpdatedAt?: string;
  loginCount?: number;
}

export interface SubscriptionSettings {
  defaultWarningDays: number; // default: 15 days
  autoNotifyEnabled: boolean; // auto-send reminders within warning window
  autoLockOnExpiry: boolean; // prevent login once subscription has expired
}

export interface SubscriptionNotification {
  id: string;
  userId: string;
  username: string;
  fullName: string;
  email: string;
  expiryDate: string; // YYYY-MM-DD
  daysRemaining: number; // negative if already expired
  severity: 'expired' | 'critical' | 'warning';
  sentAt: string;
  autoSent: boolean;
  acknowledged: boolean;
  message: string;
}

export interface AuthSession {
  userId: string;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  department: string;
  authProvider: 'google' | 'sheet' | 'local';
  isDeveloper: boolean;
  phone?: string;
}
