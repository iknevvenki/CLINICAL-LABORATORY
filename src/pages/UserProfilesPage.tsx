import React, { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlock,
  UserPlus,
  Users,
} from 'lucide-react';
import { addDaysIso, daysUntilExpiry, DEFAULT_TRIAL_DAYS, useLabSuite } from '../context/LabSuiteContext';
import { nowTimestamp } from '../utils/format';
import {
  clearAccessToken,
  getAccessToken,
  googleLogout,
  googleSignIn,
  initGoogleAuth,
} from '../lib/googleAuth';
import { hashPassword, passwordStrengthLabel, verifyPassword } from '../lib/crypto';
import {
  appendUserProfiles,
  AuthExpiredError,
  createUsersSpreadsheet,
  deleteUserProfileRow,
  extractSpreadsheetId,
  fetchUserProfiles,
  updateUserProfileRow,
} from '../lib/sheetsUsersService';
import type { SheetUserProfile, UserRole } from '../types/lab';
import { Modal, PageTabs, StatusLabel } from '../components/ui/CommonUI';
import { SubscriptionNotificationsPanel } from '../components/users/SubscriptionNotificationsPanel';

const TABS = ['User Profiles (Sheet)', 'Add Multiple Users', 'Staff Login'];
const ROLES: UserRole[] = [
  'Lab Tech',
  'Billing Lead',
  'Accountant',
  'Pharmacist / Store',
  'Super Admin',
  'Developer',
];

interface DraftUserRow {
  tempId: string;
  username: string;
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
  department: string;
  phone: string;
  subscriptionEndDate: string;
}

const emptyDraftRow = (): DraftUserRow => ({
  tempId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  username: '',
  email: '',
  password: '',
  fullName: '',
  role: 'Lab Tech',
  department: 'Biochemistry',
  phone: '',
  subscriptionEndDate: addDaysIso(undefined, DEFAULT_TRIAL_DAYS),
});

interface PendingConfirm {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
}

const GoogleSignInButton: React.FC<{ onClick: () => void; loading: boolean }> = ({ onClick, loading }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={loading}
    className="inline-flex items-center justify-center gap-3 px-5 py-2.5 rounded-[4px] bg-white border border-[#747775] text-[#1F1F1F] text-[14px] font-medium hover:bg-[#F8FAFC] active:bg-[#F1F5F9] transition-colors shadow-sm disabled:opacity-60 cursor-pointer"
  >
    <svg viewBox="0 0 48 48" className="w-5 h-5 shrink-0" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
    <span>{loading ? 'Connecting to Google...' : 'Sign in with Google'}</span>
  </button>
);

export const UserProfilesPage: React.FC = () => {
  const {
    sheetsSpreadsheetId,
    setSheetsSpreadsheetId,
    departments,
    currentUser,
    setCurrentUser,
    authSession,
    isDeveloperMode,
    isDeveloperStrict,
    localAccounts,
    updateLocalAccount,
    deleteLocalAccount,
    markLocalAccountsSynced,
    syncFromSheetProfiles,
    syncAllUnsyncedToSheet,
    updateUserPassword,
    lastSheetSyncAt,
    subscriptionSettings,
    toggleUserLock,
    updateUserSubscription,
    sendSubscriptionNotification,
    showToast,
  } = useLabSuite();

  const [roleSelections, setRoleSelections] = useState<Record<string, UserRole>>({});

  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<string>(TABS[0]);
  const [sheetInput, setSheetInput] = useState(sheetsSpreadsheetId);
  const [sheetTitle, setSheetTitle] = useState('');
  const [sheetTabName, setSheetTabName] = useState('');
  const [sheetTabId, setSheetTabId] = useState<number>(0);
  const [profiles, setProfiles] = useState<SheetUserProfile[]>([]);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [busyMutation, setBusyMutation] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);

  // Multiple user draft rows
  const [draftRows, setDraftRows] = useState<DraftUserRow[]>([emptyDraftRow(), emptyDraftRow()]);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<SheetUserProfile | null>(null);
  const [newPassword, setNewPassword] = useState('');

  // Login tester state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginShowPwd, setLoginShowPwd] = useState(false);
  const [loginResult, setLoginResult] = useState<{ ok: boolean; message: string; profile?: SheetUserProfile } | null>(null);

  // Confirmation modal for every mutating Sheets operation
  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null);

  useEffect(() => {
    setSheetInput(sheetsSpreadsheetId);
  }, [sheetsSpreadsheetId]);

  const handleAuthExpired = useCallback(() => {
    clearAccessToken();
    setNeedsAuth(true);
    setAuthNotice('Your Google Sheets session expired. Please sign in with Google again.');
  }, []);

  const loadProfiles = useCallback(
    async (spreadsheetId: string, tokenOverride?: string) => {
      const cleanId = extractSpreadsheetId(spreadsheetId);
      const token = tokenOverride ?? getAccessToken();
      if (!token || !cleanId) return;
      setLoadingSheet(true);
      setSheetError(null);
      try {
        const { meta, profiles: rows } = await fetchUserProfiles(token, cleanId);
        setSheetTitle(meta.title);
        setSheetTabName(meta.firstSheetTitle);
        setSheetTabId(meta.firstSheetId);
        setProfiles(rows);
        syncFromSheetProfiles(rows);
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          handleAuthExpired();
        } else {
          setSheetError(err instanceof Error ? err.message : 'Unable to load spreadsheet rows.');
        }
      } finally {
        setLoadingSheet(false);
      }
    },
    [handleAuthExpired, syncFromSheetProfiles]
  );

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (signedInUser, token) => {
        setGoogleUser(signedInUser);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        if (sheetsSpreadsheetId) {
          void (async () => {
            await syncAllUnsyncedToSheet();
            await loadProfiles(sheetsSpreadsheetId, token);
          })();
        }
      },
      () => {
        setGoogleUser(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, [loadProfiles, sheetsSpreadsheetId, syncAllUnsyncedToSheet]);

  // Real-time background Google Sheets polling every 15s while connected
  useEffect(() => {
    if (needsAuth || !sheetsSpreadsheetId) return;
    const timer = window.setInterval(() => {
      const token = getAccessToken();
      if (token) {
        void loadProfiles(sheetsSpreadsheetId, token);
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [loadProfiles, needsAuth, sheetsSpreadsheetId]);

  // Auto-push any newly queued local accounts/password changes to Google Sheets immediately
  useEffect(() => {
    if (needsAuth || !sheetsSpreadsheetId) return;
    if (!localAccounts.some((a) => !a.syncedToSheet)) return;
    const token = getAccessToken();
    if (!token) return;
    void (async () => {
      const count = await syncAllUnsyncedToSheet();
      if (count > 0) {
        await loadProfiles(sheetsSpreadsheetId, token);
      }
    })();
  }, [loadProfiles, localAccounts, needsAuth, sheetsSpreadsheetId, syncAllUnsyncedToSheet]);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const { user, accessToken } = await googleSignIn();
      setGoogleUser(user);
      setNeedsAuth(false);
      if (sheetsSpreadsheetId) {
        await loadProfiles(sheetsSpreadsheetId, accessToken);
      }
      showToast('Connected to Google Sheets.');
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await googleLogout();
    setGoogleUser(null);
    setNeedsAuth(true);
    setProfiles([]);
    setSheetTitle('');
    setSheetTabName('');
    showToast('Disconnected from Google Sheets.', 'info');
  };

  const handleConnectExistingSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = extractSpreadsheetId(sheetInput);
    if (!cleanId) return;
    setSheetsSpreadsheetId(cleanId);
    await loadProfiles(cleanId);
  };

  const requestCreateSpreadsheet = () => {
    setConfirmState({
      title: 'Create New Google Sheet?',
      message:
        'This will create a new spreadsheet titled "GMH Lab Suite - User Login Profiles" in your Google Drive with columns for user profile metadata and salted PBKDF2 password hashes.',
      confirmLabel: 'Create Sheet',
      onConfirm: async () => {
        const token = getAccessToken();
        if (!token) return handleAuthExpired();
        setBusyMutation(true);
        try {
          const created = await createUsersSpreadsheet(token);
          setSheetsSpreadsheetId(created.spreadsheetId);
          setSheetInput(created.spreadsheetId);
          setSheetTitle('GMH Lab Suite - User Login Profiles');
          setSheetTabName(created.sheetTitle);
          setProfiles([]);
          showToast('Created new User Login Profiles Google Sheet.');
          await loadProfiles(created.spreadsheetId, token);
        } catch (err) {
          if (err instanceof AuthExpiredError) handleAuthExpired();
          else setSheetError(err instanceof Error ? err.message : 'Failed to create spreadsheet.');
        } finally {
          setBusyMutation(false);
        }
      },
    });
  };

  const updateDraft = (tempId: string, patch: Partial<DraftUserRow>) => {
    setDraftRows((prev) => prev.map((r) => (r.tempId === tempId ? { ...r, ...patch } : r)));
  };

  const requestSaveMultipleUsers = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetsSpreadsheetId || !sheetTabName) {
      setSheetError('Connect or create a Google Sheet first before adding user profiles.');
      return;
    }
    const valid = draftRows.filter(
      (r) => r.username.trim() && r.email.trim() && r.password.length >= 6
    );
    if (valid.length === 0) {
      showToast('Enter at least one user with username, email, and password (min 6 chars).', 'error');
      return;
    }
    const dupes = valid.filter((r) =>
      profiles.some(
        (p) =>
          p.username.toLowerCase() === r.username.trim().toLowerCase() ||
          p.email.toLowerCase() === r.email.trim().toLowerCase()
      )
    );
    if (dupes.length > 0) {
      showToast(`Username/email already exists in Sheet: ${dupes[0].username}`, 'error');
      return;
    }
    setConfirmState({
      title: `Save ${valid.length} User Profile${valid.length === 1 ? '' : 's'} to Google Sheet?`,
      message: `Will append ${valid.length} row${valid.length === 1 ? '' : 's'} (${valid.map((v) => v.username.trim()).join(', ')}) to "${sheetTitle || 'connected sheet'}". Passwords are hashed with a unique random salt (PBKDF2-SHA256) before writing—plaintext passwords are never stored.`,
      confirmLabel: `Save ${valid.length} User${valid.length === 1 ? '' : 's'}`,
      onConfirm: async () => {
        const token = getAccessToken();
        if (!token) return handleAuthExpired();
        setBusyMutation(true);
        try {
          const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
          const prepared: Array<Omit<SheetUserProfile, 'rowIndex'>> = [];
          for (const row of valid) {
            const { hashHex, saltHex } = await hashPassword(row.password);
            prepared.push({
              userId: `USR-${Date.now().toString().slice(-5)}-${Math.floor(10 + Math.random() * 89)}`,
              username: row.username.trim(),
              email: row.email.trim().toLowerCase(),
              fullName: row.fullName.trim() || row.username.trim(),
              role: row.role,
              department: row.department,
              phone: row.phone.trim(),
              passwordHash: hashHex,
              passwordSalt: saltHex,
              status: 'Active',
              createdAt: now,
              lastLogin: '',
              locked: false,
              lockReason: '',
              subscriptionEndDate:
                row.subscriptionEndDate.trim() ||
                (row.role === 'Developer' ? '' : addDaysIso(undefined, DEFAULT_TRIAL_DAYS)),
              passwordUpdatedAt: now,
              loginCount: 0,
            });
          }
          await appendUserProfiles(token, sheetsSpreadsheetId, sheetTabName, prepared);
          await loadProfiles(sheetsSpreadsheetId, token);
          setDraftRows([emptyDraftRow()]);
          setActiveTab('User Profiles (Sheet)');
          showToast(`Added ${prepared.length} user profile${prepared.length === 1 ? '' : 's'} to Google Sheets.`);
        } catch (err) {
          if (err instanceof AuthExpiredError) handleAuthExpired();
          else setSheetError(err instanceof Error ? err.message : 'Failed to append user profiles.');
        } finally {
          setBusyMutation(false);
        }
      },
    });
  };

  const requestToggleStatus = (profile: SheetUserProfile) => {
    const nextStatus = profile.status === 'Active' ? 'Inactive' : 'Active';
    setConfirmState({
      title: `${nextStatus === 'Active' ? 'Activate' : 'Disable'} User "${profile.username}"?`,
      message: `This will update row ${profile.rowIndex} in "${sheetTitle}" to mark ${profile.email} as ${nextStatus}.`,
      confirmLabel: nextStatus === 'Active' ? 'Activate' : 'Disable',
      danger: nextStatus === 'Inactive',
      onConfirm: async () => {
        const token = getAccessToken();
        if (!token) return handleAuthExpired();
        setBusyMutation(true);
        try {
          await updateUserProfileRow(token, sheetsSpreadsheetId, sheetTabName, {
            ...profile,
            status: nextStatus,
          });
          await loadProfiles(sheetsSpreadsheetId, token);
          showToast(`Updated ${profile.username} to ${nextStatus}.`);
        } catch (err) {
          if (err instanceof AuthExpiredError) handleAuthExpired();
          else setSheetError(err instanceof Error ? err.message : 'Failed to update status.');
        } finally {
          setBusyMutation(false);
        }
      },
    });
  };

  const requestDeleteProfile = (profile: SheetUserProfile) => {
    setConfirmState({
      title: `Delete User "${profile.username}" from Sheet?`,
      message: `This permanently removes row ${profile.rowIndex} (${profile.email}) from "${sheetTitle}". This action cannot be undone.`,
      confirmLabel: 'Delete Row',
      danger: true,
      onConfirm: async () => {
        const token = getAccessToken();
        if (!token) return handleAuthExpired();
        setBusyMutation(true);
        try {
          await deleteUserProfileRow(token, sheetsSpreadsheetId, sheetTabId, profile.rowIndex);
          await loadProfiles(sheetsSpreadsheetId, token);
          showToast(`Removed ${profile.username} from Google Sheet.`, 'info');
        } catch (err) {
          if (err instanceof AuthExpiredError) handleAuthExpired();
          else setSheetError(err instanceof Error ? err.message : 'Failed to delete row.');
        } finally {
          setBusyMutation(false);
        }
      },
    });
  };

  const handleConfirmResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || newPassword.length < 6) {
      showToast('Password must be at least 6 characters.', 'error');
      return;
    }
    const target = resetTarget;
    const pwd = newPassword;
    setResetTarget(null);
    setNewPassword('');
    setConfirmState({
      title: `Reset Password for "${target.username}"?`,
      message: `This updates row ${target.rowIndex} in "${sheetTitle}" with a fresh salted PBKDF2 password hash.`,
      confirmLabel: 'Update Password',
      onConfirm: async () => {
        const token = getAccessToken();
        if (!token) return handleAuthExpired();
        setBusyMutation(true);
        try {
          const { hashHex, saltHex } = await hashPassword(pwd);
          const stamp = nowTimestamp();
          await updateUserProfileRow(token, sheetsSpreadsheetId, sheetTabName, {
            ...target,
            passwordHash: hashHex,
            passwordSalt: saltHex,
            passwordUpdatedAt: stamp,
          });
          await updateUserPassword(target.email || target.userId, hashHex, saltHex);
          await loadProfiles(sheetsSpreadsheetId, token);
          showToast(`Password updated in Google Sheet for ${target.username}.`);
        } catch (err) {
          if (err instanceof AuthExpiredError) handleAuthExpired();
          else setSheetError(err instanceof Error ? err.message : 'Failed to reset password.');
        } finally {
          setBusyMutation(false);
        }
      },
    });
  };

  const handleVerifyStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginResult(null);
    const id = loginIdentifier.trim().toLowerCase();
    const matched = profiles.find(
      (p) => p.username.toLowerCase() === id || p.email.toLowerCase() === id
    );
    if (!matched) {
      setLoginResult({ ok: false, message: 'No matching username or email found in the connected Google Sheet.' });
      return;
    }
    if (matched.status !== 'Active') {
      setLoginResult({ ok: false, message: `Account "${matched.username}" is currently disabled.` });
      return;
    }
    const ok = await verifyPassword(loginPassword, matched.passwordHash, matched.passwordSalt);
    if (!ok) {
      setLoginResult({ ok: false, message: 'Incorrect password. Please try again.' });
      return;
    }
    setCurrentUser(matched.username);
    setLoginResult({
      ok: true,
      message: `Signed in as ${matched.fullName} (${matched.role}). Active desk user updated.`,
      profile: matched,
    });
    setLoginPassword('');
    showToast(`Active session switched to ${matched.username}.`);
  };

  const requestRecordLastLogin = (profile: SheetUserProfile) => {
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
    setConfirmState({
      title: 'Record Last Login in Google Sheet?',
      message: `Update LastLogin timestamp for "${profile.username}" (row ${profile.rowIndex}) to ${now}?`,
      confirmLabel: 'Update Timestamp',
      onConfirm: async () => {
        const token = getAccessToken();
        if (!token) return handleAuthExpired();
        setBusyMutation(true);
        try {
          await updateUserProfileRow(token, sheetsSpreadsheetId, sheetTabName, {
            ...profile,
            lastLogin: now,
          });
          await loadProfiles(sheetsSpreadsheetId, token);
          showToast('Last login timestamp updated in Sheet.');
        } catch (err) {
          if (err instanceof AuthExpiredError) handleAuthExpired();
          else setSheetError(err instanceof Error ? err.message : 'Failed to update last login.');
        } finally {
          setBusyMutation(false);
        }
      },
    });
  };

  if (isCheckingAuth) {
    return (
      <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex items-center justify-center">
        <div className="text-[14px] text-[#475569] flex items-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-[#0C4A6E]" />
          <span>Checking Google Sheets connection...</span>
        </div>
      </main>
    );
  }

  if (needsAuth) {
    return (
      <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        <section>
          <h1 className="text-[24px] font-bold text-[#1E293B] tracking-tight">User Login Profiles (Google Sheets)</h1>
          <p className="text-[14px] text-[#475569]">
            Connect Google Sheets to create, store, and verify multiple lab staff login profiles securely
          </p>
        </section>

        <SubscriptionNotificationsPanel />

        <section className="max-w-xl mx-auto w-full bg-white border border-[#E2E8F0] rounded-xl p-8 clinical-shadow text-center space-y-5 my-4">
          <div className="w-12 h-12 rounded-xl bg-[#ECFDF5] text-[#047857] flex items-center justify-center mx-auto">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h2 className="text-[20px] font-bold text-[#1E293B]">Connect Google Sheets Backend</h2>
            <p className="text-[14px] text-[#475569] leading-relaxed">
              Sign in with your Google account to create or open a spreadsheet that stores staff usernames, email IDs, role credentials, and salted password hashes.
            </p>
          </div>
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3.5 text-left text-[12px] text-[#475569] space-y-1.5">
            <p className="font-semibold text-[#0C4A6E] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#047857]" />
              <span>Security & Data Protection</span>
            </p>
            <p>• Passwords are salted and hashed with PBKDF2-SHA256 before leaving the browser—never stored in plain text.</p>
            <p>• Your Google session token stays in memory only and is cleared on sign-out.</p>
            <p>• Every spreadsheet update, addition, or deletion asks for explicit confirmation first.</p>
          </div>
          {authNotice && (
            <div className="p-3 rounded-lg bg-[#FFF1F2] border border-[#FECDD3] text-[13px] text-[#9F1239] flex items-center gap-2 text-left">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{authNotice}</span>
            </div>
          )}
          <div className="pt-1">
            <GoogleSignInButton onClick={handleGoogleSignIn} loading={isSigningIn} />
          </div>
        </section>

        {/* Developer Local Approval Queue (visible before connecting Google Sheet) */}
        {isDeveloperMode && localAccounts.length > 0 && (
          <section className="bg-white border border-slate-200/80 rounded-xl shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-slate-900">Developer Access Control (Local Queue)</h2>
                <p className="text-[12px] text-slate-500">
                  Approve, assign roles, or delete registered users. Once you connect Google Sheets above, you can sync them straight into your spreadsheet.
                </p>
              </div>
              <StatusLabel
                status={`${localAccounts.filter((a) => a.status === 'Pending').length} Pending`}
                variant={localAccounts.some((a) => a.status === 'Pending') ? 'warning' : 'success'}
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200/80">
                  <tr>
                    <th className="py-3 px-4 text-[12px] font-semibold text-slate-600">Name &amp; Email</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-slate-600">Department</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-slate-600">Assign Role</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-slate-600">Subscription End</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-slate-600">Status &amp; Lock</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-slate-600 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {localAccounts.map((acc) => {
                    const selectedRole = roleSelections[acc.userId] ?? acc.role;
                    return (
                      <tr key={acc.userId} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="text-[13px] font-semibold text-slate-900">{acc.fullName}</p>
                          <p className="text-[12px] text-slate-500 font-mono">{acc.email}</p>
                        </td>
                        <td className="py-3 px-4 text-[12px] text-slate-600">{acc.department}</td>
                        <td className="py-3 px-4">
                          <select
                            value={selectedRole}
                            onChange={(e) => {
                              const nextRole = e.target.value as UserRole;
                              setRoleSelections((prev) => ({ ...prev, [acc.userId]: nextRole }));
                              updateLocalAccount(acc.userId, { role: nextRole });
                              showToast(`Updated role for ${acc.fullName} to ${nextRole}.`);
                            }}
                            className="px-2 py-1 rounded-lg border border-slate-200 text-[12px] bg-white"
                          >
                            {ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="date"
                            value={acc.subscriptionEndDate ?? ''}
                            onChange={(e) => updateUserSubscription(acc.userId, e.target.value)}
                            className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-mono bg-white"
                          />
                          {(() => {
                            const dl = daysUntilExpiry(acc.subscriptionEndDate);
                            if (dl === null) return null;
                            return (
                              <span
                                className={`block text-[10px] font-semibold mt-0.5 ${
                                  dl < 0
                                    ? 'text-rose-700'
                                    : dl <= subscriptionSettings.defaultWarningDays
                                      ? 'text-amber-700'
                                      : 'text-emerald-700'
                                }`}
                              >
                                {dl < 0 ? `Expired ${Math.abs(dl)}d ago` : dl === 0 ? 'Expires today' : `${dl}d left`}
                              </span>
                            );
                          })()}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col gap-1 items-start">
                            <StatusLabel
                              status={acc.status}
                              variant={
                                acc.status === 'Active'
                                  ? 'success'
                                  : acc.status === 'Pending'
                                    ? 'warning'
                                    : 'error'
                              }
                            />
                            {acc.locked && <StatusLabel status="Locked" variant="error" />}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {acc.role !== 'Developer' && (
                              <button
                                type="button"
                                disabled={acc.locked && !isDeveloperStrict}
                                onClick={() => toggleUserLock(acc.userId, !acc.locked)}
                                title={
                                  acc.locked
                                    ? isDeveloperStrict
                                      ? 'Developer Unlock user account'
                                      : 'Only Developer can unlock this account'
                                    : 'Lock user account'
                                }
                                className={`p-1.5 rounded-lg border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                  acc.locked
                                    ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                                    : 'border-rose-200 text-rose-700 hover:bg-rose-50'
                                }`}
                              >
                                {acc.locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                              </button>
                            )}
                            {acc.status !== 'Active' && (
                              <button
                                type="button"
                                onClick={() => {
                                  updateLocalAccount(acc.userId, {
                                    status: 'Active',
                                    role: selectedRole,
                                    approvedBy: authSession?.email || currentUser,
                                  });
                                  showToast(`Approved ${acc.fullName} as ${selectedRole}.`);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#0F766E] text-white text-[11px] font-semibold hover:bg-[#0C4A6E] cursor-pointer"
                              >
                                Approve
                              </button>
                            )}
                            {acc.status === 'Active' && acc.role !== 'Developer' && (
                              <button
                                type="button"
                                onClick={() => {
                                  updateLocalAccount(acc.userId, { status: 'Inactive', role: selectedRole });
                                  showToast(`Disabled ${acc.fullName}.`, 'info');
                                }}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                              >
                                Revoke
                              </button>
                            )}
                            {acc.status === 'Pending' && (
                              <button
                                type="button"
                                onClick={() => {
                                  updateLocalAccount(acc.userId, { status: 'Rejected' });
                                  showToast(`Rejected ${acc.fullName}.`, 'info');
                                }}
                                className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 text-[11px] font-semibold hover:bg-rose-50 cursor-pointer"
                              >
                                Reject
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => deleteLocalAccount(acc.userId)}
                              title="Delete user"
                              className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    );
  }

  return (
    <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#1E293B] tracking-tight">User Login Profiles (Google Sheets)</h1>
          <p className="text-[14px] text-[#475569]">
            Live multi-user login directory · Signed in as <span className="font-mono text-[#0C4A6E]">{googleUser?.email}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadProfiles(sheetsSpreadsheetId)}
            disabled={!sheetsSpreadsheetId || loadingSheet}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#1E293B] text-[13px] font-semibold hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loadingSheet ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleGoogleSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#FECDD3] text-[#9F1239] text-[13px] font-semibold hover:bg-[#FFF1F2] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Disconnect</span>
          </button>
        </div>
      </section>

      {/* Spreadsheet Connection Bar */}
      <section className="bg-white border border-[#E2E8F0] rounded-[10px] p-4 clinical-shadow flex flex-wrap items-end justify-between gap-4">
        <form onSubmit={handleConnectExistingSheet} className="flex-1 min-w-[260px] flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-[220px]">
            <label className="block text-[12px] font-medium text-[#475569] mb-1">
              Connected Google Sheet ID or URL
            </label>
            <input
              value={sheetInput}
              onChange={(e) => setSheetInput(e.target.value)}
              placeholder="Paste Spreadsheet URL or ID..."
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={!sheetInput.trim() || loadingSheet}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] disabled:opacity-50 cursor-pointer"
          >
            <Link2 className="w-4 h-4" />
            <span>Load Sheet</span>
          </button>
        </form>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={requestCreateSpreadsheet}
            disabled={busyMutation}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Create New Sheet</span>
          </button>
        </div>

        {sheetTitle && (
          <div className="w-full pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#475569]">
            <span>
              Active Sheet: <strong className="text-[#1E293B]">{sheetTitle}</strong> · Tab:{' '}
              <span className="font-mono text-[#0C4A6E]">{sheetTabName}</span>
            </span>
            <span className="font-mono text-[#047857]">
              {profiles.length} user record{profiles.length === 1 ? '' : 's'} synced
              {lastSheetSyncAt ? ` · Live sync ${lastSheetSyncAt.slice(11, 19)}` : ''}
            </span>
          </div>
        )}
      </section>

      {sheetError && (
        <div className="p-3.5 rounded-lg bg-[#FFF1F2] border border-[#FECDD3] text-[13px] text-[#9F1239] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{sheetError}</span>
          </div>
          <button
            type="button"
            onClick={() => sheetsSpreadsheetId && void loadProfiles(sheetsSpreadsheetId)}
            className="text-[12px] font-semibold underline cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      <SubscriptionNotificationsPanel />

      <PageTabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      {/* Sync Local Pending Accounts to Connected Google Sheet */}
      {isDeveloperMode && localAccounts.some((a) => !a.syncedToSheet) && sheetsSpreadsheetId && sheetTabName && (
        <section className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-[13px] text-amber-900">
            <strong>{localAccounts.filter((a) => !a.syncedToSheet).length} local user account(s)</strong>{' '}
            were registered before Google Sheets was connected. Sync them directly into your Sheet now.
          </div>
          <button
            type="button"
            onClick={() => {
              const unsynced = localAccounts.filter((a) => !a.syncedToSheet);
              setConfirmState({
                title: `Sync ${unsynced.length} User(s) to Google Sheet?`,
                message: `Append ${unsynced.map((u) => u.email).join(', ')} into "${sheetTitle || 'Google Sheet'}" (${sheetTabName}). Passwords remain salted PBKDF2 hashes.`,
                confirmLabel: 'Sync to Sheet',
                onConfirm: async () => {
                  const token = getAccessToken();
                  if (!token) return handleAuthExpired();
                  setBusyMutation(true);
                  try {
                    await appendUserProfiles(
                      token,
                      sheetsSpreadsheetId,
                      sheetTabName,
                      unsynced.map((u) => ({
                        userId: u.userId,
                        username: u.username,
                        email: u.email,
                        fullName: u.fullName,
                        role: u.role,
                        department: u.department,
                        phone: u.phone,
                        passwordHash: u.passwordHash,
                        passwordSalt: u.passwordSalt,
                        status: u.status,
                        createdAt: u.createdAt,
                        lastLogin: u.lastLogin,
                        approvedBy: u.approvedBy ?? '',
                        notes: u.notes ?? 'Synced from local registration queue',
                      }))
                    );
                    markLocalAccountsSynced(unsynced.map((u) => u.userId));
                    await loadProfiles(sheetsSpreadsheetId, token);
                    showToast(`Synced ${unsynced.length} user(s) into Google Sheets.`);
                  } catch (err) {
                    if (err instanceof AuthExpiredError) handleAuthExpired();
                    else setSheetError(err instanceof Error ? err.message : 'Sync failed.');
                  } finally {
                    setBusyMutation(false);
                  }
                },
              });
            }}
            className="px-3.5 py-2 rounded-lg bg-[#0C4A6E] text-white text-[12px] font-semibold hover:bg-[#0F766E] cursor-pointer whitespace-nowrap"
          >
            Sync to Google Sheet
          </button>
        </section>
      )}

      {/* Developer Pending Access Requests inside Connected Google Sheet */}
      {isDeveloperMode && profiles.some((p) => p.status === 'Pending') && (
        <section className="rounded-xl border border-amber-200 bg-white overflow-hidden shadow-xs">
          <div className="p-4 border-b border-amber-100 bg-amber-50/50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-slate-900">Pending Developer Approvals</h2>
              <p className="text-[12px] text-slate-600">Review new user requests in your Google Sheet and grant access with a role.</p>
            </div>
            <StatusLabel status={`${profiles.filter((p) => p.status === 'Pending').length} Pending`} variant="warning" />
          </div>
          <div className="divide-y divide-slate-100">
            {profiles
              .filter((p) => p.status === 'Pending')
              .map((p) => {
                const chosenRole = roleSelections[p.userId] ?? p.role;
                return (
                  <div key={`pending-${p.rowIndex}-${p.userId}`} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[13px] font-semibold text-slate-900">{p.fullName || p.username}</p>
                      <p className="text-[12px] text-slate-500 font-mono">
                        {p.email} · {p.department}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={chosenRole}
                        onChange={(e) =>
                          setRoleSelections((prev) => ({ ...prev, [p.userId]: e.target.value as UserRole }))
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[12px] bg-white"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Approve & Grant Access?',
                            message: `Grant "${p.fullName || p.email}" (${p.email}) Active access with role "${chosenRole}" in your Google Sheet?`,
                            confirmLabel: 'Approve Access',
                            onConfirm: async () => {
                              const token = getAccessToken();
                              if (!token) return handleAuthExpired();
                              setBusyMutation(true);
                              try {
                                await updateUserProfileRow(token, sheetsSpreadsheetId, sheetTabName, {
                                  ...p,
                                  role: chosenRole,
                                  status: 'Active',
                                  approvedBy: googleUser?.email || currentUser,
                                });
                                await loadProfiles(sheetsSpreadsheetId, token);
                                showToast(`Approved ${p.fullName || p.username} as ${chosenRole}.`);
                              } catch (err) {
                                if (err instanceof AuthExpiredError) handleAuthExpired();
                                else setSheetError(err instanceof Error ? err.message : 'Approval failed.');
                              } finally {
                                setBusyMutation(false);
                              }
                            },
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#0F766E] text-white text-[12px] font-semibold hover:bg-[#0C4A6E] cursor-pointer"
                      >
                        Approve &amp; Grant Access
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Reject Access Request?',
                            message: `Mark "${p.fullName || p.email}" as Rejected in your Google Sheet? They will not be able to sign in.`,
                            confirmLabel: 'Reject',
                            danger: true,
                            onConfirm: async () => {
                              const token = getAccessToken();
                              if (!token) return handleAuthExpired();
                              setBusyMutation(true);
                              try {
                                await updateUserProfileRow(token, sheetsSpreadsheetId, sheetTabName, {
                                  ...p,
                                  status: 'Rejected',
                                  approvedBy: googleUser?.email || currentUser,
                                });
                                await loadProfiles(sheetsSpreadsheetId, token);
                                showToast(`Rejected ${p.fullName || p.username}.`, 'info');
                              } catch (err) {
                                if (err instanceof AuthExpiredError) handleAuthExpired();
                                else setSheetError(err instanceof Error ? err.message : 'Rejection failed.');
                              } finally {
                                setBusyMutation(false);
                              }
                            },
                          })
                        }
                        className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-[12px] font-semibold hover:bg-rose-50 cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      )}

      {/* TAB 1: LIVE PROFILES TABLE */}
      {activeTab === 'User Profiles (Sheet)' && (
        <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1E293B]">Stored User Login Profiles</h2>
              <p className="text-[12px] text-[#627188]">Read directly from Google Sheets · Passwords stored as salted PBKDF2 hashes</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('Add Multiple Users')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Multiple Users</span>
            </button>
          </div>

          {!sheetsSpreadsheetId ? (
            <div className="py-12 px-4 text-center space-y-2">
              <Users className="w-8 h-8 text-[#94A3B8] mx-auto" />
              <p className="text-[15px] font-semibold text-[#1E293B]">No Google Sheet Connected Yet</p>
              <p className="text-[13px] text-[#627188]">
                Click <strong>Create New Sheet</strong> above to set up a fresh spreadsheet, or paste an existing Spreadsheet ID.
              </p>
            </div>
          ) : loadingSheet ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-10 rounded-lg bg-[#F1F5F9] animate-pulse" />
              ))}
            </div>
          ) : profiles.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2">
              <Users className="w-8 h-8 text-[#94A3B8] mx-auto" />
              <p className="text-[15px] font-semibold text-[#1E293B]">Your Sheet Has No Users Yet</p>
              <p className="text-[13px] text-[#627188]">
                Open the <strong>Add Multiple Users</strong> tab to add staff usernames, email IDs, and credentials to Google Sheets.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Username</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Full Name & Email</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Role & Dept</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Subscription Expiry</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Password Protection</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Last Login</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Status & Lock</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {profiles.map((p) => (
                    <tr key={`${p.rowIndex}-${p.userId}`} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4 font-mono text-[12px] font-semibold text-[#0C4A6E] whitespace-nowrap">
                        {p.username}
                        <span className="block text-[10px] font-normal text-[#627188]">Row {p.rowIndex}</span>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-[13px] font-semibold text-[#1E293B]">{p.fullName}</p>
                        <p className="text-[12px] text-[#627188]">{p.email}</p>
                      </td>
                      <td className="py-3 px-4 text-[12px] text-[#475569] whitespace-nowrap">
                        <select
                          value={p.role}
                          onChange={async (e) => {
                            const nextRole = e.target.value as UserRole;
                            const token = getAccessToken();
                            if (!token) return handleAuthExpired();
                            try {
                              await updateUserProfileRow(token, sheetsSpreadsheetId, sheetTabName, {
                                ...p,
                                role: nextRole,
                              });
                              updateLocalAccount(p.userId, { role: nextRole, email: p.email, syncedToSheet: true });
                              await loadProfiles(sheetsSpreadsheetId, token);
                              showToast(`Role updated to ${nextRole} for ${p.username}.`);
                            } catch (err) {
                              if (err instanceof AuthExpiredError) handleAuthExpired();
                              else setSheetError(err instanceof Error ? err.message : 'Failed to update role.');
                            }
                          }}
                          className="px-2 py-1 rounded-lg border border-[#CBD5E1] text-[12px] font-medium text-[#1E293B] bg-white"
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                        <span className="block text-[11px] text-[#627188] mt-0.5">{p.department}</span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <input
                          type="date"
                          value={p.subscriptionEndDate ?? ''}
                          onChange={async (e) => {
                            const nextDate = e.target.value;
                            const token = getAccessToken();
                            if (!token) return handleAuthExpired();
                            try {
                              await updateUserProfileRow(token, sheetsSpreadsheetId, sheetTabName, {
                                ...p,
                                subscriptionEndDate: nextDate,
                              });
                              updateUserSubscription(p.userId, nextDate);
                              await loadProfiles(sheetsSpreadsheetId, token);
                            } catch (err) {
                              if (err instanceof AuthExpiredError) handleAuthExpired();
                              else setSheetError(err instanceof Error ? err.message : 'Failed to update expiry date.');
                            }
                          }}
                          className="px-2 py-1 rounded-lg border border-[#CBD5E1] text-[11px] font-mono bg-white"
                        />
                        {(() => {
                          const dl = daysUntilExpiry(p.subscriptionEndDate);
                          if (!p.subscriptionEndDate || dl === null) {
                            return <span className="block text-[10px] text-[#627188] mt-0.5">Not set</span>;
                          }
                          return (
                            <span
                              className={`block text-[10px] font-semibold mt-0.5 ${
                                dl < 0
                                  ? 'text-[#9F1239]'
                                  : dl <= subscriptionSettings.defaultWarningDays
                                    ? 'text-[#92400E]'
                                    : 'text-[#047857]'
                              }`}
                            >
                              {dl < 0 ? `Expired ${Math.abs(dl)}d ago` : dl === 0 ? 'Expires today' : `${dl}d left`}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#ECFDF5] text-[#065F46] font-mono text-[11px]">
                          <ShieldCheck className="w-3 h-3" />
                          {p.passwordHash ? 'PBKDF2 Synced' : 'Not Set'}
                        </span>
                        {p.passwordUpdatedAt && (
                          <span className="block text-[10px] font-mono text-[#627188] mt-0.5">
                            Updated: {p.passwordUpdatedAt.slice(0, 16)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#627188] whitespace-nowrap">
                        {p.lastLogin || 'Never'}
                        {typeof p.loginCount === 'number' && p.loginCount > 0 && (
                          <span className="block text-[10px] text-[#0C4A6E] font-semibold">
                            {p.loginCount} login{p.loginCount === 1 ? '' : 's'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex flex-col gap-1 items-start">
                          <StatusLabel status={p.status} />
                          {p.locked && <StatusLabel status="Locked" variant="error" />}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {p.role !== 'Developer' && (
                            <button
                              type="button"
                              disabled={p.locked && !isDeveloperStrict}
                              onClick={() => {
                                const nextLocked = !p.locked;
                                if (!nextLocked && !isDeveloperStrict) {
                                  showToast('Only the Developer has permission to unlock accounts.', 'error');
                                  return;
                                }
                                setConfirmState({
                                  title: `${nextLocked ? 'Lock' : 'Unlock'} User "${p.username}"?`,
                                  message: `Update lock status in "${sheetTitle}" (row ${p.rowIndex}) to ${nextLocked ? 'Locked (blocks login)' : 'Unlocked (Developer permission)'}.`,
                                  confirmLabel: nextLocked ? 'Lock User' : 'Unlock User',
                                  danger: nextLocked,
                                  onConfirm: async () => {
                                    const token = getAccessToken();
                                    if (!token) return handleAuthExpired();
                                    setBusyMutation(true);
                                    try {
                                      await updateUserProfileRow(token, sheetsSpreadsheetId, sheetTabName, {
                                        ...p,
                                        locked: nextLocked,
                                        lockReason: nextLocked ? 'Locked by Developer' : '',
                                      });
                                      toggleUserLock(p.userId, nextLocked, nextLocked ? 'Locked by Developer' : '');
                                      await loadProfiles(sheetsSpreadsheetId, token);
                                    } catch (err) {
                                      if (err instanceof AuthExpiredError) handleAuthExpired();
                                      else setSheetError(err instanceof Error ? err.message : 'Failed to update lock status.');
                                    } finally {
                                      setBusyMutation(false);
                                    }
                                  },
                                });
                              }}
                              title={
                                p.locked
                                  ? isDeveloperStrict
                                    ? 'Developer Unlock User'
                                    : 'Only Developer can unlock this account'
                                  : 'Lock User'
                              }
                              className={`p-1.5 rounded-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                p.locked
                                  ? 'text-[#047857] hover:bg-[#ECFDF5]'
                                  : 'text-[#9F1239] hover:bg-[#FFF1F2]'
                              }`}
                            >
                              {p.locked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                            </button>
                          )}
                          {p.subscriptionEndDate && (
                            <button
                              type="button"
                              onClick={() => sendSubscriptionNotification(p.userId)}
                              title="Send Expiry Notification"
                              className="px-2 py-1 rounded-lg bg-[#FEF3C7] text-[#92400E] text-[11px] font-semibold hover:bg-[#FDE68A] cursor-pointer"
                            >
                              Notify
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(p);
                              setNewPassword('');
                            }}
                            title="Reset Password"
                            className="p-1.5 rounded-lg text-[#475569] hover:bg-[#E0F2FE] hover:text-[#0C4A6E] cursor-pointer"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => requestToggleStatus(p)}
                            className="px-2 py-1 rounded-lg border border-[#CBD5E1] text-[11px] font-semibold text-[#0C4A6E] hover:bg-[#F1F5F9] cursor-pointer"
                          >
                            {p.status === 'Active' ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDeleteProfile(p)}
                            title="Delete Row"
                            className="p-1.5 rounded-lg text-[#627188] hover:bg-[#FFF1F2] hover:text-[#9F1239] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: ADD MULTIPLE USERS */}
      {activeTab === 'Add Multiple Users' && (
        <form onSubmit={requestSaveMultipleUsers} className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1E293B]">Add Multiple User Login Profiles</h2>
              <p className="text-[12px] text-[#627188]">
                Enter one or many staff accounts below. Passwords are hashed client-side with unique salts before saving to Google Sheets.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDraftRows((prev) => [...prev, emptyDraftRow()])}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0C4A6E]/30 bg-white text-[#0C4A6E] text-[12px] font-semibold hover:bg-[#E0F2FE] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Row</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[960px]">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569]">Username *</th>
                  <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569]">Email ID *</th>
                  <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569]">Password (min 6) *</th>
                  <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569]">Full Name</th>
                  <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569]">Role</th>
                  <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569]">Department</th>
                  <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569]">Phone</th>
                  <th className="py-2.5 px-3 text-[11px] font-semibold text-[#475569]">Subscription End</th>
                  <th className="py-2.5 px-2 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {draftRows.map((row) => {
                  const strength = row.password ? passwordStrengthLabel(row.password) : null;
                  const visible = Boolean(showPasswords[row.tempId]);
                  return (
                    <tr key={row.tempId}>
                      <td className="p-2">
                        <input
                          value={row.username}
                          onChange={(e) => updateDraft(row.tempId, { username: e.target.value })}
                          placeholder="e.g., ravi.lab"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px] font-mono"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="email"
                          value={row.email}
                          onChange={(e) => updateDraft(row.tempId, { email: e.target.value })}
                          placeholder="ravi@hospital.in"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px]"
                        />
                      </td>
                      <td className="p-2">
                        <div className="relative">
                          <input
                            type={visible ? 'text' : 'password'}
                            value={row.password}
                            onChange={(e) => updateDraft(row.tempId, { password: e.target.value })}
                            placeholder="Set password"
                            className="w-full pl-2.5 pr-8 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setShowPasswords((prev) => ({ ...prev, [row.tempId]: !visible }))
                            }
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#627188] cursor-pointer"
                            aria-label="Toggle password visibility"
                          >
                            {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        {strength && (
                          <span
                            className={`text-[10px] font-semibold mt-0.5 block ${
                              strength.label === 'Strong'
                                ? 'text-[#047857]'
                                : strength.label === 'Fair'
                                  ? 'text-[#92400E]'
                                  : 'text-[#9F1239]'
                            }`}
                          >
                            Strength: {strength.label}
                          </span>
                        )}
                      </td>
                      <td className="p-2">
                        <input
                          value={row.fullName}
                          onChange={(e) => updateDraft(row.tempId, { fullName: e.target.value })}
                          placeholder="Full name"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px]"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          value={row.role}
                          onChange={(e) => updateDraft(row.tempId, { role: e.target.value as UserRole })}
                          className="w-full px-2 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px] bg-white"
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2">
                        <select
                          value={row.department}
                          onChange={(e) => updateDraft(row.tempId, { department: e.target.value })}
                          className="w-full px-2 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px] bg-white"
                        >
                          {departments.map((d) => (
                            <option key={d.id} value={d.name}>
                              {d.name}
                            </option>
                          ))}
                          <option value="Billing & Front Desk">Billing & Front Desk</option>
                          <option value="Administration">Administration</option>
                        </select>
                      </td>
                      <td className="p-2">
                        <input
                          value={row.phone}
                          onChange={(e) => updateDraft(row.tempId, { phone: e.target.value })}
                          placeholder="Phone"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="date"
                          value={row.subscriptionEndDate}
                          onChange={(e) => updateDraft(row.tempId, { subscriptionEndDate: e.target.value })}
                          className="w-full px-2 py-1.5 rounded-lg border border-[#CBD5E1] text-[12px] font-mono"
                        />
                      </td>
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setDraftRows((prev) => (prev.length > 1 ? prev.filter((r) => r.tempId !== row.tempId) : prev))
                          }
                          disabled={draftRows.length <= 1}
                          className="p-1.5 rounded-lg text-[#9F1239] hover:bg-[#FFF1F2] disabled:opacity-30 cursor-pointer"
                          aria-label="Remove row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="p-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
            <span className="text-[12px] text-[#475569]">
              {draftRows.length} draft row{draftRows.length === 1 ? '' : 's'} prepared · Active sheet:{' '}
              <strong>{sheetTitle || 'Not connected'}</strong>
            </span>
            <button
              type="submit"
              disabled={!sheetsSpreadsheetId || busyMutation}
              className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] disabled:opacity-50 cursor-pointer"
            >
              Save Users to Google Sheet
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: STAFF LOGIN VERIFICATION */}
      {activeTab === 'Staff Login' && (
        <section className="max-w-md mx-auto w-full bg-white border border-[#E2E8F0] rounded-xl p-6 clinical-shadow space-y-4">
          <div className="text-center space-y-1">
            <div className="w-10 h-10 rounded-lg bg-[#E0F2FE] text-[#0C4A6E] flex items-center justify-center mx-auto mb-2">
              <KeyRound className="w-5 h-5" />
            </div>
            <h2 className="text-[17px] font-semibold text-[#1E293B]">Staff Login Verification</h2>
            <p className="text-[12px] text-[#627188]">
              Sign in with any username or email stored in your Google Sheet. Current desk user:{' '}
              <span className="font-mono text-[#0C4A6E]">{currentUser}</span>
            </p>
          </div>

          <form onSubmit={handleVerifyStaffLogin} className="space-y-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Username or Email ID</label>
              <input
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                placeholder="e.g., ravi.lab or ravi@hospital.in"
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
                required
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Password</label>
              <div className="relative">
                <input
                  type={loginShowPwd ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full pl-3 pr-9 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setLoginShowPwd((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#627188] cursor-pointer"
                >
                  {loginShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={profiles.length === 0}
              className="w-full py-2.5 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] disabled:opacity-50 cursor-pointer"
            >
              Verify & Switch User Session
            </button>
          </form>

          {loginResult && (
            <div
              className={`p-3 rounded-lg border text-[13px] space-y-2 ${
                loginResult.ok
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  : 'bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]'
              }`}
            >
              <div className="flex items-start gap-2">
                {loginResult.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{loginResult.message}</span>
              </div>
              {loginResult.ok && loginResult.profile && (
                <button
                  type="button"
                  onClick={() => loginResult.profile && requestRecordLastLogin(loginResult.profile)}
                  className="px-3 py-1 rounded-md bg-white border border-[#059669] text-[#065F46] text-[12px] font-semibold hover:bg-[#D1FAE5] cursor-pointer"
                >
                  Update Last Login Timestamp in Sheet
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title="Reset Staff Password"
        subtitle={resetTarget ? `Update credentials for ${resetTarget.username} (${resetTarget.email})` : undefined}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleConfirmResetPassword} className="space-y-3">
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">New Password (min 6 characters)</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]"
              minLength={6}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setResetTarget(null)}
              className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer"
            >
              Continue
            </button>
          </div>
        </form>
      </Modal>

      {/* Explicit Confirmation Modal for Every Google Sheet Mutation */}
      <Modal
        open={Boolean(confirmState)}
        onClose={() => !busyMutation && setConfirmState(null)}
        title={confirmState?.title ?? 'Confirm Action'}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-[13px] text-[#475569] leading-relaxed">{confirmState?.message}</p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={busyMutation}
              onClick={() => setConfirmState(null)}
              className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busyMutation}
              onClick={async () => {
                if (!confirmState) return;
                const action = confirmState.onConfirm;
                setConfirmState(null);
                await action();
              }}
              className={`px-4 py-2 rounded-lg text-white text-[13px] font-semibold cursor-pointer disabled:opacity-50 ${
                confirmState?.danger ? 'bg-[#BE123C] hover:bg-[#9F1239]' : 'bg-[#0F766E] hover:bg-[#0C4A6E]'
              }`}
            >
              {confirmState?.confirmLabel ?? 'Confirm'}
            </button>
          </div>
        </div>
      </Modal>
    </main>
  );
};
