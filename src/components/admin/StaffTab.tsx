import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  ALL_PERMISSIONS,
  PERMISSION_LABELS_AR,
  ROLE_LABELS_AR,
  assignableRoles,
  canManage,
  permissionsForCaller,
  type StaffMember,
  type StaffRole,
} from '@/lib/staff';
import { Loader2, ShieldCheck, Trash2, UserPlus } from 'lucide-react';

export function StaffTab({ callerRole, callerId }: { callerRole: StaffRole; callerId: string }) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newRole, setNewRole] = useState<StaffRole>('EMPLOYEE');
  const [newPerms, setNewPerms] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  const grantable = permissionsForCaller(callerRole);
  const creatable = assignableRoles(callerRole);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: fnError } = await supabase.functions.invoke<{
      staff?: StaffMember[];
    }>('manage-users', { body: { action: 'list' } });
    if (fnError || !data?.staff) {
      setError(fnError?.message || 'تعذر تحميل قائمة الموظفين.');
    } else {
      setStaff(data.staff);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function createStaff(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);

    const { data, error: fnError } = await supabase.functions.invoke<{
      ok?: boolean;
      error?: string;
    }>('manage-users', {
      body: {
        action: 'create',
        email: email.trim(),
        password,
        role: newRole,
        permissions: newPerms,
      },
    });

    setSaving(false);

    if (fnError || !data?.ok) {
      setError(data?.error || fnError?.message || 'تعذر إنشاء الحساب.');
      return;
    }

    setNotice('تم إنشاء حساب الموظف بنجاح.');
    setEmail('');
    setPassword('');
    setNewRole('EMPLOYEE');
    setNewPerms({});
    setShowForm(false);
    load();
  }

  async function changeRole(member: StaffMember, role: StaffRole) {
    setError(null);
    setNotice(null);
    const { data, error: fnError } = await supabase.functions.invoke<{
      ok?: boolean;
      error?: string;
    }>('manage-users', {
      body: { action: 'change_role', user_id: member.user_id, role },
    });
    if (fnError || !data?.ok) {
      setError(data?.error || fnError?.message || 'تعذر تغيير الدور.');
      return;
    }
    setNotice('تم تغيير الدور بنجاح.');
    load();
  }

  async function togglePerm(member: StaffMember, perm: string) {
    setError(null);
    setNotice(null);
    const next = { ...member.permissions, [perm]: !member.permissions[perm] };
    const { data, error: fnError } = await supabase.functions.invoke<{
      ok?: boolean;
      error?: string;
    }>('manage-users', {
      body: {
        action: 'update_permissions',
        user_id: member.user_id,
        permissions: next,
      },
    });
    if (fnError || !data?.ok) {
      setError(data?.error || fnError?.message || 'تعذر تحديث الصلاحيات.');
      return;
    }
    load();
  }

  async function deleteStaff(member: StaffMember) {
    if (!window.confirm(`هل تريد حذف حساب ${member.email}؟`)) return;
    setError(null);
    setNotice(null);
    const { data, error: fnError } = await supabase.functions.invoke<{
      ok?: boolean;
      error?: string;
    }>('manage-users', {
      body: { action: 'delete', user_id: member.user_id },
    });
    if (fnError || !data?.ok) {
      setError(data?.error || fnError?.message || 'تعذر حذف الحساب.');
      return;
    }
    setNotice('تم حذف الحساب.');
    load();
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-teal-400" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-white">إدارة الحسابات والصلاحيات</h2>
        {creatable.length > 0 && (
          <button onClick={() => setShowForm((v) => !v)} className="btn-primary text-sm">
            <UserPlus className="h-4 w-4" /> إضافة حساب
          </button>
        )}
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-4 rounded-lg border border-teal-500/40 bg-teal-500/10 px-4 py-2.5 text-sm text-teal-300">
          {notice}
        </div>
      )}

      {showForm && (
        <form onSubmit={createStaff} className="card mb-6 space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">البريد الإلكتروني</label>
              <input
                type="email"
                className="input-field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                dir="ltr"
                required
              />
            </div>
            <div>
              <label className="label-field">كلمة المرور</label>
              <input
                type="password"
                className="input-field"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                dir="ltr"
                minLength={8}
                autoComplete="new-password"
                required
              />
            </div>
            <div>
              <label className="label-field">الدور</label>
              <select
                className="input-field"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as StaffRole)}
              >
                {creatable.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS_AR[r]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-field">الصلاحيات</label>
              <div className="flex flex-wrap gap-2 pt-1">
                {ALL_PERMISSIONS.filter((p) => grantable.includes(p)).map((p) => (
                  <label
                    key={p}
                    className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      newPerms[p]
                        ? 'border-teal-500 bg-teal-500/15 text-teal-300'
                        : 'border-navy-700 text-navy-300 hover:border-navy-500'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={!!newPerms[p]}
                      onChange={() => setNewPerms((prev) => ({ ...prev, [p]: !prev[p] }))}
                    />
                    {PERMISSION_LABELS_AR[p]}
                  </label>
                ))}
              </div>
            </div>
          </div>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            إنشاء الحساب
          </button>
        </form>
      )}

      <div className="space-y-3">
        {staff.map((member) => {
          const manageable = canManage(callerRole, member.role) && member.user_id !== callerId;
          const editablePerms = manageable ? grantable : [];
          return (
            <div key={member.user_id} className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-white" dir="ltr">
                    {member.email}
                  </div>
                  <div className="mt-0.5 text-xs text-navy-400">
                    {ROLE_LABELS_AR[member.role]}
                    {!member.is_active && ' · غير مفعّل'}
                  </div>
                </div>

                {manageable && (
                  <div className="flex items-center gap-2">
                    <select
                      className="input-field !w-auto !py-1.5 text-sm"
                      value={member.role}
                      onChange={(e) => changeRole(member, e.target.value as StaffRole)}
                    >
                      <option value={member.role}>{ROLE_LABELS_AR[member.role]}</option>
                      {assignableRoles(callerRole)
                        .filter((r) => r !== member.role)
                        .map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS_AR[r]}
                          </option>
                        ))}
                    </select>
                    <button
                      onClick={() => deleteStaff(member)}
                      className="rounded-lg bg-rose-500/15 p-2 text-rose-300 hover:bg-rose-500/25"
                      aria-label="حذف الحساب"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              {(editablePerms.length > 0 || member.role === 'OWNER') && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-navy-800 pt-3">
                  {member.role === 'OWNER' ? (
                    <span className="text-xs text-navy-400">يملك جميع الصلاحيات</span>
                  ) : (
                    ALL_PERMISSIONS.filter((p) => editablePerms.includes(p)).map((p) => (
                      <button
                        key={p}
                        type="button"
                        disabled={!manageable}
                        onClick={() => togglePerm(member, p)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                          member.permissions[p]
                            ? 'border-teal-500 bg-teal-500/15 text-teal-300'
                            : 'border-navy-700 text-navy-400 hover:border-navy-500'
                        }`}
                      >
                        {PERMISSION_LABELS_AR[p]}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

