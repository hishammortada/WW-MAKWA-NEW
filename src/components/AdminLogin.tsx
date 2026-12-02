import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Loader2, Lock, ShieldCheck } from 'lucide-react';

export function AdminLogin({ onAuth }: { onAuth: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function forgotPassword() {
    const address = email.trim();
    if (!address || !address.includes('@')) { setError('أدخل بريدك الإلكتروني أولاً لاستلام رابط إعادة التعيين.'); return; }
    setError(null); setNotice(null); setLoading(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(address, {
      redirectTo: `${window.location.origin}${window.location.pathname}`,
    });
    setLoading(false);
    if (resetError) setError(`تعذر إرسال رابط الاستعادة: ${resetError.message}`);
    else setNotice('إذا كان البريد مسجلاً، فسيصلك رابط آمن لإعادة تعيين كلمة المرور. افحص صندوق الوارد والرسائل غير المرغوبة.');
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const identifier = email.trim();
    if (/^\d+$/.test(identifier)) {
      const { data: loginData, error: loginError } = await supabase.functions.invoke('login-with-account-number', {
        body: { account_number: identifier, password },
      });
      if (loginError || !loginData?.access_token || !loginData?.refresh_token) {
        setLoading(false);
        setError('رقم الحساب أو كلمة المرور غير صحيحة.');
        return;
      }
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: loginData.access_token,
        refresh_token: loginData.refresh_token,
      });
      setLoading(false);
      if (sessionError) {
        setError('تعذر إكمال تسجيل الدخول. حاول مرة أخرى.');
        return;
      }
      onAuth();
      return;
    }

    const { data, error: err } = await supabase.auth.signInWithPassword({ email: identifier, password });
    setLoading(false);
    if (err || !data.session) {
      setError('تعذر تسجيل الدخول. تحقق من البريد الإلكتروني وكلمة المرور.');
      return;
    }
    onAuth();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950 px-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-500/15 ring-1 ring-teal-500/40">
            <ShieldCheck className="h-8 w-8 text-teal-400" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">لوحة تحكم MKWA</h1>
          <p className="mt-1 text-sm text-navy-400">الدخول مخصص لإدارة المحل فقط</p>
        </div>

        <div className="card p-6">
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label-field" htmlFor="email">البريد الإلكتروني أو رقم الحساب</label>
              <input
                id="email"
                type="text"
                inputMode="email"
                autoComplete="username"
                className="input-field"
                placeholder="البريد الإلكتروني أو رقم الحساب"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                dir="ltr"
                required
              />
            </div>
            <div>
              <label className="label-field" htmlFor="password">كلمة المرور</label>
              <input
                id="password"
                type="password"
                className="input-field"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                dir="ltr"
                required
              />
            </div>

            {notice && <div className="rounded-lg border border-teal-500/40 bg-teal-500/10 px-4 py-2.5 text-sm text-teal-300">{notice}</div>}
            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Lock className="h-4 w-4" />}
              دخول
            </button>
            <button type="button" disabled={loading} onClick={() => void forgotPassword()} className="w-full text-sm text-teal-300 hover:text-teal-200 disabled:opacity-50">نسيت كلمة المرور؟ أرسل رابطاً إلى بريدي الإلكتروني</button>
          </form>
        </div>
      </div>
    </div>
  );
}
