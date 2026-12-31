import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { useLabSuite } from '../../context/LabSuiteContext';
import { hashPassword, passwordStrengthLabel, verifyPassword } from '../../lib/crypto';
import { Modal } from '../ui/CommonUI';

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ open, onClose }) => {
  const { authSession, localAccounts, updateUserPassword, showToast } = useLabSuite();
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!authSession) return null;

  const strength = passwordStrengthLabel(newPwd);
  const matchedLocal = localAccounts.find(
    (a) =>
      a.userId === authSession.userId ||
      (authSession.email && a.email.toLowerCase() === authSession.email.toLowerCase()) ||
      a.username.toLowerCase() === authSession.username.toLowerCase()
  );
  const requiresCurrentCheck = Boolean(matchedLocal?.passwordHash && matchedLocal?.passwordSalt);

  const resetForm = () => {
    setCurrentPwd('');
    setNewPwd('');
    setConfirmPwd('');
    setError(null);
    setShowPwd(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPwd.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setError('New passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      if (requiresCurrentCheck && matchedLocal) {
        const ok = await verifyPassword(currentPwd, matchedLocal.passwordHash, matchedLocal.passwordSalt);
        if (!ok) {
          setError('Current password is incorrect.');
          return;
        }
      }
      const { hashHex, saltHex } = await hashPassword(newPwd);
      const id = matchedLocal?.userId || authSession.email || authSession.username;
      const result = await updateUserPassword(id, hashHex, saltHex);

      resetForm();
      onClose();
      showToast(
        result.updatedSheet
          ? 'Password updated locally and synced to Google Sheets.'
          : 'Password updated. Will auto-sync to Google Sheets once connected.',
        'success'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) {
          resetForm();
          onClose();
        }
      }}
      title="Change Password"
      subtitle={`Signed in as ${authSession.fullName || authSession.username} (${authSession.email})`}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-3 rounded-lg bg-[#F0F9FF] border border-[#BAE6FD] text-[12px] text-[#0C4A6E] flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#0F766E]" />
          <span>
            Your new password is stored securely as a salted PBKDF2 hash and updated automatically in the connected Google Sheet backend.
          </span>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-[12px] text-rose-800">
            {error}
          </div>
        )}

        {requiresCurrentCheck && (
          <div>
            <label className="block text-[12px] font-medium text-slate-600 mb-1">Current Password</label>
            <input
              type={showPwd ? 'text' : 'password'}
              required
              value={currentPwd}
              onChange={(e) => setCurrentPwd(e.target.value)}
              placeholder="Enter current password"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
            />
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[12px] font-medium text-slate-600">New Password (min 6 chars)</label>
            {newPwd && (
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
              type={showPwd ? 'text' : 'password'}
              required
              minLength={6}
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              placeholder="Enter new password"
              className="w-full pl-3 pr-10 py-2 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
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

        <div>
          <label className="block text-[12px] font-medium text-slate-600 mb-1">Confirm New Password</label>
          <input
            type={showPwd ? 'text' : 'password'}
            required
            minLength={6}
            value={confirmPwd}
            onChange={(e) => setConfirmPwd(e.target.value)}
            placeholder="Re-enter new password"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0C4A6E]/25"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              resetForm();
              onClose();
            }}
            className="px-4 py-2 rounded-lg border border-slate-200 text-[13px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer disabled:opacity-50"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{busy ? 'Updating...' : 'Save New Password'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
