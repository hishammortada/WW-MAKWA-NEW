import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Settings } from '@/types';
import { AdminLogin } from '@/components/AdminLogin';
import { OrdersTab } from '@/components/admin/OrdersTab';
import { ServicesTab } from '@/components/admin/ServicesTab';
import { ReviewsTab } from '@/components/admin/ReviewsTab';
import { ReportsTab, SettingsTab } from '@/components/admin/ReportsSettingsTabs';
import { LogOut, ClipboardList, Scissors, Star, BarChart3, Settings as SettingsIcon, Store, ExternalLink } from 'lucide-react';

type Tab = 'orders' | 'services' | 'reviews' | 'reports' | 'settings';

export function AdminPage({ onBackToStore }: { onBackToStore: () => void }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('orders');
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) {
      supabase.from('settings').select('*').maybeSingle().then(({ data }) => {
        setSettings(data as Settings | null);
      });
    }
  }, [session]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-950">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-500 border-t-transparent" />
      </div>
    );
  }

  if (!session) {
    return <AdminLogin onAuth={() => supabase.auth.getSession().then(({ data }) => setSession(data.session))} />;
  }

  const tabs: { id: Tab; label: string; icon: typeof ClipboardList }[] = [
    { id: 'orders', label: 'الطلبات', icon: ClipboardList },
    { id: 'services', label: 'الخدمات والأسعار', icon: Scissors },
    { id: 'reviews', label: 'التقييمات', icon: Star },
    { id: 'reports', label: 'التقارير', icon: BarChart3 },
    { id: 'settings', label: 'الإعدادات', icon: SettingsIcon },
  ];

  return (
    <div className="min-h-screen bg-navy-950">
      <header className="sticky top-0 z-40 border-b border-navy-800 bg-navy-950/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/15 ring-1 ring-teal-500/30">
              <Store className="h-5 w-5 text-teal-400" />
            </div>
            <div>
              <div className="font-bold text-white">لوحة تحكم WW MAKWA</div>
              <div className="text-xs text-navy-400" dir="ltr">{session.user.email}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onBackToStore} className="btn-ghost text-sm">
              <ExternalLink className="h-4 w-4" /> المتجر
            </button>
            <button
              onClick={async () => { await supabase.auth.signOut(); setSession(null); }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/15 px-3 py-2 text-sm font-medium text-rose-300 hover:bg-rose-500/25"
            >
              <LogOut className="h-4 w-4" /> خروج
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-colors ${tab === t.id ? 'bg-teal-500 text-navy-950' : 'text-navy-300 hover:bg-navy-800 hover:text-white'}`}
            >
              <t.icon className="h-4 w-4" /> {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {tab === 'orders' && <OrdersTab />}
        {tab === 'services' && <ServicesTab />}
        {tab === 'reviews' && <ReviewsTab />}
        {tab === 'reports' && <ReportsTab />}
        {tab === 'settings' && settings && <SettingsTab settings={settings} />}
      </main>
    </div>
  );
}
