import React, { useEffect, useState } from 'react';
import { Activity, CloudCheck, Download, FileSpreadsheet, Plus, RotateCcw, Shield, Trash2, UserCheck, Users } from 'lucide-react';
import { useLabSuite } from '../context/LabSuiteContext';
import type { RolePermission, UserRole } from '../types/lab';
import { KpiCard, Modal, PageTabs, StatusLabel } from '../components/ui/CommonUI';

const TABS = [
  'Users & Role Permissions',
  'Hospital Profile & GSTIN',
  'Bill Numbering & Series',
  'Audit Log & Backups',
];

export const AdminPage: React.FC = () => {
  const {
    staffUsers,
    rolePermissions,
    hospitalProfile,
    billSeries,
    auditLogs,
    activeTabHint,
    addStaffUser,
    toggleStaffActive,
    deleteStaffUser,
    toggleRolePermission,
    updateHospitalProfile,
    updateBillSeries,
    clearTransactionData,
    resetAllData,
    navigate,
    showToast,
  } = useLabSuite();

  const [activeTab, setActiveTab] = useState(activeTabHint && TABS.includes(activeTabHint) ? activeTabHint : TABS[0]);

  // Add user modal
  const [userModal, setUserModal] = useState(false);
  const [uUsername, setUUsername] = useState('');
  const [uName, setUName] = useState('');
  const [uRole, setURole] = useState<UserRole>('Lab Tech');
  const [uDept, setUDept] = useState('Biochemistry');
  const [uEmail, setUEmail] = useState('');

  // Profile form
  const [profileDraft, setProfileDraft] = useState(hospitalProfile);
  // Series form
  const [seriesDraft, setSeriesDraft] = useState(billSeries);
  // Confirm modals
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    if (activeTabHint && TABS.includes(activeTabHint)) setActiveTab(activeTabHint);
  }, [activeTabHint]);

  useEffect(() => {
    setProfileDraft(hospitalProfile);
  }, [hospitalProfile]);

  useEffect(() => {
    setSeriesDraft(billSeries);
  }, [billSeries]);

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uUsername.trim() || !uName.trim()) return;
    addStaffUser({
      username: uUsername.trim(),
      fullName: uName.trim(),
      role: uRole,
      department: uDept,
      email: uEmail.trim() || `${uUsername.trim()}@gurumurthyhospital.in`,
      active: true,
    });
    setUserModal(false);
    setUUsername('');
    setUName('');
    setUEmail('');
  };

  const handleExportBackup = () => {
    const payload = localStorage.getItem('gmh_lab_suite_v26_18_state') || '{}';
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gmh-lab-suite-backup.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Backup snapshot downloaded as JSON.');
  };

  const permKeys: Array<{ key: keyof Omit<RolePermission, 'role'>; label: string }> = [
    { key: 'billing', label: 'Billing' },
    { key: 'inventory', label: 'Inventory' },
    { key: 'accounts', label: 'Accounts' },
    { key: 'reports', label: 'Reports' },
    { key: 'masters', label: 'Masters' },
    { key: 'admin', label: 'Admin' },
  ];

  return (
    <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#1E293B] tracking-tight">{activeTab}</h1>
          <p className="text-[14px] text-[#475569]">Admin · Users, roles, hospital profile, numbering & audit controls</p>
        </div>
        <button
          type="button"
          onClick={() => setUserModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] clinical-shadow cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Staff User</span>
        </button>
      </section>

      <PageTabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard title="Active Staff Users" value={`${staffUsers.filter((u) => u.active).length}`} badgeText={`${staffUsers.length} total`} badgeVariant="success" subtitle="RBAC enabled accounts" icon={<Users className="w-4 h-4" />} iconBg="bg-[#CCFBF1]" iconColor="text-[#115E59]" />
        <KpiCard title="Active Sessions" value="2" badgeText="Desk live" badgeVariant="primary" subtitle="gmhhospital · priya.billing" icon={<UserCheck className="w-4 h-4" />} iconBg="bg-[#E0F2FE]" iconColor="text-[#0C4A6E]" />
        <KpiCard title="Last Cloud Backup" value="Today" badgeText="Verified" badgeVariant="secondary" subtitle="28 Dec 2026, 04:00 PM" icon={<CloudCheck className="w-4 h-4" />} iconBg="bg-[#ECFDF5]" iconColor="text-[#065F46]" />
        <KpiCard title="Audit Events (24h)" value={`${auditLogs.length}`} badgeText="Logged" badgeVariant="neutral" subtitle="Immutable trail" icon={<Activity className="w-4 h-4" />} iconBg="bg-[#F1F5F9]" iconColor="text-[#475569]" />
      </section>

      {activeTab === 'Users & Role Permissions' && (
        <div className="space-y-5">
          <section className="bg-white border border-[#A7F3D0] rounded-[10px] p-4 clinical-shadow flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#ECFDF5] text-[#047857] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-[14px] font-semibold text-[#1E293B]">Google Sheets User Login Profiles</h2>
                <p className="text-[12px] text-[#475569]">
                  Add multiple staff login accounts (username, email ID, salted hashed password & role) backed directly by Google Sheets.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('user-profiles')}
              className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer whitespace-nowrap"
            >
              Open User Logins (Sheets) →
            </button>
          </section>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <section className="xl:col-span-7 bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0]">
              <h2 className="text-[16px] font-semibold text-[#1E293B]">Hospital & Lab User Accounts</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Username</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Staff Name</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Role</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Last Active</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Status</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569] text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {staffUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-4 text-center text-[13px] text-[#627188]">
                        No local staff users added yet. Use Google Sheets User Access above or click &quot;Add Staff User&quot;.
                      </td>
                    </tr>
                  ) : (
                    staffUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E] whitespace-nowrap">{u.username}</td>
                        <td className="py-3 px-4 text-[13px] font-semibold text-[#1E293B] whitespace-nowrap">{u.fullName}</td>
                        <td className="py-3 px-4 text-[12px] text-[#475569] whitespace-nowrap">{u.role}</td>
                        <td className="py-3 px-4 text-[12px] text-[#627188] whitespace-nowrap">{u.lastActive}</td>
                        <td className="py-3 px-4 whitespace-nowrap"><StatusLabel status={u.active ? 'Active' : 'Inactive'} /></td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleStaffActive(u.id)}
                              className="px-2.5 py-1 rounded-lg border border-[#CBD5E1] text-[12px] font-medium text-[#0C4A6E] hover:bg-[#E0F2FE] cursor-pointer"
                            >
                              {u.active ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteStaffUser(u.id)}
                              title={`Delete ${u.username}`}
                              aria-label={`Delete staff user ${u.username}`}
                              className="p-1.5 rounded-lg text-[#9F1239] hover:bg-[#FFF1F2] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <aside className="xl:col-span-5 flex flex-col gap-5">
            <section className="bg-white border border-[#E2E8F0] rounded-[10px] p-5 clinical-shadow overflow-hidden">
              <h2 className="text-[16px] font-semibold text-[#1E293B] mb-3">Quick Role Permissions</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0]">
                      <th className="py-2 text-[11px] font-semibold text-[#475569]">Role</th>
                      {permKeys.map((pk) => (
                        <th key={pk.key} className="py-2 px-1 text-[11px] font-semibold text-[#475569] text-center">{pk.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {rolePermissions.map((rp) => (
                      <tr key={rp.role}>
                        <td className="py-2.5 text-[12px] font-medium text-[#1E293B] whitespace-nowrap">{rp.role}</td>
                        {permKeys.map((pk) => (
                          <td key={pk.key} className="py-2.5 px-1 text-center">
                            <input
                              type="checkbox"
                              checked={rp[pk.key]}
                              onChange={() => toggleRolePermission(rp.role, pk.key)}
                              aria-label={`${rp.role} ${pk.label} permission`}
                              className="w-4 h-4 accent-[#0F766E] cursor-pointer"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-[10px] p-5 clinical-shadow flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#E0F2FE] text-[#0C4A6E] flex items-center justify-center shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-[15px] font-semibold text-[#1E293B]">Hospital Suite License</h2>
                <p className="text-[13px] text-[#475569] mt-0.5">
                  Gurumurthy Lab Suite V26.18 · Enterprise Multispeciality Edition
                </p>
                <p className="font-mono text-[11px] text-[#047857] mt-1">
                  NABL Ref: {hospitalProfile.nablCertNo} · Valid through Dec 2028
                </p>
              </div>
            </section>
          </aside>
        </div>
        </div>
      )}

      {activeTab === 'Hospital Profile & GSTIN' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateHospitalProfile(profileDraft);
          }}
          className="bg-white border border-[#E2E8F0] rounded-[10px] p-6 clinical-shadow max-w-3xl space-y-4"
        >
          <p className="text-[13px] text-[#627188]">Changes here update the Print Lab Bill Receipt letterhead immediately.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Hospital Name</label>
              <input value={profileDraft.name} onChange={(e) => setProfileDraft({ ...profileDraft, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Department Tagline</label>
              <input value={profileDraft.tagline} onChange={(e) => setProfileDraft({ ...profileDraft, tagline: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Accreditation Label</label>
              <input value={profileDraft.accreditation} onChange={(e) => setProfileDraft({ ...profileDraft, accreditation: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Address</label>
              <input value={profileDraft.address} onChange={(e) => setProfileDraft({ ...profileDraft, address: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">GSTIN</label>
              <input value={profileDraft.gstin} onChange={(e) => setProfileDraft({ ...profileDraft, gstin: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">NABL Cert No</label>
              <input value={profileDraft.nablCertNo} onChange={(e) => setProfileDraft({ ...profileDraft, nablCertNo: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Phone</label>
              <input value={profileDraft.phone} onChange={(e) => setProfileDraft({ ...profileDraft, phone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Email</label>
              <input value={profileDraft.email} onChange={(e) => setProfileDraft({ ...profileDraft, email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
          </div>
          <div className="pt-2">
            <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer">
              Save Hospital Profile
            </button>
          </div>
        </form>
      )}

      {activeTab === 'Bill Numbering & Series' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateBillSeries(seriesDraft);
          }}
          className="bg-white border border-[#E2E8F0] rounded-[10px] p-6 clinical-shadow max-w-2xl space-y-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Lab Bill Prefix</label>
              <input value={seriesDraft.labBillPrefix} onChange={(e) => setSeriesDraft({ ...seriesDraft, labBillPrefix: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Next Bill Number</label>
              <input type="number" value={seriesDraft.labBillNextNo} onChange={(e) => setSeriesDraft({ ...seriesDraft, labBillNextNo: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono tabular-nums" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Sample ID Prefix</label>
              <input value={seriesDraft.samplePrefix} onChange={(e) => setSeriesDraft({ ...seriesDraft, samplePrefix: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Next Sample Number</label>
              <input type="number" value={seriesDraft.sampleNextNo} onChange={(e) => setSeriesDraft({ ...seriesDraft, sampleNextNo: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono tabular-nums" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">PO Prefix</label>
              <input value={seriesDraft.poPrefix} onChange={(e) => setSeriesDraft({ ...seriesDraft, poPrefix: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Voucher Prefix</label>
              <input value={seriesDraft.voucherPrefix} onChange={(e) => setSeriesDraft({ ...seriesDraft, voucherPrefix: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" />
            </div>
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer">
            Save Numbering Series
          </button>
        </form>
      )}

      {activeTab === 'Audit Log & Backups' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download JSON Backup</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-[#BE123C] text-[#BE123C] text-[13px] font-semibold hover:bg-[#FFF1F2] cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear Patient &amp; Purchase Data</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#475569] text-[13px] font-semibold hover:bg-[#F8FAFC] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restore Demo Dataset</span>
            </button>
          </div>

          <section className="bg-white border border-[#E2E8F0] rounded-[10px] clinical-shadow overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0]">
              <h2 className="text-[16px] font-semibold text-[#1E293B]">System Audit Trail</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Timestamp</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">User</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Module</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Action</th>
                    <th className="py-3 px-4 text-[12px] font-semibold text-[#475569]">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 px-4 text-center text-[13px] text-[#627188]">
                        No audit events recorded yet. Actions you perform will be logged here automatically.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-4 font-mono text-[12px] text-[#627188] whitespace-nowrap">{log.timestamp}</td>
                        <td className="py-3 px-4 font-mono text-[12px] text-[#0C4A6E] whitespace-nowrap">{log.user}</td>
                        <td className="py-3 px-4 whitespace-nowrap"><StatusLabel status={log.module} variant="neutral" /></td>
                        <td className="py-3 px-4 text-[13px] font-semibold text-[#1E293B] whitespace-nowrap">{log.action}</td>
                        <td className="py-3 px-4 text-[13px] text-[#475569]">{log.details}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      <Modal open={userModal} onClose={() => setUserModal(false)} title="Add Staff User Account">
        <form onSubmit={handleAddUser} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Username</label>
              <input value={uUsername} onChange={(e) => setUUsername(e.target.value)} placeholder="e.g., deepa.lab" className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-mono" required />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Role</label>
              <select value={uRole} onChange={(e) => setURole(e.target.value as UserRole)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px] bg-white">
                <option value="Lab Tech">Lab Tech</option>
                <option value="Billing Lead">Billing Lead</option>
                <option value="Accountant">Accountant</option>
                <option value="Pharmacist / Store">Pharmacist / Store</option>
                <option value="Super Admin">Super Admin</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Full Name</label>
            <input value={uName} onChange={(e) => setUName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Department</label>
              <input value={uDept} onChange={(e) => setUDept(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Email</label>
              <input value={uEmail} onChange={(e) => setUEmail(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-[13px]" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setUserModal(false)} className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-[13px] font-semibold hover:bg-[#0C4A6E] cursor-pointer">Create User</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Clear Patient & Purchase Data?"
        subtitle="Empties transactions while keeping all your created options and master definitions"
      >
        <div className="space-y-4">
          <p className="text-[13px] text-[#475569]">
            This will remove all patient bills, lab reports, QC runs, accounts/vouchers, purchase orders, and stock movement history, and reset reagent stock quantities to 0.
          </p>
          <p className="text-[13px] text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg px-3 py-2">
            Your Lab Test Master, Indian-guideline report templates, Reagent Master definitions (including tests per unit &amp; usage per test), doctors, suppliers, and departments will be preserved.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setConfirmClearOpen(false)}
              className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                clearTransactionData();
                setConfirmClearOpen(false);
              }}
              className="px-4 py-2 rounded-lg bg-[#BE123C] text-white text-[13px] font-semibold hover:bg-[#9F1239] cursor-pointer"
            >
              Confirm Clear Data
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        title="Restore Demo Dataset?"
        subtitle="Reloads sample patient bills, reports, and purchase orders"
      >
        <div className="space-y-4">
          <p className="text-[13px] text-[#475569]">
            This will replace current local data with the sample demo dataset. Your connected Google Sheet user profiles are not modified.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setConfirmResetOpen(false)}
              className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[13px] font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                resetAllData();
                setConfirmResetOpen(false);
              }}
              className="px-4 py-2 rounded-lg bg-[#0C4A6E] text-white text-[13px] font-semibold hover:bg-[#0F766E] cursor-pointer"
            >
              Restore Demo Data
            </button>
          </div>
        </div>
      </Modal>
    </main>
  );
};
