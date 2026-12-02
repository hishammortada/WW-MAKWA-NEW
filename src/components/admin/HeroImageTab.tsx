import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ImageUploader } from '@/components/admin/ImageUploader';
import { Loader2, Save, Eye, EyeOff } from 'lucide-react';

export function HeroImageTab({
  imageUrl,
  imageVisible,
}: {
  imageUrl: string | null;
  imageVisible: boolean;
}) {
  const [value, setValue] = useState(imageUrl ?? '');
  const [visible, setVisible] = useState(imageVisible);
  const [saving, setSaving] = useState(false);
  const [visibilitySaving, setVisibilitySaving] = useState(false);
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

  async function toggleVisibility() {
    const nextVisible = !visible;
    setVisibilitySaving(true);
    setMessage('');
    const { error } = await supabase.rpc('update_hero_image_visibility', {
      p_visible: nextVisible,
    });
    setVisibilitySaving(false);
    if (error) {
      setMessage('تعذر تغيير حالة ظهور الصورة. حاول مجدداً.');
      return;
    }
    setVisible(nextVisible);
    setMessage(nextVisible ? 'تم إظهار صورة الواجهة.' : 'تم إخفاء صورة الواجهة دون حذفها.');
  }

  return (
    <div>
      <h2 className="mb-2 text-xl font-bold text-white">صورة الواجهة الرئيسية</h2>
      <p className="mb-5 text-sm leading-7 text-navy-300">
        ارفع صورة عريضة تظهر أعلى الموقع. يمكن للمالك والنائب فقط تغيير الصورة أو إظهارها وإخفاؤها.
        تُحفظ الصورة في التخزين السحابي ولا تحتاج إلى إبقاء نسخة منها على جهازك.
      </p>
      <div className="card max-w-2xl space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-700 p-4">
          <div>
            <p className="font-semibold text-white">حالة صورة الواجهة</p>
            <p className="mt-1 text-sm text-navy-300">{visible ? 'الصورة ظاهرة للزوار' : 'الصورة مخفية عن الزوار'}</p>
          </div>
          <button
            type="button"
            onClick={toggleVisibility}
            disabled={visibilitySaving}
            aria-pressed={visible}
            className="btn-secondary"
          >
            {visibilitySaving ? <Loader2 className="h-4 w-4 animate-spin" /> : visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {visibilitySaving ? 'جارٍ الحفظ...' : visible ? 'إخفاء الصورة' : 'إظهار الصورة'}
          </button>
        </div>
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
