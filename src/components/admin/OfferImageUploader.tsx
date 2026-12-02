import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Loader2, UploadCloud, Trash2 } from 'lucide-react';

const MAX_SIZE = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export function OfferImageUploader({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function upload(file: File) {
    setError('');
    if (!TYPES.includes(file.type)) { setError('استخدم صورة JPG أو PNG أو WEBP.'); return; }
    if (file.size > MAX_SIZE) { setError('حجم الصورة يجب ألا يتجاوز 5 ميجابايت.'); return; }
    setBusy(true);
    try {
      const ext = file.type === 'image/webp' ? 'webp' : file.type === 'image/png' ? 'png' : 'jpg';
      const path = `offers/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('service-images').upload(path, file, {
        contentType: file.type, cacheControl: '31536000', upsert: false,
      });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from('service-images').getPublicUrl(path);
      onChange(data.publicUrl);
    } catch (e) {
      setError('تعذر رفع الصورة. تحقق من صلاحية إدارة العروض والاتصال ثم حاول مجدداً.');
    } finally { setBusy(false); }
  }

  async function remove() {
    if (!window.confirm('هل تريد إزالة صورة العرض من الموقع والتخزين؟')) return;
    const marker = '/storage/v1/object/public/service-images/';
    const idx = value.indexOf(marker);
    if (idx >= 0) {
      const path = value.slice(idx + marker.length).split('?')[0];
      const { error: removeError } = await supabase.storage.from('service-images').remove([path]);
      if (removeError) { setError('تعذر حذف الصورة من التخزين.'); return; }
    }
    onChange('');
  }

  return <div className="space-y-2 sm:col-span-2">
    <label className="text-sm text-navy-300">صورة العرض (اختيارية)</label>
    {value ? <div className="relative overflow-hidden rounded-xl border border-navy-700">
      <img src={value} alt="معاينة صورة العرض" className="h-44 w-full object-cover" />
      <div className="absolute bottom-2 left-2 flex gap-2">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-navy-950/90 px-3 py-2 text-xs font-semibold text-white">
          {busy ? <Loader2 className="h-4 w-4 animate-spin"/> : <UploadCloud className="h-4 w-4"/>} استبدال الصورة
          <input type="file" className="hidden" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const f=e.target.files?.[0]; if(f) void upload(f); e.target.value='';}}/>
        </label>
        <button type="button" onClick={()=>void remove()} className="inline-flex items-center gap-1 rounded-lg bg-rose-600/90 px-3 py-2 text-xs text-white"><Trash2 className="h-4 w-4"/> حذف</button>
      </div>
    </div> : <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-navy-700 bg-navy-900/40 px-4 py-7 text-center hover:border-amber-400/60">
      {busy ? <Loader2 className="h-7 w-7 animate-spin text-amber-300"/> : <UploadCloud className="h-7 w-7 text-amber-300"/>}
      <span className="text-sm text-navy-200">{busy ? 'جارٍ رفع الصورة...' : 'اضغط لاختيار صورة العرض من جهازك'}</span>
      <span className="text-xs text-navy-500">JPG أو PNG أو WEBP · حتى 5 ميجابايت</span>
      <input type="file" className="hidden" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const f=e.target.files?.[0]; if(f) void upload(f); e.target.value='';}}/>
    </label>}
    {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
    <p className="text-xs text-navy-500">بعد الرفع اضغط «نشر العرض» أو «حفظ التعديلات». تبقى الصورة محفوظة سحابياً ولا تعتمد على جهازك.</p>
  </div>;
}
