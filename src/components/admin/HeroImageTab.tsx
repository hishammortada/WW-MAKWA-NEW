import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ImageUploader } from '@/components/admin/ImageUploader';
import { Loader2, Save } from 'lucide-react';

export function HeroImageTab({ imageUrl }: { imageUrl: string | null }) {
  const [value, setValue] = useState(imageUrl ?? '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  async function save() {
    setSaving(true);
    setMessage('');
    const { error } = await supabase.rpc('update_hero_image_url', {
      p_image_url: value.trim() || null,
    });
    setSaving(false);
    if (error) {
      setMessage('تعذر حفظ صورة الواجهة. تحقق من صلاحية الحساب ثم حاول مجدداً.');
      return;
    }
    setMessage('تم حفظ صورة الواجهة بنجاح. حدّث صفحة المتجر لمعاينتها.');
  }

  return (
    <div>
      <h2 className="mb-2 text-xl font-bold text-white">صورة الواجهة الرئيسية</h2>
      <p className="mb-5 text-sm leading-7 text-navy-300">
        ارفع صورة عريضة تظهر أعلى الموقع. يمكن للمالك والنائب فقط تغييرها.
        تُحفظ الصورة في التخزين السحابي ولا تحتاج إلى إبقاء نسخة منها على جهازك.
      </p>
      <div className="card max-w-2xl space-y-5 p-6">
        <ImageUploader value={value} onChange={setValue} folder="hero" label="صورة الواجهة الرئيسية" />
        <button type="button" onClick={save} disabled={saving} className="btn-primary">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          حفظ صورة الواجهة
        </button>
        {message && <p role="status" className="text-sm text-teal-300">{message}</p>}
      </div>
    </div>
  );
}
