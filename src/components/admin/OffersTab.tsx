import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Loader2, Plus, Save, Trash2, Megaphone, CalendarDays, Eye, EyeOff } from 'lucide-react';
import { OfferImageUploader } from '@/components/admin/OfferImageUploader';

type Offer = {
  id: string; title: string; subtitle: string | null; description: string | null;
  discount_label: string | null; starts_at: string | null; ends_at: string | null;
  is_active: boolean; display_order: number; image_url: string | null;
};
const emptyForm = { title: '', subtitle: '', description: '', discount_label: '', starts_at: '', ends_at: '', is_active: true, display_order: 0, image_url: '' };
const localDate = (value: string | null) => value ? new Date(value).toISOString().slice(0, 16) : '';

export function OffersTab() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setLoading(true);
    const { data, error: e } = await supabase.from('offers').select('*').order('display_order').order('created_at', { ascending: false });
    if (e) setError('تعذر تحميل العروض: ' + e.message);
    else setOffers((data ?? []) as Offer[]);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  function startEdit(o: Offer) {
    setEditing(o.id);
    setForm({ title: o.title, subtitle: o.subtitle ?? '', description: o.description ?? '', discount_label: o.discount_label ?? '', starts_at: localDate(o.starts_at), ends_at: localDate(o.ends_at), is_active: o.is_active, display_order: o.display_order, image_url: o.image_url ?? '' });
    setError(''); setNotice('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function reset() { setEditing(null); setForm(emptyForm); }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setError(''); setNotice('');
    const payload = {
      title: form.title.trim(), subtitle: form.subtitle.trim() || null,
      description: form.description.trim() || null, discount_label: form.discount_label.trim() || null,
      starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
      ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
      is_active: form.is_active, display_order: Number(form.display_order) || 0, image_url: form.image_url.trim() || null,
    };
    if (payload.starts_at && payload.ends_at && payload.ends_at <= payload.starts_at) {
      setError('تاريخ نهاية العرض يجب أن يكون بعد تاريخ البداية.'); setSaving(false); return;
    }
    const result = editing
      ? await supabase.from('offers').update(payload).eq('id', editing)
      : await supabase.from('offers').insert(payload);
    setSaving(false);
    if (result.error) { setError('تعذر حفظ العرض: ' + result.error.message); return; }
    setNotice(editing ? 'تم تحديث العرض بنجاح.' : 'تم إنشاء العرض بنجاح.');
    reset(); await load();
  }

  async function toggle(o: Offer) {
    const { error: e } = await supabase.from('offers').update({ is_active: !o.is_active }).eq('id', o.id);
    if (e) setError('تعذر تغيير حالة العرض: ' + e.message); else await load();
  }
  async function remove(o: Offer) {
    if (!window.confirm('هل تريد حذف هذا العرض نهائياً؟')) return;
    const { error: e } = await supabase.from('offers').delete().eq('id', o.id);
    if (e) setError('تعذر حذف العرض: ' + e.message); else { setNotice('تم حذف العرض.'); await load(); }
  }

  return <section className="space-y-6" dir="rtl">
    <header className="flex items-center gap-3">
      <div className="rounded-2xl bg-amber-400/15 p-3 text-amber-300"><Megaphone className="h-6 w-6" /></div>
      <div><h2 className="text-xl font-extrabold text-white">العروض والخصومات</h2><p className="mt-1 text-sm text-navy-400">أنشئ عروض المناسبات وحدد موعد ظهورها تلقائياً للعملاء.</p></div>
    </header>
    {error && <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}
    {notice && <p className="rounded-xl border border-teal-500/40 bg-teal-500/10 p-3 text-sm text-teal-300">{notice}</p>}
    <form onSubmit={save} className="card space-y-4 border border-amber-400/20 p-5">
      <h3 className="flex items-center gap-2 font-bold text-white"><Plus className="h-4 w-4 text-amber-300" />{editing ? 'تعديل العرض' : 'إنشاء عرض جديد'}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm text-navy-300">عنوان العرض *<input className="input-field mt-1" required maxLength={120} placeholder="مثلاً: عرض عيد الفطر" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label>
        <label className="text-sm text-navy-300">شارة الخصم<input className="input-field mt-1" placeholder="مثلاً: خصم 20%" value={form.discount_label} onChange={e=>setForm({...form,discount_label:e.target.value})}/></label>
        <label className="text-sm text-navy-300 sm:col-span-2">عبارة قصيرة<input className="input-field mt-1" placeholder="مثلاً: جهّز ملابسك للعيد ووفر أكثر" value={form.subtitle} onChange={e=>setForm({...form,subtitle:e.target.value})}/></label>
        <label className="text-sm text-navy-300 sm:col-span-2">تفاصيل العرض<textarea className="input-field mt-1 min-h-24" placeholder="اكتب شروط العرض أو الخدمات المشمولة..." value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
        <label className="text-sm text-navy-300">بداية العرض<input className="input-field mt-1" type="datetime-local" value={form.starts_at} onChange={e=>setForm({...form,starts_at:e.target.value})}/></label>
        <label className="text-sm text-navy-300">نهاية العرض<input className="input-field mt-1" type="datetime-local" value={form.ends_at} onChange={e=>setForm({...form,ends_at:e.target.value})}/></label>
        <label className="text-sm text-navy-300">ترتيب العرض<input className="input-field mt-1" type="number" value={form.display_order} onChange={e=>setForm({...form,display_order:Number(e.target.value)})}/></label>
        <OfferImageUploader value={form.image_url} onChange={image_url => setForm({...form, image_url})}/>
      </div>
      <label className="flex items-center gap-3 text-sm text-navy-200"><input type="checkbox" checked={form.is_active} onChange={e=>setForm({...form,is_active:e.target.checked})}/> نشر العرض (سيظهر في الموقع خلال الفترة المحددة)</label>
      <div className="flex flex-wrap gap-2"><button disabled={saving} className="btn-primary" type="submit">{saving?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4"/>}{saving?'جارٍ الحفظ...':editing?'حفظ التعديلات':'نشر العرض'}</button>{editing&&<button type="button" className="btn-ghost" onClick={reset}>إلغاء التعديل</button>}</div>
    </form>
    <div className="space-y-3">
      <div className="flex items-center justify-between"><h3 className="font-bold text-white">العروض المسجلة</h3><span className="text-xs text-navy-400">{offers.length} عرض</span></div>
      {loading ? <div className="flex justify-center py-8"><Loader2 className="h-7 w-7 animate-spin text-teal-400"/></div> : offers.length===0 ? <div className="card p-8 text-center text-sm text-navy-400">لا توجد عروض بعد. أنشئ أول عرض من النموذج أعلاه.</div> :
        offers.map(o=><article key={o.id} className="card flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h4 className="font-bold text-white">{o.title}</h4>{o.discount_label&&<span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-extrabold text-amber-300">{o.discount_label}</span>}<span className={`rounded-full px-2 py-1 text-xs ${o.is_active?'bg-teal-500/15 text-teal-300':'bg-navy-800 text-navy-400'}`}>{o.is_active?'مفعّل':'متوقف'}</span></div>{o.image_url&&<img src={o.image_url} alt={o.title} className="mt-3 h-28 w-full max-w-xs rounded-lg object-cover"/>}{o.subtitle&&<p className="mt-1 text-sm text-navy-300">{o.subtitle}</p>}<p className="mt-2 flex items-center gap-1 text-xs text-navy-500"><CalendarDays className="h-3 w-3"/>{o.starts_at?new Date(o.starts_at).toLocaleString('ar-EG'):'بلا بداية'} — {o.ends_at?new Date(o.ends_at).toLocaleString('ar-EG'):'بلا نهاية'}</p></div>
          <div className="flex items-center gap-2"><button onClick={()=>void toggle(o)} className="btn-ghost !px-3" title={o.is_active?'إيقاف':'تفعيل'}>{o.is_active?<EyeOff className="h-4 w-4"/>:<Eye className="h-4 w-4"/>}</button><button onClick={()=>startEdit(o)} className="btn-ghost !px-3">تعديل</button><button onClick={()=>void remove(o)} className="rounded-lg p-2 text-rose-300 hover:bg-rose-500/10" title="حذف"><Trash2 className="h-4 w-4"/></button></div>
        </article>)
      }
    </div>
  </section>;
}
