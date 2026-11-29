import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Service } from '@/types';
import { formatSDG } from '@/lib/format';
import { Loader2, Pencil, Plus, Save, Trash2, X, Eye, EyeOff } from 'lucide-react';
import { ImageUploader } from '@/components/admin/ImageUploader';

export function ServicesTab() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Service | null>(null);
  const [showForm, setShowForm] = useState(false);

  async function load() {
    setLoading(true);
    const { data } = await supabase.from('services').select('*').order('display_order', { ascending: true });
    setServices((data as Service[]) || []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleActive(s: Service) {
    await supabase.from('services').update({ is_active: !s.is_active }).eq('id', s.id);
    setServices((prev) => prev.map((x) => (x.id === s.id ? { ...x, is_active: !x.is_active } : x)));
  }

  async function remove(s: Service) {
    if (!confirm(`حذف "${s.name_ar}"؟`)) return;
    // Clean up the uploaded storage object if the image came from our bucket
    if (s.image_url) {
      const marker = '/storage/v1/object/public/service-images/';
      const idx = s.image_url.indexOf(marker);
      if (idx !== -1) {
        const path = s.image_url.slice(idx + marker.length).split('?')[0];
        await supabase.storage.from('service-images').remove([path]);
      }
    }
    await supabase.from('services').delete().eq('id', s.id);
    setServices((prev) => prev.filter((x) => x.id !== s.id));
  }

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">إدارة الخدمات والأسعار</h2>
        <button
          onClick={() => { setEditing(null); setShowForm(true); }}
          className="btn-primary !py-2 text-sm"
        >
          <Plus className="h-4 w-4" /> إضافة خدمة
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-teal-400" /></div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <div key={s.id} className="card overflow-hidden">
              <div className="relative aspect-[4/3] bg-navy-900">
                {s.image_url && <img src={s.image_url} alt={s.name_ar} className="h-full w-full object-cover" />}
                <span className={`absolute right-2 top-2 rounded-full px-2 py-0.5 text-xs ${s.is_active ? 'bg-teal-500 text-navy-950' : 'bg-navy-700 text-navy-200'}`}>
                  {s.is_active ? 'ظاهر' : 'مخفي'}
                </span>
              </div>
              <div className="p-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-white">{s.name_ar}</h3>
                  <span className="text-teal-400 font-bold">{formatSDG(s.price)}</span>
                </div>
                {s.description_ar && <p className="mt-1 text-xs text-navy-400">{s.description_ar}</p>}
                <div className="mt-3 flex items-center gap-2">
                  <button onClick={() => { setEditing(s); setShowForm(true); }} className="btn-ghost !px-2 !py-1.5 text-xs">
                    <Pencil className="h-3.5 w-3.5" /> تعديل
                  </button>
                  <button onClick={() => toggleActive(s)} className="btn-ghost !px-2 !py-1.5 text-xs">
                    {s.is_active ? <><EyeOff className="h-3.5 w-3.5" /> إخفاء</> : <><Eye className="h-3.5 w-3.5" /> إظهار</>}
                  </button>
                  <button onClick={() => remove(s)} className="btn-ghost !px-2 !py-1.5 text-xs text-rose-400 hover:text-rose-300">
                    <Trash2 className="h-3.5 w-3.5" /> حذف
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <ServiceForm
          service={editing}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); load(); }}
        />
      )}
    </div>
  );
}

function ServiceForm({
  service,
  onClose,
  onSaved,
}: {
  service: Service | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [nameAr, setNameAr] = useState(service?.name_ar ?? '');
  const [nameEn, setNameEn] = useState(service?.name_en ?? '');
  const [desc, setDesc] = useState(service?.description_ar ?? '');
  const [price, setPrice] = useState(service?.price ?? 0);
  const [imageUrl, setImageUrl] = useState(service?.image_url ?? '');
  const [order, setOrder] = useState(service?.display_order ?? 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      name_ar: nameAr.trim(),
      name_en: nameEn.trim() || null,
      description_ar: desc.trim() || null,
      price: Number(price) || 0,
      image_url: imageUrl.trim() || null,
      display_order: Number(order) || 0,
    };
    let res;
    if (service) {
      res = await supabase.from('services').update(payload).eq('id', service.id);
    } else {
      res = await supabase.from('services').insert({ ...payload, is_active: true });
    }
    setSaving(false);
    if (res.error) {
      setError(res.error.message);
      return;
    }
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-sm">
      <div className="card w-full max-w-lg p-6 animate-fade-up">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">{service ? 'تعديل خدمة' : 'إضافة خدمة جديدة'}</h3>
          <button onClick={onClose} className="text-navy-400 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">الاسم (عربي) *</label>
              <input className="input-field" value={nameAr} onChange={(e) => setNameAr(e.target.value)} required />
            </div>
            <div>
              <label className="label-field">الاسم (إنجليزي)</label>
              <input className="input-field" value={nameEn} onChange={(e) => setNameEn(e.target.value)} dir="ltr" />
            </div>
            <div>
              <label className="label-field">السعر (ج.س) *</label>
              <input type="number" className="input-field" value={price} onChange={(e) => setPrice(e.target.valueAsNumber)} required min={0} />
            </div>
            <div>
              <label className="label-field">ترتيب العرض</label>
              <input type="number" className="input-field" value={order} onChange={(e) => setOrder(e.target.valueAsNumber)} min={0} />
            </div>
            <div className="sm:col-span-2">
              <ImageUploader value={imageUrl} onChange={setImageUrl} />
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-navy-400 hover:text-teal-300">
                  استخدام رابط صورة بدلاً من الرفع
                </summary>
                <input
                  className="input-field mt-2"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  dir="ltr"
                  placeholder="https://..."
                />
              </details>
            </div>
            <div className="sm:col-span-2">
              <label className="label-field">الوصف</label>
              <input className="input-field" value={desc} onChange={(e) => setDesc(e.target.value)} />
            </div>
          </div>
          {error && <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">{error}</div>}
          <div className="flex gap-3">
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} حفظ
            </button>
            <button type="button" onClick={onClose} className="btn-secondary !py-2.5">إلغاء</button>
          </div>
        </form>
      </div>
    </div>
  );
}
