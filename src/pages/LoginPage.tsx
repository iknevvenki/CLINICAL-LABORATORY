import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FlaskConical,
  KeyRound,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { daysUntilExpiry, matchesUserIdentifier, useLabSuite } from '../context/LabSuiteContext';
import { getAccessToken, googleSignIn } from '../lib/googleAuth';
import { hashPassword, passwordStrengthLabel, verifyPassword } from '../lib/crypto';
import { appendUserProfiles, extractSpreadsheetId, fetchUserProfiles, updateUserProfileRow } from '../lib/sheetsUsersService';
import { nowTimestamp } from '../utils/format';

type AuthTab = 'signin' | 'register' | 'developer' | 'forgot';

const GoogleButton: React.FC<{ onClick: () => void; loading: boolean; label: string }> = ({
  onClick,
  loading,
  label,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={loading}
    className="w-full inline-flex items-center justify-center gap-3 px-4 py-2.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-[13px] font-semibold hover:bg-slate-50 active:bg-slate-100 transition-colors shadow-xs disabled:opacity-60 cursor-pointer"
  >
    <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
    <span>{loading ? 'Connecting to Google...' : label}</span>
  </button>
);

export const LoginPage: React.FC = () => {
  const {
    departments,
    hospitalProfile,
    localAccounts,
    sheetsSpreadsheetId,
    subscriptionSettings,
    signInSession,
    addLocalAccount,
    updateLocalAccount,
    showToast,
  } = useLabSuite();

  const [tab, setTab] = useState<AuthTab>('signin');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'error' | 'warning' | 'success'; text: string } | null>(null);

  // Sign in fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  // Registration fields
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regDept, setRegDept] = useState(departments[0]?.name ?? 'Biochemistry');
  const [regPassword, setRegPassword] = useState('');
  const [regShowPwd, setRegShowPwd] = useState(false);
  const [regSubmitted, setRegSubmitted] = useState(false);

  // Developer first-time setup fields
  const existingDeveloper = localAccounts.find((a) => a.role === 'Developer');
  const [devName, setDevName] = useState('');
  const [devEmail, setDevEmail] = useState('');
  const [devUsername, setDevUsername] = useState('');
  const [devPassword, setDevPassword] = useState('');
  const [devShowPwd, setDevShowPwd] = useState(false);

  // Forgot password + OTP state
  const [fpStep, setFpStep] = useState<'identify' | 'otp' | 'reset'>('identify');
  const [fpIdentifier, setFpIdentifier] = useState('');
  const [fpOtpInput, setFpOtpInput] = useState('');
  const [fpInAppCode, setFpInAppCode] = useState<string | null>(null);
  const [fpResetToken, setFpResetToken] = useState('');
  const [fpNewPassword, setFpNewPassword] = useState('');
  const [fpConfirmPassword, setFpConfirmPassword] = useState('');
  const [fpShowPwd, setFpShowPwd] = useState(false);

  const handleGoogleLogin = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const { user, accessToken } = await googleSignIn();
      const email = user.email ?? '';
      const displayName = user.displayName ?? (email.split('@')[0] || 'Developer');
      const username = email.split('@')[0] || 'developer';

      // If a Google Sheet is already configured, check if the account is registered
      // Otherwise (owner connecting their Google Sheet), grant Developer access.
      if (sheetsSpreadsheetId) {
        try {
          const { profiles } = await fetchUserProfiles(accessToken, extractSpreadsheetId(sheetsSpreadsheetId));
          const matched = profiles.find((p) => p.email.toLowerCase() === email.toLowerCase());
          if (matched && matched.locked) {
            setNotice({
              type: 'error',
              text: `Your account (${email}) is locked by Administrator.${matched.lockReason ? ` Reason: ${matched.lockReason}` : ''}`,
            });
            setBusy(false);
            return;
          }
          if (matched && (matched.status === 'Pending' || matched.status === 'Rejected' || matched.status === 'Inactive')) {
            setNotice({
              type: 'warning',
              text: `Your account (${email}) is currently "${matched.status}". Please wait for the Developer to approve access in the Google Sheet.`,
            });
            setBusy(false);
            return;
          }
          const matchedRole = matched?.role ?? 'Developer';
          const sheetDaysLeft = daysUntilExpiry(matched?.subscriptionEndDate);
          if (
            matchedRole !== 'Developer' &&
            sheetDaysLeft !== null &&
            sheetDaysLeft < 0 &&
            subscriptionSettings.autoLockOnExpiry
          ) {
            setNotice({
              type: 'error',
              text: `Your subscription expired on ${matched?.subscriptionEndDate}. Contact the Developer/Admin to renew.`,
            });
            setBusy(false);
            return;
          }
          if (sheetDaysLeft !== null && sheetDaysLeft >= 0 && sheetDaysLeft <= subscriptionSettings.defaultWarningDays) {
            showToast(
              `Reminder: Your subscription expires in ${sheetDaysLeft} day${sheetDaysLeft === 1 ? '' : 's'} (${matched?.subscriptionEndDate}).`,
              'info'
            );
          }
          const role = matched?.role ?? 'Developer';
          signInSession({
            userId: matched?.userId ?? user.uid,
            username: matched?.username || username,
            fullName: matched?.fullName || displayName,
            email,
            role,
            department: matched?.department || 'Administration',
            authProvider: 'google',
            isDeveloper: role === 'Developer' || role === 'Super Admin' || !matched,
          });
          return;
        } catch {
          // If sheet couldn't be read right away, still sign the Google owner in as Developer so they can fix/link it.
        }
      }

      signInSession({
        userId: user.uid,
        username,
        fullName: displayName,
        email,
        role: 'Developer',
        department: 'Administration',
        authProvider: 'google',
        isDeveloper: true,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.';
      setNotice({ type: 'error', text: msg });
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = identifier.trim().toLowerCase();
    if (!id || !password) {
      setNotice({ type: 'error', text: 'Enter your email ID, phone number, or username and password.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      // 1. Check live Google Sheet if an in-memory Google token & Sheet ID are available
      const token = getAccessToken();
      if (token && sheetsSpreadsheetId) {
        try {
          const { profiles } = await fetchUserProfiles(token, extractSpreadsheetId(sheetsSpreadsheetId));
          const sheetMatch = profiles.find((p) => matchesUserIdentifier(p, id));
          if (sheetMatch) {
            const ok = await verifyPassword(password, sheetMatch.passwordHash, sheetMatch.passwordSalt);
            if (!ok) {
              setNotice({ type: 'error', text: 'Incorrect password. Please try again.' });
              setBusy(false);
              return;
            }
            if (sheetMatch.status === 'Pending') {
              setNotice({
                type: 'warning',
                text: 'Your account is awaiting Developer approval. Ask the Developer to grant access in User Profiles.',
              });
              setBusy(false);
              return;
            }
            if (sheetMatch.locked) {
              setNotice({
                type: 'error',
                text: `Your account is locked by Administrator.${sheetMatch.lockReason ? ` Reason: ${sheetMatch.lockReason}` : ''}`,
              });
              setBusy(false);
              return;
            }
            if (sheetMatch.status !== 'Active') {
              setNotice({
                type: 'error',
                text: `Your account is ${sheetMatch.status.toLowerCase()}. Contact the Developer to restore access.`,
              });
              setBusy(false);
              return;
            }
            const sheetDaysLeft = daysUntilExpiry(sheetMatch.subscriptionEndDate);
            if (
              sheetMatch.role !== 'Developer' &&
              sheetDaysLeft !== null &&
              sheetDaysLeft < 0 &&
              subscriptionSettings.autoLockOnExpiry
            ) {
              setNotice({
                type: 'error',
                text: `Your subscription expired on ${sheetMatch.subscriptionEndDate}. Contact the Developer/Admin to renew.`,
              });
              setBusy(false);
              return;
            }
            if (sheetDaysLeft !== null && sheetDaysLeft >= 0 && sheetDaysLeft <= subscriptionSettings.defaultWarningDays) {
              showToast(
                `Reminder: Your subscription expires in ${sheetDaysLeft} day${sheetDaysLeft === 1 ? '' : 's'} (${sheetMatch.subscriptionEndDate}).`,
                'info'
              );
            }
            signInSession({
              userId: sheetMatch.userId,
              username: sheetMatch.username,
              fullName: sheetMatch.fullName || sheetMatch.username,
              email: sheetMatch.email,
              role: sheetMatch.role,
              department: sheetMatch.department,
              authProvider: 'sheet',
              isDeveloper: sheetMatch.role === 'Developer',
            });
            return;
          }
        } catch {
          // fall through to local account store
        }
      }

      // 2. Check registered accounts saved locally (salted PBKDF2-SHA256)
      const localMatch = localAccounts.find((a) => matchesUserIdentifier(a, id));
      if (!localMatch) {
        setNotice({
          type: 'error',
          text:
            localAccounts.length === 0
              ? 'No account found yet. Sign in with Google, claim Developer Access, or register a new user first.'
              : 'Account not found. Check your email/username or register a new user.',
        });
        setBusy(false);
        return;
      }

      const valid = await verifyPassword(password, localMatch.passwordHash, localMatch.passwordSalt);
      if (!valid) {
        setNotice({ type: 'error', text: 'Incorrect password. Please try again.' });
        setBusy(false);
        return;
      }

      if (localMatch.status === 'Pending') {
        setNotice({
          type: 'warning',
          text: 'Your registration is submitted and waiting for Developer approval before you can enter the suite.',
        });
        setBusy(false);
        return;
      }
      if (localMatch.locked) {
        setNotice({
          type: 'error',
          text: `Your account is locked by Administrator.${localMatch.lockReason ? ` Reason: ${localMatch.lockReason}` : ''}`,
        });
        setBusy(false);
        return;
      }
      if (localMatch.status !== 'Active') {
        setNotice({
          type: 'error',
          text: `Your access is currently "${localMatch.status}". Please contact the Developer.`,
        });
        setBusy(false);
        return;
      }
      const localDaysLeft = daysUntilExpiry(localMatch.subscriptionEndDate);
      if (
        localMatch.role !== 'Developer' &&
        localDaysLeft !== null &&
        localDaysLeft < 0 &&
        subscriptionSettings.autoLockOnExpiry
      ) {
        setNotice({
          type: 'error',
          text: `Your subscription expired on ${localMatch.subscriptionEndDate}. Contact the Developer/Admin to renew.`,
        });
        setBusy(false);
        return;
      }
      if (localDaysLeft !== null && localDaysLeft >= 0 && localDaysLeft <= subscriptionSettings.defaultWarningDays) {
        showToast(
          `Reminder: Your subscription expires in ${localDaysLeft} day${localDaysLeft === 1 ? '' : 's'} (${localMatch.subscriptionEndDate}).`,
          'info'
        );
      }

      updateLocalAccount(localMatch.userId, { lastLogin: nowTimestamp() });
      signInSession({
        userId: localMatch.userId,
        username: localMatch.username,
        fullName: localMatch.fullName,
        email: localMatch.email,
        role: localMatch.role,
        department: localMatch.department,
        authProvider: 'local',
        isDeveloper: localMatch.role === 'Developer',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regEmail.trim() || !regPassword) {
      setNotice({ type: 'error', text: 'Full Name, Email ID, and Password are required.' });
      return;
    }
    if (regPassword.length < 6) {
      setNotice({ type: 'error', text: 'Password must be at least 6 characters long.' });
      return;
    }
    const cleanEmail = regEmail.trim().toLowerCase();
    const cleanUsername = (regUsername.trim() || cleanEmail.split('@')[0]).toLowerCase();
    if (localAccounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
      setNotice({ type: 'warning', text: 'An account with this email already exists. Try signing in instead.' });
      return;
    }

    setBusy(true);
    setNotice(null);
    try {
      const { hashHex, saltHex } = await hashPassword(regPassword);
      const userId = `USR-${Date.now().toString().slice(-6)}`;
      const createdAt = nowTimestamp();

      let syncedToSheet = false;
      const token = getAccessToken();
      if (token && sheetsSpreadsheetId) {
        try {
          const cleanId = extractSpreadsheetId(sheetsSpreadsheetId);
          const { meta } = await fetchUserProfiles(token, cleanId);
          await appendUserProfiles(token, cleanId, meta.firstSheetTitle, [
            {
              userId,
              username: cleanUsername,
              email: cleanEmail,
              fullName: regName.trim(),
              role: 'Lab Tech',
              department: regDept,
              phone: regPhone.trim(),
              passwordHash: hashHex,
              passwordSalt: saltHex,
              status: 'Pending',
              createdAt,
              lastLogin: '',
              approvedBy: '',
              notes: 'Self-registered via Login page',
            },
          ]);
          syncedToSheet = true;
        } catch {
          // Will stay queued locally until Developer connects Google Sheet
        }
      }

      addLocalAccount({
        userId,
        username: cleanUsername,
        email: cleanEmail,
        fullName: regName.trim(),
        role: 'Lab Tech',
        department: regDept,
        phone: regPhone.trim(),
        passwordHash: hashHex,
        passwordSalt: saltHex,
        status: 'Pending',
        createdAt,
        lastLogin: '',
        approvedBy: '',
        notes: 'Self-registered via Login page',
        syncedToSheet,
      });

      setRegSubmitted(true);
      setRegPassword('');
      showToast('Access request submitted for Developer approval.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeveloperClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!devName.trim() || !devEmail.trim() || !devPassword) {
      setNotice({ type: 'error', text: 'Enter your Developer name, email ID, and password.' });
      return;
    }
    if (devPassword.length < 8) {
      setNotice({ type: 'error', text: 'Developer password must be at least 8 characters.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const { hashHex, saltHex } = await hashPassword(devPassword);
      const email = devEmail.trim().toLowerCase();
      const username = (devUsername.trim() || email.split('@')[0]).toLowerCase();
      const userId = `DEV-${Date.now().toString().slice(-6)}`;
      const createdAt = nowTimestamp();

      addLocalAccount({
        userId,
        username,
        email,
        fullName: devName.trim(),
        role: 'Developer',
        department: 'Administration',
        phone: '',
        passwordHash: hashHex,
        passwordSalt: saltHex,
        status: 'Active',
        createdAt,
        lastLogin: createdAt,
        approvedBy: 'Self (Developer Setup)',
        notes: 'Primary Developer account',
        syncedToSheet: false,
      });

      signInSession({
        userId,
        username,
        fullName: devName.trim(),
        email,
        role: 'Developer',
        department: 'Administration',
        authProvider: 'local',
        isDeveloper: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = fpIdentifier.trim();
    if (!target) {
      setNotice({ type: 'error', text: 'Enter your registered Email ID or Phone Number.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    setFpInAppCode(null);
    try {
      let exists = localAccounts.some((a) => matchesUserIdentifier(a, target));
      if (!exists) {
        const token = getAccessToken();
        if (token && sheetsSpreadsheetId) {
          try {
            const { profiles } = await fetchUserProfiles(token, extractSpreadsheetId(sheetsSpreadsheetId));
            exists = profiles.some((p) => matchesUserIdentifier(p, target));
          } catch {
            // ignore sheet fetch error
          }
        }
      }
      if (!exists) {
        setNotice({
          type: 'error',
          text: 'No registered user found with that Email ID, Phone Number, or Username.',
        });
        return;
      }
      const res = await fetch('/api/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: target }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: 'error', text: data.error || 'Could not generate OTP.' });
        return;
      }
      setFpStep('otp');
      setFpOtpInput('');
      if (data.deliveryMode === 'in-app' && data.verificationCode) {
        setFpInAppCode(String(data.verificationCode));
        setNotice({
          type: 'success',
          text: '6-digit verification OTP generated (valid for 10 minutes). No external SMS/email gateway is configured, so your code is displayed below.',
        });
      } else {
        setNotice({
          type: 'success',
          text: 'A 6-digit verification OTP has been sent to your registered email/phone.',
        });
      }
    } catch {
      setNotice({ type: 'error', text: 'Unable to reach OTP verification server. Please retry.' });
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fpOtpInput.trim()) {
      setNotice({ type: 'error', text: 'Enter the 6-digit OTP code.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: fpIdentifier.trim(), code: fpOtpInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.resetToken) {
        setNotice({ type: 'error', text: data.error || 'OTP verification failed.' });
        return;
      }
      setFpResetToken(String(data.resetToken));
      setFpInAppCode(null);
      setFpStep('reset');
      setNotice({ type: 'success', text: 'OTP verified. Set your new password below.' });
    } catch {
      setNotice({ type: 'error', text: 'Unable to verify OTP. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  const handleResetPasswordWithOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fpNewPassword.length < 6) {
      setNotice({ type: 'error', text: 'New password must be at least 6 characters.' });
      return;
    }
    if (fpNewPassword !== fpConfirmPassword) {
      setNotice({ type: 'error', text: 'Passwords do not match.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const consumeRes = await fetch('/api/auth/consume-reset-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: fpIdentifier.trim(), resetToken: fpResetToken }),
      });
      const consumeData = await consumeRes.json();
      if (!consumeRes.ok) {
        setNotice({ type: 'error', text: consumeData.error || 'Reset session expired. Request a new OTP.' });
        setFpStep('identify');
        return;
      }
      const { hashHex, saltHex } = await hashPassword(fpNewPassword);
      const localMatch = localAccounts.find((a) => matchesUserIdentifier(a, fpIdentifier));
      if (localMatch) {
        updateLocalAccount(localMatch.userId, { passwordHash: hashHex, passwordSalt: saltHex });
      }
      const token = getAccessToken();
      if (token && sheetsSpreadsheetId) {
        try {
          const cleanId = extractSpreadsheetId(sheetsSpreadsheetId);
          const { meta, profiles } = await fetchUserProfiles(token, cleanId);
          const sheetMatch = profiles.find((p) => matchesUserIdentifier(p, fpIdentifier));
          if (sheetMatch) {
            await updateUserProfileRow(token, cleanId, meta.firstSheetTitle, {
              ...sheetMatch,
              passwordHash: hashHex,
              passwordSalt: saltHex,
            });
          }
        } catch {
          // sheet sync optional if offline
        }
      }
      setIdentifier(fpIdentifier.trim());
      setPassword('');
      setFpNewPassword('');
      setFpConfirmPassword('');
      setFpOtpInput('');
      setFpResetToken('');
      setFpStep('identify');
      setTab('signin');
      setNotice({
        type: 'success',
        text: 'Password updated successfully. Sign in with your new password.',
      });
      showToast('Password reset complete.');
    } finally {
      setBusy(false);
    }
  };

  const strength = passwordStrengthLabel(
    tab === 'developer' ? devPassword : tab === 'forgot' ? fpNewPassword : regPassword
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand & Workflow Overview Panel */}
      <aside className="lg:col-span-5 bg-gradient-to-br from-[#0C4A6E] via-[#0C4A6E] to-[#0F766E] text-white p-8 sm:p-12 flex flex-col justify-between gap-10">
        <div className="space-y-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-[16px] font-bold tracking-tight truncate">Lab Suite</p>
              <p className="text-[12px] text-[#CCFBF1] truncate">{hospitalProfile.name}</p>
            </div>
          </div>

          <div className="space-y-4 max-w-md">
            <h1 className="text-[30px] sm:text-[34px] font-bold leading-tight tracking-tight">
              Clinical diagnostics, billing &amp; access control in one workspace.
            </h1>
            <p className="text-[14px] text-white/80 leading-relaxed">
              Sign in with Google to connect your user directory spreadsheet, or register for staff access and wait for Developer approval.
            </p>
          </div>

          <div className="space-y-4 max-w-md pt-2">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/12 flex items-center justify-center shrink-0 mt-0.5">
                <FlaskConical className="w-4 h-4 text-[#99F6E4]" />
              </div>
              <div>
                <p className="text-[14px] font-semibold">NABL / ICMR Lab Reports &amp; QC</p>
                <p className="text-[12px] text-white/75">Clean slate ready for live patient entries, Indian guideline templates, and IQC imports.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/12 flex items-center justify-center shrink-0 mt-0.5">
                <FileSpreadsheet className="w-4 h-4 text-[#99F6E4]" />
              </div>
              <div>
                <p className="text-[14px] font-semibold">Google Sheets User Backend</p>
                <p className="text-[12px] text-white/75">Store staff names, email IDs, roles, and salted password hashes directly in your own Sheet.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/12 flex items-center justify-center shrink-0 mt-0.5">
                <ShieldCheck className="w-4 h-4 text-[#99F6E4]" />
              </div>
              <div>
                <p className="text-[14px] font-semibold">Developer Approval Gate</p>
                <p className="text-[12px] text-white/75">New user registrations stay pending until the Developer explicitly grants access and assigns a role.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[12px] text-white/70">
          <span>{hospitalProfile.tagline}</span>
          <span className="font-mono">{hospitalProfile.nablCertNo}</span>
        </div>
      </aside>

      {/* Right Authentication Card */}
      <main className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-[460px] bg-white border border-slate-200/80 rounded-2xl shadow-sm p-6 sm:p-8 space-y-6">
          {/* Tab Switcher */}
          <div role="tablist" className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/60">
            {(
              [
                { id: 'signin', label: 'Sign In' },
                { id: 'register', label: 'Register' },
                { id: 'developer', label: 'Developer' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => {
                  setTab(item.id);
                  setNotice(null);
                  setRegSubmitted(false);
                }}
                className={`py-2 px-2 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  tab === item.id ? 'bg-white text-[#0C4A6E] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {notice && (
            <div
              className={`rounded-xl px-3.5 py-3 text-[12px] flex items-start gap-2.5 border ${
                notice.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : notice.type === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {notice.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              ) : notice.type === 'warning' ? (
                <Clock className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{notice.text}</span>
            </div>
          )}

          {/* SIGN IN TAB */}
          {tab === 'signin' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-[20px] font-bold text-slate-900">Sign in to Lab Suite</h2>
                <p className="text-[13px] text-slate-500 mt-0.5">
                  Use your Google account to connect Sheets, or sign in with your approved credentials.
                </p>
              </div>

              <GoogleButton onClick={handleGoogleLogin} loading={busy} label="Sign in with Google (Sheets Backend)" />

              <div className="relative flex items-center gap-3 text-[11px] text-slate-400">
                <div className="h-px flex-1 bg-slate-200" />
                <span>OR SIGN IN WITH EMAIL / PHONE</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <form onSubmit={handlePasswordSignIn} className="space-y-3.5">
                <div>
                  <label className="block text-[12px] font-medium text-slate-600 mb-1">Email ID, Phone Number, or Username</label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="name@hospital.in, 9876543210, or username"
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25 focus:border-[#0C4A6E]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[12px] font-medium text-slate-600">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setFpIdentifier(identifier);
                        setFpStep('identify');
                        setFpInAppCode(null);
                        setNotice(null);
                        setTab('forgot');
                      }}
                      className="text-[11px] font-semibold text-[#0C4A6E] hover:text-[#0F766E] cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPwd ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-3 pr-10 py-2.5 rounded-lg border border-slate-200 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25 focus:border-[#0C4A6E]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {busy ? 'Verifying...' : 'Sign In'}
                </button>
              </form>

              <p className="text-[12px] text-slate-500 text-center">
                New staff member?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setNotice(null);
                  }}
                  className="text-[#0C4A6E] font-semibold hover:text-[#0F766E] cursor-pointer"
                >
                  Request access
                </button>
              </p>
            </div>
          )}

          {/* FORGOT PASSWORD + OTP VERIFICATION */}
          {tab === 'forgot' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-[20px] font-bold text-slate-900">Reset Password with OTP</h2>
                <p className="text-[13px] text-slate-500 mt-0.5">
                  {fpStep === 'identify'
                    ? 'Enter your registered email ID or phone number to get a 6-digit verification OTP.'
                    : fpStep === 'otp'
                      ? 'Enter the 6-digit OTP to verify your identity.'
                      : 'Create a new password for your account.'}
                </p>
              </div>

              {fpStep === 'identify' && (
                <form onSubmit={handleRequestOtp} className="space-y-3.5">
                  <div>
                    <label className="block text-[12px] font-medium text-slate-600 mb-1">
                      Registered Email ID or Phone Number
                    </label>
                    <input
                      type="text"
                      required
                      value={fpIdentifier}
                      onChange={(e) => setFpIdentifier(e.target.value)}
                      placeholder="name@hospital.in or 9876543210"
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] disabled:opacity-60 cursor-pointer"
                  >
                    {busy ? 'Generating OTP...' : 'Send Verification OTP'}
                  </button>
                </form>
              )}

              {fpStep === 'otp' && (
                <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                  {fpInAppCode && (
                    <div className="rounded-xl bg-[#E0F2FE] border border-[#0C4A6E]/25 p-3 text-center">
                      <p className="text-[11px] font-semibold text-[#0C4A6E] uppercase tracking-wider">
                        In-App Verification OTP
                      </p>
                      <p className="text-[24px] font-mono font-bold tracking-[0.3em] text-[#0C4A6E] mt-1">
                        {fpInAppCode}
                      </p>
                    </div>
                  )}
                  <div>
                    <label className="block text-[12px] font-medium text-slate-600 mb-1">
                      Enter 6-Digit OTP
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={fpOtpInput}
                      onChange={(e) => setFpOtpInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="••••••"
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-[18px] font-mono tracking-[0.35em] text-center focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setFpStep('identify')}
                      className="px-4 py-2.5 rounded-lg border border-slate-200 text-[13px] font-medium text-slate-700 cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={busy || fpOtpInput.length < 6}
                      className="flex-1 py-2.5 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] disabled:opacity-60 cursor-pointer"
                    >
                      {busy ? 'Verifying...' : 'Verify OTP'}
                    </button>
                  </div>
                </form>
              )}

              {fpStep === 'reset' && (
                <form onSubmit={handleResetPasswordWithOtp} className="space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[12px] font-medium text-slate-600">New Password (min 6)</label>
                      {fpNewPassword && (
                        <span
                          className={`text-[11px] font-semibold ${
                            strength.label === 'Strong'
                              ? 'text-emerald-700'
                              : strength.label === 'Fair'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                          }`}
                        >
                          {strength.label}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type={fpShowPwd ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={fpNewPassword}
                        onChange={(e) => setFpNewPassword(e.target.value)}
                        placeholder="Enter new password"
                        className="w-full pl-3 pr-10 py-2.5 rounded-lg border border-slate-200 text-[13px]"
                      />
                      <button
                        type="button"
                        onClick={() => setFpShowPwd((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {fpShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-slate-600 mb-1">Confirm New Password</label>
                    <input
                      type={fpShowPwd ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={fpConfirmPassword}
                      onChange={(e) => setFpConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-[13px]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] disabled:opacity-60 cursor-pointer"
                  >
                    {busy ? 'Updating Password...' : 'Save New Password'}
                  </button>
                </form>
              )}

              <p className="text-[12px] text-slate-500 text-center">
                Remembered your password?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setTab('signin');
                    setNotice(null);
                    setFpInAppCode(null);
                  }}
                  className="text-[#0C4A6E] font-semibold hover:text-[#0F766E] cursor-pointer"
                >
                  Back to Sign In
                </button>
              </p>
            </div>
          )}

          {/* REGISTER TAB */}
          {tab === 'register' && (
            <div className="space-y-4">
              {regSubmitted ? (
                <div className="py-6 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 mx-auto flex items-center justify-center">
                    <Clock className="w-6 h-6" />
                  </div>
                  <h2 className="text-[18px] font-bold text-slate-900">Waiting for Developer Approval</h2>
                  <p className="text-[13px] text-slate-600 leading-relaxed">
                    Your details (name, email ID, and securely hashed password) have been saved with status{' '}
                    <strong>Pending</strong>. Once the Developer grants access in User Profiles, you can sign in.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('signin');
                      setRegSubmitted(false);
                    }}
                    className="mt-2 px-4 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <h2 className="text-[20px] font-bold text-slate-900">Request New User Access</h2>
                    <p className="text-[13px] text-slate-500 mt-0.5">
                      Your password is stored as a salted hash only. The Developer must approve your account before login.
                    </p>
                  </div>

                  <form onSubmit={handleRegister} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] font-medium text-slate-600 mb-1">Full Name *</label>
                        <input
                          required
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="e.g., Priya R."
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-slate-600 mb-1">Username</label>
                        <input
                          value={regUsername}
                          onChange={(e) => setRegUsername(e.target.value)}
                          placeholder="Auto from email"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-[13px] font-mono focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[12px] font-medium text-slate-600 mb-1">Email ID *</label>
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="user@hospital.in"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] font-medium text-slate-600 mb-1">Department</label>
                        <select
                          value={regDept}
                          onChange={(e) => setRegDept(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-[13px] bg-white focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
                        >
                          {departments.map((d) => (
                            <option key={d.id} value={d.name}>
                              {d.name}
                            </option>
                          ))}
                          <option value="Lab Billing Desk">Lab Billing Desk</option>
                          <option value="Administration">Administration</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-slate-600 mb-1">Phone</label>
                        <input
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="Optional"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[12px] font-medium text-slate-600">Password *</label>
                        {regPassword && (
                          <span
                            className={`text-[11px] font-semibold ${
                              strength.label === 'Strong'
                                ? 'text-emerald-700'
                                : strength.label === 'Fair'
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                            }`}
                          >
                            {strength.label}
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          type={regShowPwd ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="At least 6 characters"
                          className="w-full pl-3 pr-10 py-2 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
                        />
                        <button
                          type="button"
                          onClick={() => setRegShowPwd((v) => !v)}
                          aria-label={regShowPwd ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {regShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{busy ? 'Submitting...' : 'Submit Access Request'}</span>
                    </button>
                  </form>
                </>
              )}
            </div>
          )}

          {/* DEVELOPER TAB */}
          {tab === 'developer' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-[20px] font-bold text-slate-900">Developer Access</h2>
                <p className="text-[13px] text-slate-500 mt-0.5">
                  Act as the Developer to connect your Google Sheet backend, approve new users, and assign roles.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <p className="text-[12px] font-semibold text-slate-700">Recommended: Connect with Google</p>
                <p className="text-[12px] text-slate-500">
                  Signs you in with Google Sheets access so you can save, approve, edit, and delete user accounts directly in your spreadsheet.
                </p>
                <GoogleButton onClick={handleGoogleLogin} loading={busy} label="Continue as Developer with Google" />
              </div>

              {!existingDeveloper ? (
                <form onSubmit={handleDeveloperClaim} className="space-y-3 pt-1 border-t border-slate-100">
                  <div className="flex items-center gap-2 pt-2">
                    <KeyRound className="w-4 h-4 text-[#0C4A6E]" />
                    <p className="text-[13px] font-semibold text-slate-800">First-Time Local Developer Setup</p>
                  </div>
                  <p className="text-[12px] text-slate-500">
                    No developer password is set yet. Create your own Developer credentials below (stored as a salted hash only).
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-slate-600 mb-1">Developer Name *</label>
                      <input
                        required
                        value={devName}
                        onChange={(e) => setDevName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-slate-600 mb-1">Username</label>
                      <input
                        value={devUsername}
                        onChange={(e) => setDevUsername(e.target.value)}
                        placeholder="e.g., developer"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-[13px] font-mono focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-slate-600 mb-1">Email ID *</label>
                    <input
                      type="email"
                      required
                      value={devEmail}
                      onChange={(e) => setDevEmail(e.target.value)}
                      placeholder="developer@hospital.in"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[12px] font-medium text-slate-600">Developer Password *</label>
                      {devPassword && (
                        <span
                          className={`text-[11px] font-semibold ${
                            strength.label === 'Strong'
                              ? 'text-emerald-700'
                              : strength.label === 'Fair'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                          }`}
                        >
                          {strength.label}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type={devShowPwd ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={devPassword}
                        onChange={(e) => setDevPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full pl-3 pr-10 py-2 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
                      />
                      <button
                        type="button"
                        onClick={() => setDevShowPwd((v) => !v)}
                        aria-label={devShowPwd ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {devShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    Create Developer Account &amp; Enter
                  </button>
                </form>
              ) : (
                <form onSubmit={handlePasswordSignIn} className="space-y-3 pt-1 border-t border-slate-100">
                  <p className="text-[12px] text-slate-500 pt-2">
                    Developer account is already configured (<span className="font-mono text-slate-700">{existingDeveloper.email}</span>). Sign in below:
                  </p>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Developer email or username"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
                  />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Developer password"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] transition-colors cursor-pointer"
                  >
                    Sign In as Developer
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
