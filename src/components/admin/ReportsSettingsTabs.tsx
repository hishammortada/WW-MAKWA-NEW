import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Order, Settings } from '@/types';
import { formatSDG, formatDateShort } from '@/lib/format';
import { Loader2, Save, TrendingUp, Calendar, ShoppingBag } from 'lucide-react';

export function ReportsTab() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('orders')
        .select('*')
        .in('status', ['new', 'received', 'in_progress', 'ready', 'delivered'])
        .order('created_at', { ascending: false });
      setOrders((data as Order[]) || []);
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-teal-400" /></div>;
  }

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const monthStr = todayStr.slice(0, 7);

  const todays = orders.filter((o) => o.created_at.slice(0, 10) === todayStr);
  const months = orders.filter((o) => o.created_at.slice(0, 7) === monthStr);

  const sum = (arr: Order[]) => arr.reduce((s, o) => s + o.total_amount, 0);
  const count = (arr: Order[]) => arr.reduce((s, o) => s + o.total_items, 0);

  const cards = [
    { label: 'مبيعات اليوم', value: formatSDG(sum(todays)), sub: `${todays.length} طلب · ${count(todays)} قطعة`, icon: Calendar, color: 'text-sky-400' },
    { label: 'مبيعات الشهر', value: formatSDG(sum(months)), sub: `${months.length} طلب · ${count(months)} قطعة`, icon: TrendingUp, color: 'text-teal-400' },
    { label: 'إجمالي المبيعات', value: formatSDG(sum(orders)), sub: `${orders.length} طلب`, icon: ShoppingBag, color: 'text-amber-400' },
  ];

  // last 7 days bar chart
  const days: { label: string; total: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const dayOrders = orders.filter((o) => o.created_at.slice(0, 10) === key);
    days.push({ label: formatDateShort(d.toISOString()).split(' ').slice(0, 2).join(' '), total: sum(dayOrders) });
  }
  const maxDay = Math.max(...days.map((d) => d.total), 1);

  return (
    <div>
      <h2 className="mb-5 text-xl font-bold text-white">تقارير المبيعات</h2>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {cards.map((c, i) => (
          <div key={i} className="card p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-navy-300">{c.label}</span>
              <c.icon className={`h-5 w-5 ${c.color}`} />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-white">{c.value}</div>
            <div className="mt-1 text-xs text-navy-400">{c.sub}</div>
          </div>
        ))}
      </div>

      <div className="card p-5">
        <h3 className="mb-4 text-sm font-semibold text-navy-200">آخر ٧ أيام</h3>
        <div className="flex items-end justify-between gap-2" style={{ height: 160 }}>
          {days.map((d, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-2">
              <div className="flex w-full items-end justify-center" style={{ height: 120 }}>
                <div
                  className="w-full max-w-[40px] rounded-t-md bg-gradient-to-t from-teal-600 to-teal-400 transition-all"
                  style={{ height: `${(d.total / maxDay) * 100}%`, minHeight: d.total > 0 ? '4px' : '2px' }}
                  title={formatSDG(d.total)}
                />
              </div>
              <span className="text-[10px] text-navy-400">{d.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SettingsTab({ settings }: { settings: Settings }) {
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await supabase.from('settings').update({
      whatsapp_number: form.whatsapp_number,
      business_name_ar: form.business_name_ar,
      business_name_en: form.business_name_en,
      ordering_enabled: form.ordering_enabled,
      price_notice_ar: form.price_notice_ar,
      hero_image_url: form.hero_image_url,
      phone_number: form.phone_number,
      address_ar: form.address_ar,
    }).eq('id', settings.id);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <div>
      <h2 className="mb-5 text-xl font-bold text-white">إعدادات النشاط</h2>
      <form onSubmit={save} className="card max-w-2xl space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-field">اسم النشاط (عربي)</label>
            <input className="input-field" value={form.business_name_ar} onChange={(e) => setForm({ ...form, business_name_ar: e.target.value })} />
          </div>
          <div>
            <label className="label-field">اسم النشاط (إنجليزي)</label>
            <input className="input-field" value={form.business_name_en} onChange={(e) => setForm({ ...form, business_name_en: e.target.value })} dir="ltr" />
          </div>
          <div>
            <label className="label-field">رقم واتساب للأعمال</label>
            <input className="input-field" value={form.whatsapp_number} onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })} dir="ltr" />
          </div>
          <div>
            <label className="label-field">رقم الهاتف</label>
            <input className="input-field" value={form.phone_number ?? ''} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} dir="ltr" />
          </div>
          <div className="sm:col-span-2">
            <label className="label-field">العنوان</label>
            <input className="input-field" value={form.address_ar ?? ''} onChange={(e) => setForm({ ...form, address_ar: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label-field">رابط صورة الواجهة (Hero)</label>
            <input className="input-field" value={form.hero_image_url ?? ''} onChange={(e) => setForm({ ...form, hero_image_url: e.target.value })} dir="ltr" />
          </div>
          <div className="sm:col-span-2">
            <label className="label-field">تنبيه الأسعار</label>
            <textarea className="input-field min-h-[60px]" value={form.price_notice_ar} onChange={(e) => setForm({ ...form, price_notice_ar: e.target.value })} />
          </div>
        </div>

        <label className="flex items-center gap-3 rounded-xl border border-navy-700/50 bg-navy-900/40 px-4 py-3">
          <button
            type="button"
            onClick={() => setForm({ ...form, ordering_enabled: !form.ordering_enabled })}
            className={`relative h-6 w-11 rounded-full transition-colors ${form.ordering_enabled ? 'bg-teal-500' : 'bg-navy-700'}`}
          >
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${form.ordering_enabled ? 'right-0.5' : 'right-5'}`} />
          </button>
          <div>
            <div className="font-semibold text-white">تفعيل استقبال الطلبات</div>
            <div className="text-xs text-navy-400">عند التفعيل يستطيع العملاء إضافة القطع وإرسال الطلبات</div>
          </div>
        </label>

        <div className="flex items-center gap-3">
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} حفظ الإعدادات
          </button>
          {saved && <span className="text-sm text-teal-300">تم الحفظ</span>}
        </div>
      </form>
    </div>
  );
}
