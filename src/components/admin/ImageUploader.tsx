import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Loader2, UploadCloud, Trash2, CheckCircle2, XCircle } from 'lucide-react';

const MAX_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

/** Downscale + compress an image file with canvas before upload. */
async function compressImage(file: File): Promise<Blob> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('read failed'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('decode failed'));
    image.src = dataUrl;
  });

  const maxDim = 1200;
  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  return new Promise<Blob>((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob && blob.size < file.size ? blob : file),
      'image/webp',
      0.85
    );
  });
}

export function ImageUploader({
  value,
  onChange,
  folder = 'service-images',
  label = 'صورة الخدمة',
}: {
  value: string;
  onChange: (url: string) => void;
  folder?: string;
  label?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  async function handleFile(file: File) {
    setMsg(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setMsg({ kind: 'err', text: 'صيغة غير مدعومة. استخدم JPG أو PNG أو WEBP.' });
      return;
    }
    if (file.size > MAX_SIZE) {
      setMsg({ kind: 'err', text: 'حجم الصورة أكبر من ٥ ميجابايت.' });
      return;
    }

    setUploading(true);
    setProgress(15);

    try {
      const blob = await compressImage(file);
      setProgress(45);

      const ext = blob.type === 'image/webp' ? 'webp' : file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const safeExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext) ? ext : 'jpg';
      const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

      const { error } = await supabase.storage
        .from('service-images')
        .upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });

      setProgress(90);
      if (error) throw error;

      const { data } = supabase.storage.from('service-images').getPublicUrl(path);
      onChange(data.publicUrl);
      setProgress(100);
      setMsg({ kind: 'ok', text: 'تم رفع الصورة بنجاح. اضغط "حفظ" لتثبيتها.' });
    } catch (err) {
      console.error('upload failed', err);
      setMsg({ kind: 'err', text: 'تعذّر رفع الصورة. تحقق من الاتصال وحاول مرة أخرى.' });
    } finally {
      setUploading(false);
      setProgress(0);
    }
  }

  async function handleDelete() {
    if (!confirm('إزالة هذه الصورة؟ لن تُحفظ مع الخدمة عند الحفظ.')) return;

    // Remove from storage if it was an uploaded (bucket) image
    const marker = `/storage/v1/object/public/service-images/`;
    const idx = value.indexOf(marker);
    if (idx !== -1) {
      const path = value.slice(idx + marker.length).split('?')[0];
      const { error } = await supabase.storage.from('service-images').remove([path]);
      if (error) {
        setMsg({ kind: 'err', text: 'تعذّر حذف الصورة من التخزين. حاول مرة أخرى.' });
        return;
      }
    }
    onChange('');
    setMsg({ kind: 'ok', text: 'تمت إزالة الصورة.' });
  }

  return (
    <div>
      <label className="label-field">{label}</label>

      {value ? (
        <div className="relative overflow-hidden rounded-xl border border-navy-700/50">
          <img src={value} alt="معاينة الصورة" className="h-40 w-full object-cover" />
          <div className="absolute bottom-2 left-2 flex gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-navy-900/90 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur transition-colors hover:bg-navy-700">
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5" />}
              استبدال
              <input
                type="file"
                className="hidden"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/90 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5" /> حذف
            </button>
          </div>
        </div>
      ) : (
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-navy-700 bg-navy-900/40 px-4 py-8 text-center transition-colors hover:border-teal-500/60 hover:bg-navy-900/60">
          {uploading ? (
            <Loader2 className="h-8 w-8 animate-spin text-teal-400" />
          ) : (
            <UploadCloud className="h-8 w-8 text-teal-400" />
          )}
          <span className="text-sm font-medium text-navy-200">
            {uploading ? `جارٍ الرفع... ${progress}%` : 'اضغط لاختيار صورة من جهازك'}
          </span>
          <span className="text-xs text-navy-500">JPG أو PNG أو WEBP · حتى ٥ ميجابايت</span>
          <input
            type="file"
            className="hidden"
            accept="image/jpeg,image/jpg,image/png,image/webp"
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = '';
            }}
          />
        </label>
      )}

      {msg && (
        <div
          className={`mt-2 flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs ${
            msg.kind === 'ok'
              ? 'border-teal-500/40 bg-teal-500/10 text-teal-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
          }`}
        >
          {msg.kind === 'ok' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
          {msg.text}
        </div>
      )}
    </div>
  );
}
