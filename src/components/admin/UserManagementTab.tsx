import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Loader2, Plus, RefreshCw, Trash2, Shield, Users, KeyRound } from 'lucide-react';

type Role = 'OWNER' | 'DEPUTY' | 'MANAGER' | 'EMPLOYEE';
type StaffUser = { id: string; email: string | null; full_name: string | null; account_number: string | null; role: Role; permissions: string[] };
const permissionOptions = [
  { id: 'orders.view', label: 'عرض الطلبات' },
  { id: 'orders.update', label: 'تحديث حالة الطلبات' },
  { id: 'orders.delete', label: 'حذف الطلبات' },
  { id: 'services.manage', label: 'إدارة الخدمات والأسعار' },
  { id: 'reviews.manage', label: 'إدارة التقييمات' },
  { id: 'settings.manage', label: 'إدارة الإعدادات' },
  { id: 'offers.manage', label: 'إدارة العروض والخصومات' },
];

export function UserManagementTab({ currentRole }: { currentRole: Role }) {
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resettingUserId, setResettingUserId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>(currentRole === 'OWNER' ? 'DEPUTY' : currentRole === 'DEPUTY' ? 'MANAGER' : 'EMPLOYEE');
  const [permissions, setPermissions] = useState<string[]>(currentRole === 'OWNER' ? ['orders.view', 'orders.update'] : ['orders.view']);

  const allowedRoles: Role[] = currentRole === 'OWNER'
    ? ['DEPUTY', 'MANAGER', 'EMPLOYEE']
    : currentRole === 'DEPUTY' ? ['MANAGER', 'EMPLOYEE'] : ['EMPLOYEE'];
  const allowedPermissions = currentRole === 'OWNER'
    ? permissionOptions
    : currentRole === 'DEPUTY'
      ? permissionOptions.filter(p => p.id !== 'settings.manage' && p.id !== 'offers.manage')
      : permissionOptions.filter(p => ['orders.view', 'orders.update'].includes(p.id));

  async function call(action: string, payload: Record<string, unknown> = {}) {
    const { data, error: invokeError } = await supabase.functions.invoke('manage-users', { body: { action, ...payload } });
    if (invokeError) throw new Error(invokeError.message);
    if (data?.error) throw new Error(data.error);
    return data;
  }

  async function loadUsers() {
    setLoading(true); setError('');
    try {
      const data = await call('list');
      setUsers(Array.isArray(data.users) ? data.users : []);
    } catch (e) { setError(e instanceof Error ? e.message : 'تعذر تحميل المستخدمين'); }
    finally { setLoading(false); }
  }

  useEffect(() => { void loadUsers(); }, []);

  async function createUser(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      const created = await call('create', { full_name: fullName.trim(), email: email.trim(), password, role, permissions });
      setFullName(''); setEmail(''); setPassword(''); setNotice(`تم إنشاء الحساب. سلّم كلمة المرور الأولية لصاحب الحساب ليغيّرها بعد أول دخول. رقم الحساب: ${created.account_number}`);
      await loadUsers();
    } catch (e) { setError(e instanceof Error ? e.message : 'تعذر إنشاء الحساب'); }
    finally { setSaving(false); }
  }

  async function changeRole(user: StaffUser, nextRole: Role) {
    setError(''); setNotice('');
    try { await call('change_role', { user_id: user.id, role: nextRole }); setNotice('تم تحديث الدور.'); await loadUsers(); }
    catch (e) { setError(e instanceof Error ? e.message : 'تعذر تحديث الدور'); }
  }

  async function changePermissions(user: StaffUser, permission: string, checked: boolean) {
    const next = checked ? [...user.permissions, permission] : user.permissions.filter(p => p !== permission);
    setError('');
    try { await call('set_permissions', { user_id: user.id, permissions: next }); setUsers(old => old.map(u => u.id === user.id ? { ...u, permissions: next } : u)); }
    catch (e) { setError(e instanceof Error ? e.message : 'تعذر تحديث الصلاحيات'); }
  }

  async function changeName(user: StaffUser) {
    const nextName = window.prompt('أدخل الاسم الجديد للحساب:', user.full_name ?? '');
    if (nextName === null) return;
    if (!nextName.trim()) { setError('الاسم لا يمكن أن يكون فارغاً.'); return; }
    setError(''); setNotice('');
    try {
      await call('update_profile', { user_id: user.id, full_name: nextName.trim() });
      setUsers(old => old.map(u => u.id === user.id ? { ...u, full_name: nextName.trim() } : u));
      setNotice('تم تحديث الاسم.');
    } catch (e) { setError(e instanceof Error ? e.message : 'تعذر تحديث الاسم'); }
  }

  async function sendPasswordReset(user: StaffUser) {
    if (currentRole !== 'OWNER' || !user.email) return;
    if (!window.confirm(`إرسال رابط إعادة تعيين كلمة المرور إلى ${user.email}؟ لن تظهر كلمة المرور للمالك، وسيختارها صاحب البريد بنفسه.`)) return;
    setResettingUserId(user.id); setError(''); setNotice('');
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${window.location.origin}${window.location.pathname}`,
      });
      if (resetError) throw resetError;
      setNotice(`تم طلب إرسال رابط الاستعادة إلى ${user.email}. يجب على صاحب البريد فتح الرابط واختيار كلمة مرور جديدة. إذا لم تصل الرسالة، افحص إعدادات البريد غير المرغوب فيه وخدمة SMTP.`);
    } catch (e) {
      setError(e instanceof Error ? `تعذر إرسال رابط الاستعادة: ${e.message}` : 'تعذر إرسال رابط الاستعادة');
    } finally {
      setResettingUserId(null);
    }
  }

  async function removeUser(user: StaffUser) {
    if (!window.confirm(`هل تريد حذف حساب ${user.email ?? 'هذا المستخدم'} نهائياً؟`)) return;
    setError(''); setNotice('');
    try { await call('delete', { user_id: user.id }); setNotice('تم حذف الحساب.'); await loadUsers(); }
    catch (e) { setError(e instanceof Error ? e.message : 'تعذر حذف الحساب'); }
  }

  return <section className="space-y-6" dir="rtl">
    <div className="flex items-center justify-between gap-3">
      <div><h2 className="text-xl font-bold text-white">إدارة المستخدمين والصلاحيات</h2><p className="mt-1 text-sm text-navy-400">إنشاء حسابات الإدارة وتحديد أدوارها.</p></div>
      <button onClick={() => void loadUsers()} className="btn-ghost"><RefreshCw className="h-4 w-4" /> تحديث</button>
    </div>
    {error && <p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}
    {notice && <p className="rounded-lg border border-teal-500/40 bg-teal-500/10 p-3 text-sm text-teal-300">{notice}</p>}
    <form onSubmit={createUser} className="card space-y-4 p-5">
      <h3 className="flex items-center gap-2 font-bold text-white"><Plus className="h-4 w-4" /> إضافة مستخدم</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm text-navy-300">الاسم الكامل<input className="input-field mt-1" type="text" required maxLength={100} value={fullName} onChange={e=>setFullName(e.target.value)} /></label>
        <label className="text-sm text-navy-300">البريد الإلكتروني<input className="input-field mt-1" type="email" required value={email} onChange={e=>setEmail(e.target.value)} dir="ltr" /></label>
        <label className="text-sm text-navy-300">كلمة المرور الأولية<input className="input-field mt-1" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} dir="ltr" /></label>
        <label className="text-sm text-navy-300">الدور<select className="input-field mt-1" value={role} onChange={e=>setRole(e.target.value as Role)}>{allowedRoles.map(r=><option key={r} value={r}>{({DEPUTY:'نائب المالك',MANAGER:'مدير',EMPLOYEE:'موظف'} as Record<string,string>)[r]}</option>)}</select></label>
      </div>
      <div><p className="mb-2 text-sm font-medium text-navy-300">الصلاحيات</p><div className="grid gap-2 sm:grid-cols-2">{allowedPermissions.map(p=><label key={p.id} className="flex items-center gap-2 text-sm text-navy-200"><input type="checkbox" checked={permissions.includes(p.id)} onChange={e=>setPermissions(old=>e.target.checked?[...old,p.id]:old.filter(x=>x!==p.id))} />{p.label}</label>)}</div></div>
      <button disabled={saving} className="btn-primary" type="submit">{saving?<Loader2 className="h-4 w-4 animate-spin" />:<Plus className="h-4 w-4" />} إنشاء الحساب</button>
    </form>
    <div className="card overflow-hidden">
      <div className="flex items-center gap-2 border-b border-navy-800 p-4 text-white"><Users className="h-5 w-5 text-teal-400" /><h3 className="font-bold">الحسابات الحالية</h3></div>
      {loading ? <div className="flex justify-center p-8"><Loader2 className="h-7 w-7 animate-spin text-teal-400" /></div> : users.length === 0 ? <p className="p-6 text-sm text-navy-400">لا توجد حسابات إضافية.</p> :
        <div className="divide-y divide-navy-800">{users.map(user=><article key={user.id} className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-medium text-white">{user.full_name || 'بدون اسم مسجل'}</p><p className="mt-1 text-sm text-navy-300" dir="ltr">{user.email ?? 'بريد غير متاح'}</p><p className="mt-1 text-sm text-teal-300">رقم الحساب: <strong dir="ltr">{user.account_number ?? 'غير مخصص'}</strong></p><p className="mt-1 flex items-center gap-1 text-xs text-navy-400"><Shield className="h-3 w-3" />{({OWNER:'المالك',DEPUTY:'نائب المالك',MANAGER:'مدير',EMPLOYEE:'موظف'} as Record<string,string>)[user.role]}</p></div>
          <div className="flex items-center gap-2">{user.role !== 'OWNER' && currentRole !== 'MANAGER' && !(currentRole === 'DEPUTY' && user.role === 'DEPUTY') && <select aria-label="تغيير الدور" className="input-field !w-auto !py-2" value={user.role} onChange={e=>void changeRole(user,e.target.value as Role)}>{(currentRole==='OWNER'?['DEPUTY','MANAGER','EMPLOYEE']:['MANAGER','EMPLOYEE']).map(r=><option key={r} value={r}>{({DEPUTY:'نائب المالك',MANAGER:'مدير',EMPLOYEE:'موظف'} as Record<string,string>)[r]}</option>)}</select>}
          {(currentRole === 'OWNER' || currentRole === 'DEPUTY') && ['MANAGER', 'EMPLOYEE'].includes(user.role) && <button onClick={()=>void changeName(user)} className="rounded-lg border border-teal-500/30 px-3 py-2 text-xs text-teal-300 hover:bg-teal-500/10">تعديل الاسم</button>}
          {currentRole === 'OWNER' && user.role !== 'OWNER' && <button onClick={()=>void sendPasswordReset(user)} disabled={resettingUserId === user.id || !user.email} className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 px-3 py-2 text-xs text-amber-300 hover:bg-amber-500/10 disabled:opacity-50"><KeyRound className="h-3 w-3" />{resettingUserId === user.id ? 'جارٍ الإرسال...' : 'إعادة تعيين كلمة المرور'}</button>}
          {user.role !== 'OWNER' && !(currentRole === 'DEPUTY' && user.role === 'DEPUTY') && <button onClick={()=>void removeUser(user)} className="rounded-lg p-2 text-rose-300 hover:bg-rose-500/10" title="حذف الحساب"><Trash2 className="h-4 w-4" /></button>}</div></div>
          {user.role !== 'OWNER' && !(currentRole === 'DEPUTY' && user.role === 'DEPUTY') && <div className="flex flex-wrap gap-x-4 gap-y-2">{allowedPermissions.map(p=><label key={p.id} className="flex items-center gap-2 text-xs text-navy-300"><input type="checkbox" checked={user.permissions.includes(p.id)} onChange={e=>void changePermissions(user,p.id,e.target.checked)} />{p.label}</label>)}</div>}
        </article>)}</div>}
    </div>
  </section>;
}
