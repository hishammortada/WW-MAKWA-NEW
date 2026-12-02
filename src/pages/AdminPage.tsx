import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Settings } from '@/types';
import { AdminLogin } from '@/components/AdminLogin';
import { OrdersTab } from '@/components/admin/OrdersTab';
import { ServicesTab } from '@/components/admin/ServicesTab';
import { ReviewsTab } from '@/components/admin/ReviewsTab';
import { ReportsTab, SettingsTab } from '@/components/admin/ReportsSettingsTabs';
import { UserManagementTab } from '@/components/admin/UserManagementTab';
import { OffersTab } from '@/components/admin/OffersTab';
import { HeroImageTab } from '@/components/admin/HeroImageTab';
import { PieceTrackingTab } from '@/components/admin/PieceTrackingTab';
import {
  LogOut,
  ClipboardList,
  Scissors,
  Star,
  BarChart3,
  Settings as SettingsIcon,
  Store,
  ExternalLink,
  Lock,
  Megaphone,
} from 'lucide-react';

type Tab = 'orders' | 'pieces' | 'services' | 'reviews' | 'reports' | 'settings' | 'users' | 'offers' | 'hero';

export function AdminPage({
  onBackToStore,
  initialRecovery = false,
}: {
  onBackToStore: () => void;
  initialRecovery?: boolean;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('orders');
  const [settings, setSettings] = useState<Settings | null>(null);
  const [roleChecking, setRoleChecking] = useState(false);
const [isOwner, setIsOwner] = useState<boolean | null>(null);
const [currentRole, setCurrentRole] = useState<'OWNER' | 'DEPUTY' | 'MANAGER' | 'EMPLOYEE'>('OWNER');
  const [permissions, setPermissions] = useState<string[]>([]);
const [roleError, setRoleError] = useState<string | null>(null);

  const [recoveryMode, setRecoveryMode] = useState(initialRecovery);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [recoverySuccess, setRecoverySuccess] = useState<string | null>(null);
  const [recoverySaving, setRecoverySaving] = useState(false);

  useEffect(() => {
    let mounted = true;

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!mounted) return;

        setSession(nextSession);

        if (event === 'PASSWORD_RECOVERY') {
          setRecoveryMode(true);
          setRecoveryError(null);
          setRecoverySuccess(null);
        }
      }
    );

    async function initializeAuth() {
      const hashParams = new URLSearchParams(
        window.location.hash.replace(/^#/, '')
      );

      const accessToken = hashParams.get('access_token');
      const refreshToken = hashParams.get('refresh_token');
      const isRecovery = ['recovery', 'invite'].includes(hashParams.get('type') ?? '');

      if (isRecovery && accessToken && refreshToken) {
        setRecoveryMode(true);

        const { data, error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });

        if (!mounted) return;

        setLoading(false);

        if (error || !data.session) {
          setSession(null);
          setRecoveryError(
            `تعذر التحقق من رابط الاستعادة: ${
              error?.message || 'لم يتم إنشاء جلسة صالحة'
            }`
          );
          return;
        }

        setSession(data.session);
        setRecoveryError(null);

        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}#/admin/reset`
        );

        return;
      }

      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error) {
        setRecoveryError(`تعذر التحقق من الجلسة: ${error.message}`);
      }

      setSession(data.session);
      setLoading(false);
    }

    initializeAuth();

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (session && !recoveryMode) {
      supabase
        .from('settings')
        .select('*')
        .maybeSingle()
        .then(({ data }) => setSettings(data as Settings | null));
    }
  }, [session, recoveryMode]);

  useEffect(() => {
  if (!session || recoveryMode) return;

  let active = true;
  setRoleChecking(true);
  setIsOwner(null);
  setRoleError(null);

  supabase.functions.invoke('manage-users')
    .then(({ data, error }) => {
      if (!active) return;

      if (error) {
        setIsOwner(false);
        setRoleError(`تعذر التحقق من صلاحية المالك: ${error.message}`);
      } else if (data?.authenticated && ['OWNER', 'DEPUTY', 'MANAGER', 'EMPLOYEE'].includes(data?.role)) {
        setIsOwner(true);
        setCurrentRole(data.role);
        setPermissions(Array.isArray(data.permissions) ? data.permissions : []);
        setRoleError(null);
      } else {
        setIsOwner(false);
        setRoleError('هذا الحساب لا يملك صلاحية دخول لوحة الإدارة.');
      }

      setRoleChecking(false);
    })
    .catch((error) => {
      if (!active) return;
      setIsOwner(false);
      setRoleError('حدث خطأ أثناء التحقق من صلاحية المالك.');
      setRoleChecking(false);
    });

  return () => {
    active = false;
  };
}, [session, recoveryMode]);

  async function saveNewPassword(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setRecoveryError(null);
    setRecoverySuccess(null);

    if (!session) {
      setRecoveryError(
        'جلسة الاستعادة غير موجودة. يرجى فتح رابط استعادة صالح.'
      );
      return;
    }

    if (newPassword.length < 8) {
      setRecoveryError(
        'كلمة المرور يجب أن تتكون من 8 أحرف على الأقل.'
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setRecoveryError('كلمتا المرور غير متطابقتين.');
      return;
    }

    setRecoverySaving(true);

    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    setRecoverySaving(false);

    if (error) {
      setRecoveryError(
        `تعذر تحديث كلمة المرور: ${error.message}`
      );
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();

    setSession(sessionData.session);

    setRecoverySuccess(
      'تم تغيير كلمة المرور بنجاح.'
    );

    setNewPassword('');
    setConfirmPassword('');
    setRecoveryMode(false);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-950">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-500 border-t-transparent" />
      </div>
    );
  }

  if (recoveryMode) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-950 px-4">
        <div className="w-full max-w-md">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-500/15 ring-1 ring-teal-500/40">
              <Lock className="h-8 w-8 text-teal-400" />
            </div>

            <h1 className="text-2xl font-extrabold text-white">
              تعيين كلمة مرور جديدة
            </h1>

            <p className="mt-1 text-sm text-navy-400">
              أدخل كلمة مرور جديدة لحساب إدارة MKWA
            </p>
          </div>

          <div className="card p-6">
            <form onSubmit={saveNewPassword} className="space-y-4">
              <div>
                <label className="label-field" htmlFor="new-password">
                  كلمة المرور الجديدة
                </label>

                <input
                  id="new-password"
                  type="password"
                  className="input-field"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  dir="ltr"
                  minLength={8}
                  autoComplete="new-password"
                  required
                />
              </div>

              <div>
                <label className="label-field" htmlFor="confirm-password">
                  تأكيد كلمة المرور
                </label>

                <input
                  id="confirm-password"
                  type="password"
                  className="input-field"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  dir="ltr"
                  minLength={8}
                  autoComplete="new-password"
                  required
                />
              </div>

              {recoveryError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
                  {recoveryError}
                </div>
              )}

              {recoverySuccess && (
                <div className="rounded-lg border border-teal-500/40 bg-teal-500/10 px-4 py-2.5 text-sm text-teal-300">
                  {recoverySuccess}
                </div>
              )}

              <button
                type="submit"
                disabled={recoverySaving}
                className="btn-primary w-full"
              >
                {recoverySaving
                  ? 'جارٍ حفظ كلمة المرور...'
                  : 'حفظ كلمة المرور الجديدة'}
              </button>

              <button
                type="button"
                onClick={onBackToStore}
                className="btn-ghost w-full justify-center text-sm"
              >
                العودة إلى المتجر
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <AdminLogin
        onAuth={() =>
          supabase.auth
            .getSession()
            .then(({ data }) => setSession(data.session))
        }
      />
    );
  }
if (roleChecking || isOwner === null) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950">
      <div className="text-center">
        <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-teal-500 border-t-transparent" />
        <p className="text-sm text-navy-300">جارٍ التحقق من صلاحية المالك...</p>
      </div>
    </div>
  );
}

if (!isOwner) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950 px-4">
      <div className="w-full max-w-md rounded-2xl border border-rose-500/30 bg-navy-900 p-6 text-center">
        <h1 className="mb-3 text-xl font-bold text-white">لا توجد صلاحية للدخول</h1>
        <p className="mb-5 text-sm text-rose-300">
          {roleError || 'تعذر التحقق من صلاحية هذا الحساب.'}
        </p>
        <button
          onClick={async () => {
            await supabase.auth.signOut();
            setSession(null);
            setIsOwner(null);
          }}
          className="btn-primary w-full"
        >
          تسجيل الخروج
        </button>
      </div>
    </div>
  );
}
  const can = (permission: string) => currentRole === 'OWNER' || (currentRole === 'DEPUTY' && permission !== 'settings.manage') || permissions.includes(permission);
  const tabs: {
    id: Tab;
    label: string;
    icon: typeof ClipboardList;
  }[] = [
    ...(can('orders.view') ? [{ id: 'orders' as Tab, label: 'الطلبات', icon: ClipboardList }, { id: 'pieces' as Tab, label: 'تتبع القطع والباركود', icon: ClipboardList }] : []),
    ...(can('services.manage') ? [{ id: 'services' as Tab, label: 'الخدمات والأسعار', icon: Scissors }] : []),
    ...(can('reviews.manage') ? [{ id: 'reviews' as Tab, label: 'التقييمات', icon: Star }] : []),
    ...(can('orders.view') ? [{ id: 'reports' as Tab, label: 'التقارير', icon: BarChart3 }] : []),
    ...(can('settings.manage') ? [{ id: 'settings' as Tab, label: 'الإعدادات', icon: SettingsIcon }] : []),
    ...(['OWNER', 'DEPUTY'].includes(currentRole) ? [{ id: 'hero' as Tab, label: 'صورة الواجهة', icon: Store }] : []),
    ...(['OWNER', 'DEPUTY', 'MANAGER'].includes(currentRole) || permissions.includes('offers.manage') ? [{ id: 'offers' as Tab, label: 'العروض والخصومات', icon: Megaphone }] : []),
    ...(['OWNER', 'DEPUTY', 'MANAGER'].includes(currentRole) ? [{ id: 'users' as Tab, label: 'المستخدمون', icon: Lock }] : []),
  ];

  const activeTab = tabs.some((item) => item.id === tab) ? tab : (tabs[0]?.id ?? 'orders');

  return (
    <div className="min-h-screen bg-navy-950">
      <header className="sticky top-0 z-40 border-b border-navy-800 bg-navy-950/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/15 ring-1 ring-teal-500/30">
              <Store className="h-5 w-5 text-teal-400" />
            </div>

            <div>
              <div className="font-bold text-white">
                لوحة تحكم MKWA
              </div>
              <div className="text-xs text-navy-400" dir="ltr">
                {session.user.email}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={async () => {
                const first = window.prompt('أدخل كلمة المرور الجديدة (8 أحرف على الأقل):');
                if (first === null) return;
                if (first.length < 8) { window.alert('كلمة المرور يجب أن تكون 8 أحرف على الأقل.'); return; }
                const second = window.prompt('أعد إدخال كلمة المرور للتأكيد:');
                if (second === null) return;
                if (first !== second) { window.alert('كلمتا المرور غير متطابقتين.'); return; }
                const { error } = await supabase.auth.updateUser({ password: first });
                window.alert(error ? `تعذر تغيير كلمة المرور: ${error.message}` : 'تم تغيير كلمة مرور حسابك بنجاح.');
              }}
              className="btn-ghost text-sm"
            >
              تغيير كلمة المرور
            </button>
            <button
              onClick={onBackToStore}
              className="btn-ghost text-sm"
            >
              <ExternalLink className="h-4 w-4" /> المتجر
            </button>

            <button
              onClick={async () => {
                await supabase.auth.signOut();
                setSession(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/15 px-3 py-2 text-sm font-medium text-rose-300 hover:bg-rose-500/25"
            >
              <LogOut className="h-4 w-4" /> خروج
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
          {tabs.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === item.id
                  ? 'bg-teal-500 text-navy-950'
                  : 'text-navy-300 hover:bg-navy-800 hover:text-white'
              }`}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {activeTab === 'orders' && can('orders.view') && <OrdersTab canUpdate={can('orders.update')} />}
        {activeTab === 'pieces' && can('orders.view') && <PieceTrackingTab canUpdate={can('orders.update')} />}
        {activeTab === 'services' && can('services.manage') && <ServicesTab />}
        {activeTab === 'reviews' && can('reviews.manage') && <ReviewsTab />}
        {activeTab === 'reports' && can('orders.view') && <ReportsTab />}
        {activeTab === 'settings' && can('settings.manage') && settings && <SettingsTab settings={settings} />}
        {activeTab === 'hero' && ['OWNER', 'DEPUTY'].includes(currentRole) && settings && <HeroImageTab imageUrl={settings.hero_image_url} imageVisible={settings.hero_image_visible !== false} />}
        {activeTab === 'users' && ['OWNER', 'DEPUTY', 'MANAGER'].includes(currentRole) && <UserManagementTab currentRole={currentRole} />}
        {activeTab === 'offers' && (['OWNER', 'DEPUTY', 'MANAGER'].includes(currentRole) || permissions.includes('offers.manage')) && <OffersTab />}
      </main>
    </div>
  );
}
